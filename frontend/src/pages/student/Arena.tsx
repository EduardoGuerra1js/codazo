import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  History,
  Info,
  Lightbulb,
  Lock,
  RotateCcw,
  Send,
  Sparkles,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { CodeEditor } from '../../components/CodeEditor'
import { HelpDot, VerdictBadge } from '../../components/Glossary'
import { HOWTO_SEEN, HowToDialog } from '../../components/HowToDialog'
import { Markdown } from '../../components/Markdown'
import { Terminal } from '../../components/Terminal'
import { Button } from '../../components/ui'
import { Hint } from '../../components/ui/tooltip'
import { api, ApiError, type HintLevel, type Problem } from '../../lib/api'
import { DEFAULT_STARTER, FALLBACK_PROBLEMS, STARTER_CODE } from '../../lib/catalog'
import { cn } from '../../lib/cn'
import { fallbackFor } from '../../lib/fallbackHints'
import { cleanTutorText, excerptText, flattenMessages, latestChunks, LEVEL_TITLES } from '../../lib/feedback'
import { formatMemory, isLiteralOutput, languageInfo, languageOptions, starterFor } from '../../lib/languages'
import { cleanStatementMarkdown, parseStatement } from '../../lib/omegaupStatement'
import { useSession } from '../../lib/session'
import { cacheSubmission, getCachedSubmission } from '../../lib/sourceCache'

interface ChatMsg {
  role: 'user' | 'assistant'
  content: string
  level?: number
  /** Respuesta generada localmente porque el tutor remoto no respondió. */
  local?: boolean
}

const DEFAULT_LEVELS: HintLevel[] = [
  { id: 1, title: 'Diagnóstico', status: 'open', unlocked: true, answered: false },
  { id: 2, title: 'Guía', status: 'locked', unlocked: false, answered: false },
  { id: 3, title: 'Solución', status: 'locked', unlocked: false, answered: false },
]

const LEVEL_HELP: Record<number, string> = {
  1: 'Diagnóstico: el tutor te dice en qué parte está el problema, sin darte el código.',
  2: 'Guía: te acompaña con preguntas y con la sección del material que necesitas repasar.',
  3: 'Solución: la explicación completa. Se abre cuando tu envío obtiene AC (Accepted), para que primero lo intentes tú.',
}

export function ArenaPage() {
  const { alias = '' } = useParams()
  const { user } = useSession()
  const navigate = useNavigate()

  const [problem, setProblem] = useState<Problem>(
    FALLBACK_PROBLEMS.find((p) => p.alias === alias) ?? {
      alias,
      title: alias,
      topic: 'general',
      rag_query: alias,
      statement_url: '',
    },
  )
  const [code, setCode] = useState(STARTER_CODE[alias] ?? DEFAULT_STARTER)
  const [language, setLanguage] = useState('py3')
  // Mientras el alumno no escriba, cambiar de lenguaje reemplaza el andamio.
  const codeTouched = useRef(false)

  const [sessionId, setSessionId] = useState<string | null>(null)
  const [verdict, setVerdict] = useState<string | null>(null)
  const [score, setScore] = useState<number | null>(null)
  const [attempts, setAttempts] = useState(0)

  const [levels, setLevels] = useState<HintLevel[]>(DEFAULT_LEVELS)
  const [messages, setMessages] = useState<ChatMsg[]>([])
  const [excerpt, setExcerpt] = useState<string | null>(null)
  const [showExcerpt, setShowExcerpt] = useState(true)

  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [tutorLoading, setTutorLoading] = useState(false)
  const [question, setQuestion] = useState('')
  const [usingFallback, setUsingFallback] = useState(false)

  const chatEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    api
      .problems()
      .then((list) => {
        const found = list.find((p) => p.alias === alias)
        if (!found) return
        setProblem(found)
        // El lenguaje debe salir de lo que acepta el problema, no de un valor fijo.
        const options = languageOptions(found.languages)
        const preferred = options[0]
        setLanguage(preferred.id)
        if (!codeTouched.current) {
          setCode(starterFor(preferred.id, STARTER_CODE[alias]))
        }
      })
      .catch(() => {
        /* se queda el fallback */
      })
  }, [alias])

  // El backend espera que el Front avise cuando el alumno abre el problema.
  useEffect(() => {
    if (!user || !alias) return
    api.recordProgress({ user_id: user.id, alias, status: 'started' }).catch(() => {})
  }, [alias, user])

  // Al volver a entrar se retoma el último intento: código, veredicto y chat.
  useEffect(() => {
    if (!user) return
    let alive = true

    api
      .progress(user.id, alias)
      .then((res) => {
        const row = res.progress[0]
        if (!alive || !row) return
        setAttempts(row.submit_count ?? 0)
        if (row.last_verdict) setVerdict(row.last_verdict)
        // best_score es el mejor histórico: no lo mostremos como si fuera este intento.
        if (row.last_verdict === 'AC' && typeof row.best_score === 'number') setScore(row.best_score)
      })
      .catch(() => {})

    api
      .hintsByUser(user.id)
      .then((res) => {
        if (!alive) return
        const latest = res.sessions.find((s) => s.alias === alias)
        if (!latest) return
        setSessionId(latest.hint_session_id)
        setLevels(latest.levels.length ? latest.levels : DEFAULT_LEVELS)
        setMessages(
          flattenMessages(latest).map((m) => ({
            role: m.role,
            content: m.role === 'assistant' ? cleanTutorText(m.content) : m.content,
            level: m.level,
          })),
        )
        const restoredExcerpt = excerptText(latestChunks(latest))
        if (restoredExcerpt) setExcerpt(restoredExcerpt)
        const cached = getCachedSubmission(latest.hint_session_id)
        if (cached?.source) {
          setCode(cached.source)
          codeTouched.current = true
        }
        if (cached?.verdict) setVerdict(cached.verdict)
        if (typeof cached?.score === 'number') setScore(cached.score)
      })
      .catch(() => {})

    return () => {
      alive = false
    }
  }, [alias, user])

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, tutorLoading])

  const parsed = useMemo(() => parseStatement(problem.statement), [problem.statement])
  const langOptions = useMemo(() => languageOptions(problem.languages), [problem.languages])
  const literalMode = isLiteralOutput(language)
  const memory = formatMemory(problem.memory_limit)

  const answeredLevels = levels.filter((l) => l.answered).map((l) => l.id)
  const lastAnswered = answeredLevels.length ? Math.max(...answeredLevels) : 0
  const unlockedLevel = Math.max(1, ...levels.filter((l) => l.unlocked).map((l) => l.id))
  const solutionUnlocked = verdict === 'AC'

  const advanceLocalLevels = (level: number) => {
    setLevels((prev) =>
      prev.map((l) => {
        if (l.id === level) return { ...l, status: 'done', answered: true }
        if (l.id === level + 1) return { ...l, unlocked: true, status: 'open' }
        return l
      }),
    )
  }

  const askTutor = async (level: 1 | 2 | 3, questionText?: string, forcedSession?: string) => {
    const activeSession = forcedSession ?? sessionId
    if (!activeSession || !user) return

    setMessages((prev) => [
      ...prev,
      { role: 'user', content: questionText ?? LEVEL_TITLES[level - 1], level },
    ])
    setTutorLoading(true)
    try {
      const res = await api.askHint({
        hint_session_id: activeSession,
        user_id: user.id,
        level,
        question: questionText,
      })
      setUsingFallback(false)
      setLevels(res.levels)
      setMessages((prev) => [...prev, { role: 'assistant', content: cleanTutorText(res.answer), level }])
      const chunkText = excerptText(res.chunks ?? [])
      if (chunkText) setExcerpt(chunkText)
    } catch {
      // Si el tutor remoto falla, se responde localmente para no dejar al alumno sin nada.
      setUsingFallback(true)
      const fb = fallbackFor(level)
      advanceLocalLevels(level)
      setMessages((prev) => [...prev, { role: 'assistant', content: fb.answer, level, local: true }])
      setExcerpt((prev) => prev ?? fb.excerpt)
    } finally {
      setTutorLoading(false)
    }
  }

  const submit = async () => {
    if (!code.trim()) return
    setSubmitting(true)
    setSubmitError(null)
    setVerdict(null)
    setScore(null)
    try {
      const res = await api.submit({ alias, language, source: code, user_id: user?.id })
      setVerdict(res.verdict)
      setScore(res.score)
      setSessionId(res.hint_session_id)
      setAttempts((n) => n + 1)
      cacheSubmission(res.hint_session_id, { source: code, verdict: res.verdict, score: res.score })
      // Cada envío abre una sesión de chat nueva en el backend.
      setLevels(DEFAULT_LEVELS)
      setMessages([])
      setExcerpt(null)
      setUsingFallback(false)
      await askTutor(1, undefined, res.hint_session_id)
    } catch (err) {
      setSubmitError(
        err instanceof ApiError ? err.message : 'No se pudo enviar. Revisa tu conexión e intenta de nuevo.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  const sendQuestion = () => {
    const text = question.trim()
    if (!text || !sessionId || tutorLoading) return
    setQuestion('')
    // Una pregunta libre no consume la siguiente pista: se queda en el nivel actual.
    askTutor((lastAnswered || 1) as 1 | 2 | 3, text)
  }

  const resetChat = async () => {
    if (!sessionId || !user || tutorLoading) return
    if (!window.confirm('¿Borrar este chat y empezar de cero?')) return
    setTutorLoading(true)
    try {
      const res = await api.resetHint({ hint_session_id: sessionId, user_id: user.id })
      setLevels(res.levels.length ? res.levels : DEFAULT_LEVELS)
      setMessages([])
      setExcerpt(null)
      setUsingFallback(false)
      setQuestion('')
    } catch {
      /* el hilo se queda; pueden reintentar */
    } finally {
      setTutorLoading(false)
    }
  }

  const hintButtonState = (level: 1 | 2 | 3) => {
    const lvl = levels.find((l) => l.id === level)
    if (!sessionId) return { disabled: true, reason: 'Envía tu código para hablar con el tutor.' }
    if (level === 3 && !solutionUnlocked)
      return { disabled: true, reason: 'La solución completa se abre cuando tu envío obtenga AC (Accepted).' }
    if (level > unlockedLevel)
      return { disabled: true, reason: `Primero pide la pista ${level - 1}.` }
    return { disabled: false, reason: lvl?.answered ? 'Ya la pediste: puedes volver a leerla o preguntar algo.' : LEVEL_HELP[level] }
  }

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-tn-bg text-tn-text-primary">
      <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-tn-border px-4">
        <div className="flex min-w-0 items-center gap-3">
          <Hint label="Volver al curso">
            <button
              onClick={() => navigate('/student/curso', { viewTransition: true })}
              className="cursor-pointer rounded-lg p-1.5 text-tn-text-secondary transition-colors hover:bg-tn-surface hover:text-tn-text-primary"
            >
              <ArrowLeft size={16} />
            </button>
          </Hint>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold">{problem.title}</p>
            <p className="truncate text-[11px] text-tn-text-secondary">
              {problem.topic} · {attempts} {attempts === 1 ? 'envío' : 'envíos'}
            </p>
          </div>
          {verdict ? <VerdictBadge verdict={verdict} /> : null}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <HowToDialog
            defaultOpen={typeof window !== 'undefined' && !localStorage.getItem(HOWTO_SEEN)}
            trigger={
              <Button variant="outline" icon={Info} className="px-3">
                ¿Cómo funciona?
              </Button>
            }
          />
          <Hint label="Ver todos tus intentos y descargar el reporte">
            <Button variant="ghost" icon={History} onClick={() => navigate(`/student/historial/${alias}`, { viewTransition: true })}>
              Intentos
            </Button>
          </Hint>
          <Hint label={literalMode ? 'Este ejercicio se responde con la salida literal' : 'Lenguaje con el que se juzgará tu envío'}>
            <select
              value={language}
              onChange={(e) => {
                const next = e.target.value
                setLanguage(next)
                if (!codeTouched.current) setCode(starterFor(next, STARTER_CODE[alias]))
              }}
              className="cursor-pointer rounded-lg border border-tn-border bg-tn-surface px-2.5 py-2 text-xs font-semibold text-tn-cyan outline-none transition-colors hover:border-tn-primary focus:border-tn-primary"
            >
              {langOptions.map((l) => (
                <option key={l.id} value={l.id} className="bg-tn-surface">
                  {l.label}
                </option>
              ))}
            </select>
          </Hint>
          <Hint
            label={
              literalMode
                ? 'Manda tu respuesta al juez para que la compare con la salida esperada'
                : 'Manda tu código al juez para que lo revise con los casos de prueba'
            }
          >
            <Button icon={Send} loading={submitting} onClick={submit} disabled={!code.trim()}>
              Enviar
            </Button>
          </Hint>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* Enunciado */}
        <aside className="flex w-[31%] min-w-[290px] max-w-[440px] shrink-0 flex-col border-r border-tn-border">
          <div className="flex shrink-0 items-center justify-between border-b border-tn-border bg-tn-surface/40 px-4 py-2.5">
            <span className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-tn-cyan">
              <BookOpen size={13} /> Enunciado
            </span>
            {problem.statement_url ? (
              <Hint label="Abrir el problema en OmegaUp">
                <a
                  href={problem.statement_url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-tn-text-secondary transition-colors hover:text-tn-primary"
                >
                  <ExternalLink size={13} />
                </a>
              </Hint>
            ) : null}
          </div>
          <div className="min-h-0 flex-1 animate-fade-in overflow-y-auto px-4 py-4">
            <h1 className="mb-3 text-base font-bold text-tn-text-primary">{problem.title}</h1>
            {parsed.body ? (
              <Markdown text={cleanStatementMarkdown(parsed.body, problem.title)} />
            ) : (
              <p className="text-[13px] text-tn-text-secondary">
                El enunciado no se pudo cargar. Ábrelo en OmegaUp con el botón de arriba.
              </p>
            )}
            {parsed.cases.length ? (
              <p className="mt-5 rounded-lg border border-tn-border/60 bg-tn-surface/50 p-3 text-[12px] text-tn-text-secondary">
                Los {parsed.cases.length} casos de ejemplo están abajo, en la terminal, con su entrada y salida esperada.
              </p>
            ) : null}

            {problem.time_limit || memory ? (
              <div className="mt-4 flex gap-4 border-t border-tn-border/60 pt-3 text-[11px] text-tn-text-secondary">
                {problem.time_limit ? (
                  <Hint label={`Tu programa debe terminar en menos de ${problem.time_limit}. Si tarda más, el juez responde TLE (Time Limit Exceeded).`}>
                    <span className="cursor-help">
                      Tiempo límite: <span className="text-tn-text-primary">{problem.time_limit}</span>
                    </span>
                  </Hint>
                ) : null}
                {memory ? (
                  <Hint label={`Tu programa no puede usar más de ${memory} de memoria. Si se pasa, el juez responde MLE (Memory Limit Exceeded).`}>
                    <span className="cursor-help">
                      Memoria: <span className="text-tn-text-primary">{memory}</span>
                    </span>
                  </Hint>
                ) : null}
              </div>
            ) : null}
          </div>
        </aside>

        {/* Editor + terminal */}
        <main className="flex min-w-0 flex-1 flex-col">
          <div className="flex h-9 shrink-0 items-center justify-between border-b border-tn-border bg-tn-surface/40 px-4">
            <span className="text-[11px] font-semibold text-tn-text-secondary" style={{ fontFamily: 'var(--font-mono)' }}>
              {literalMode ? 'respuesta.txt' : `solucion.${langOptions.length ? languageInfo(language).monaco : 'py'}`}
            </span>
            <span className="flex items-center gap-1.5 text-[11px] text-tn-text-secondary">
              {literalMode ? (
                <>
                  escribe la salida esperada, no código
                  <HelpDot label="Este ejercicio es de salida literal: el juez compara el texto que escribas contra la respuesta correcta. No se ejecuta ningún programa." />
                </>
              ) : (
                <>
                  {languageInfo(language).monaco === 'python' ? 'lees con input(), imprimes con print()' : 'lee de la entrada estándar e imprime el resultado'}
                  <HelpDot label="Tu programa recibe los datos por la entrada estándar y debe imprimir exactamente la salida esperada." />
                </>
              )}
            </span>
          </div>
          {literalMode ? (
            <div className="animate-fade-in shrink-0 border-b border-tn-warning/40 bg-tn-warning-bg px-4 py-2 text-[12px] text-tn-warning">
              Ejercicio de salida literal: escribe exactamente el resultado que se pide (sin código). El juez lo compara con
              la respuesta correcta.
            </div>
          ) : null}
          <div className="min-h-0 flex-1">
            <CodeEditor
              value={code}
              language={languageInfo(language).monaco}
              onChange={(v) => {
                codeTouched.current = true
                setCode(v)
              }}
            />
          </div>
          <div className="h-[40%] min-h-[190px] shrink-0 border-t border-tn-border">
            <Terminal
              cases={parsed.cases}
              submitting={submitting}
              error={submitError}
              verdict={verdict}
              score={score}
              attempt={attempts}
            />
          </div>
        </main>

        {/* Tutor */}
        <aside className="flex w-[31%] min-w-[320px] max-w-[460px] shrink-0 flex-col border-l border-tn-border">
          <div className="shrink-0 border-b border-tn-border bg-tn-surface/40 px-4 py-2.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm font-bold">
                <Sparkles size={14} className="text-tn-primary" />
                Tutor
                {usingFallback ? (
                  <Hint label="El tutor con el material del curso no respondió; estás viendo una guía general de respaldo.">
                    <span className="cursor-help text-[10px] font-normal text-tn-warning">(modo local)</span>
                  </Hint>
                ) : null}
              </span>
              <span className="flex items-center gap-1">
                <Hint label="Borrar este chat y volver al nivel 1">
                  <button
                    type="button"
                    disabled={!sessionId || tutorLoading}
                    onClick={resetChat}
                    className="cursor-pointer rounded-lg p-1.5 text-tn-text-secondary transition-colors hover:bg-tn-surface hover:text-tn-text-primary disabled:cursor-not-allowed disabled:opacity-40"
                    aria-label="Empezar de cero"
                  >
                    <RotateCcw size={13} />
                  </button>
                </Hint>
                <HelpDot label="El tutor te guía con el material del curso. No te da el código: te ayuda a encontrar tu error." />
              </span>
            </div>
            <div className="mt-2 flex gap-1.5">
              {([1, 2, 3] as const).map((n) => {
                const lvl = levels.find((l) => l.id === n)
                const state = hintButtonState(n)
                const locked = state.disabled && (n === 3 ? !solutionUnlocked : n > unlockedLevel)
                return (
                  <Hint key={n} label={state.reason}>
                    <button
                      disabled={state.disabled || tutorLoading}
                      onClick={() => askTutor(n)}
                      className={cn(
                        'flex flex-1 items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-all',
                        lvl?.answered
                          ? 'bg-tn-success-bg text-tn-success'
                          : state.disabled
                            ? 'bg-tn-surface text-tn-text-secondary opacity-50'
                            : 'cursor-pointer bg-tn-primary/15 text-tn-primary hover:bg-tn-primary/25 hover:scale-[1.02]',
                      )}
                    >
                      {lvl?.answered ? <CheckCircle2 size={11} /> : locked ? <Lock size={10} /> : <Lightbulb size={11} />}
                      {LEVEL_TITLES[n - 1]}
                    </button>
                  </Hint>
                )
              })}
            </div>
          </div>

          {excerpt ? (
            <div className="shrink-0 border-b border-tn-border px-4 py-3">
              <button
                onClick={() => setShowExcerpt((v) => !v)}
                className="mb-2 flex w-full cursor-pointer items-center justify-between text-[10px] font-bold uppercase tracking-wider text-tn-warning"
              >
                <span className="flex items-center gap-1.5">
                  <BookOpen size={11} /> Del material del curso
                </span>
                <span className="text-tn-text-secondary">{showExcerpt ? 'ocultar' : 'ver'}</span>
              </button>
              {showExcerpt ? (
                <div
                  className="animate-rise max-h-40 overflow-y-auto rounded-md p-3.5"
                  style={{ background: 'var(--color-tn-paper)' }}
                >
                  <p className="whitespace-pre-line text-[12.5px] leading-relaxed text-[#1f2335]">{excerpt}</p>
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
            {messages.length === 0 && !tutorLoading ? (
              <div className="animate-fade-in space-y-3 text-[13px] text-tn-text-secondary">
                <p className="flex items-start gap-2">
                  <Sparkles size={14} className="mt-0.5 shrink-0 text-tn-primary" />
                  {sessionId
                    ? 'Pide una pista arriba o escríbeme tu duda.'
                    : 'Envía tu código y te digo qué revisar. También puedes preguntarme lo que no entiendas del enunciado.'}
                </p>
                <p className="rounded-lg border border-tn-border/60 bg-tn-surface/50 p-3 text-[12px]">
                  No te doy el código resuelto: te ayudo a encontrar el error con el material de tu curso. La explicación
                  completa se abre cuando obtienes AC (Accepted).
                </p>
              </div>
            ) : null}

            {messages.map((m, i) =>
              m.role === 'user' ? (
                <div
                  key={i}
                  className="animate-slide-left ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-tn-primary px-3.5 py-2.5 text-[13px] text-tn-on-primary"
                >
                  {m.content}
                </div>
              ) : (
                <div
                  key={i}
                  className="animate-rise max-w-[92%] rounded-2xl rounded-bl-sm border border-tn-border bg-tn-surface px-3.5 py-2.5"
                >
                  {m.level ? (
                    <p className="mb-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-tn-primary">
                      <Lightbulb size={10} /> {LEVEL_TITLES[m.level - 1]}
                      {m.local ? <span className="font-normal text-tn-text-secondary">· respaldo local</span> : null}
                    </p>
                  ) : null}
                  <Markdown text={m.content} />
                </div>
              ),
            )}

            {tutorLoading ? (
              <div className="animate-fade-in flex max-w-[60%] items-center gap-2 rounded-2xl rounded-bl-sm border border-tn-border bg-tn-surface px-3.5 py-3">
                <span className="flex gap-1">
                  {[0, 1, 2].map((d) => (
                    <span
                      key={d}
                      className="animate-shimmer size-1.5 rounded-full bg-tn-primary"
                      style={{ animationDelay: `${d * 180}ms` }}
                    />
                  ))}
                </span>
                <span className="text-[12px] text-tn-text-secondary">buscando en el material del curso…</span>
              </div>
            ) : null}
            <div ref={chatEndRef} />
          </div>

          <div className="shrink-0 border-t border-tn-border p-3">
            <div className="flex items-end gap-2">
              <textarea
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                disabled={!sessionId || tutorLoading}
                rows={1}
                placeholder={sessionId ? 'Pregúntale al tutor…' : 'Envía tu código primero…'}
                className="max-h-28 min-h-[38px] flex-1 resize-none rounded-xl border border-tn-border bg-tn-surface px-3 py-2.5 text-[13px] text-tn-text-primary outline-none transition-colors placeholder:text-tn-text-secondary focus:border-tn-primary disabled:opacity-60"
                onInput={(e) => {
                  const el = e.currentTarget
                  el.style.height = 'auto'
                  el.style.height = `${Math.min(el.scrollHeight, 112)}px`
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    sendQuestion()
                  }
                }}
              />
              <Button
                icon={Send}
                disabled={!sessionId || tutorLoading || !question.trim()}
                onClick={sendQuestion}
                className="px-3"
              >
                <span className="sr-only">Enviar pregunta</span>
              </Button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
