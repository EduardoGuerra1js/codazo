import { ArrowLeft, Lock, Send, Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { CodeEditor } from '../../components/CodeEditor'
import { Badge, Button } from '../../components/ui'
import { api, ApiError, type HintLevel, type Problem, type SubmitResult } from '../../lib/api'
import { FALLBACK_PROBLEMS, STARTER_CODE } from '../../lib/catalog'
import { fallbackFor } from '../../lib/fallbackHints'
import { useSession } from '../../lib/session'

interface ChatBubble {
  role: 'user' | 'assistant'
  content: string
}

const DEFAULT_LEVELS: HintLevel[] = [
  { id: 1, title: 'Diagnóstico', status: 'open', unlocked: true, answered: false },
  { id: 2, title: 'Guía', status: 'locked', unlocked: false, answered: false },
  { id: 3, title: 'Solución', status: 'locked', unlocked: false, answered: false },
]

const SAMPLE_IO: Record<string, { in: string; out: string }> = {
  sumas: { in: '3\n1 2 3', out: '6' },
  palindromo: { in: 'anita lava la tina'.replace(/ /g, ''), out: 'SI' },
  'El-ABC-de-los-grafos': { in: '4 2\n1 2\n2 3', out: '4 2' },
  knapsack: { in: '3 5\n2 3\n3 4\n4 5', out: '7' },
}

export function ArenaPage() {
  const { alias = '' } = useParams()
  const { user } = useSession()
  const navigate = useNavigate()

  const [problem, setProblem] = useState<Problem>(
    FALLBACK_PROBLEMS.find((p) => p.alias === alias) ?? { alias, title: alias, topic: 'general', rag_query: alias, statement_url: '' },
  )
  const [code, setCode] = useState(STARTER_CODE[alias] ?? '# escribe tu solución\n')

  useEffect(() => {
    api
      .problems()
      .then((list) => {
        const found = list.find((p) => p.alias === alias)
        if (found) setProblem(found)
      })
      .catch(() => {
        /* keep fallback */
      })
  }, [alias])

  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [result, setResult] = useState<SubmitResult | null>(null)
  const [levels, setLevels] = useState<HintLevel[]>(DEFAULT_LEVELS)
  const [chat, setChat] = useState<Record<number, ChatBubble[]>>({})
  const [activeLevel, setActiveLevel] = useState<1 | 2 | 3>(1)
  const [levelLoading, setLevelLoading] = useState<number | null>(null)
  const [excerpt, setExcerpt] = useState<string | null>(null)
  const [question, setQuestion] = useState('')
  const [usingFallback, setUsingFallback] = useState(false)

  const io = SAMPLE_IO[alias]

  const advanceLocalLevels = (level: number) => {
    setLevels((prev) =>
      prev.map((l) => {
        if (l.id === level) return { ...l, status: 'done', answered: true }
        if (l.id === level + 1 && l.id !== 3) return { ...l, unlocked: true, status: 'open' }
        return l
      }),
    )
  }

  const requestLevel = async (level: 1 | 2 | 3, questionText?: string) => {
    if (!result) return
    setLevelLoading(level)
    setActiveLevel(level)
    try {
      if (usingFallback || !user) throw new Error('fallback-mode')
      const res = await api.askHint({ hint_session_id: result.hint_session_id, user_id: user.id, level, question: questionText })
      setLevels(res.levels)
      setChat((prev) => ({
        ...prev,
        [level]: [
          ...(questionText ? [{ role: 'user' as const, content: questionText }] : []),
          { role: 'assistant' as const, content: res.answer },
        ],
      }))
      const chunkText = res.chunks?.map((c) => c.content).filter(Boolean).join('\n\n')
      if (chunkText) setExcerpt(chunkText)
      else if (res.answer) setExcerpt((prev) => prev ?? res.answer)
      setSubmitError(null)
    } catch {
      setUsingFallback(true)
      const fb = fallbackFor(level)
      advanceLocalLevels(level)
      setChat((prev) => ({
        ...prev,
        [level]: [
          ...(questionText ? [{ role: 'user' as const, content: questionText }] : []),
          { role: 'assistant' as const, content: fb.answer },
        ],
      }))
      setExcerpt((prev) => prev ?? fb.excerpt)
    } finally {
      setLevelLoading(null)
    }
  }

  const submit = async () => {
    setSubmitting(true)
    setSubmitError(null)
    setResult(null)
    setLevels(DEFAULT_LEVELS)
    setChat({})
    setExcerpt(null)
    setUsingFallback(false)
    try {
      const res = await api.submit({ alias, language: 'py3', source: code, user_id: user?.id })
      setResult(res)
      await requestLevel(1)
    } catch (err) {
      setSubmitError(err instanceof ApiError ? err.message : 'No se pudo enviar (¿el backend / OmegaUp están arriba?).')
    } finally {
      setSubmitting(false)
    }
  }

  const activeLevelData = levels.find((l) => l.id === activeLevel)
  const level3Available = result?.verdict === 'AC'
  const activeMessages = chat[activeLevel] ?? []

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-tn-bg text-tn-text-primary">
      {/* Left pane */}
      <div className="flex h-full w-[720px] shrink-0 flex-col">
        <header className="flex h-[60px] shrink-0 items-center justify-between border-b border-tn-border px-5">
          <div className="flex items-center gap-3 text-sm">
            <button onClick={() => navigate('/student/curso')} className="cursor-pointer text-tn-text-secondary hover:text-tn-text-primary">
              <ArrowLeft size={16} />
            </button>
            <span className="font-semibold">{problem.title}</span>
            <span className="text-tn-text-secondary">
              · {problem.alias} · {"ICPC Training 2026"}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Badge tone="cyan">Python 3</Badge>
            <Button icon={Send} loading={submitting} onClick={submit}>
              Enviar
            </Button>
          </div>
        </header>

        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-tn-border bg-tn-surface px-4 py-2.5">
          <div className="flex-1">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-tn-cyan">Enunciado</p>
            <p className="text-[13px] text-tn-text-primary">Resuelve «{problem.title}» ({problem.topic}). Ver enunciado completo en OmegaUp.</p>
            {io ? (
              <div className="mt-1.5 flex gap-5">
                <div>
                  <p className="text-[9px] font-semibold uppercase tracking-wide text-tn-text-secondary">Entrada</p>
                  <p className="whitespace-pre text-[11px] text-tn-cyan" style={{ fontFamily: 'var(--font-primary)' }}>
                    {io.in}
                  </p>
                </div>
                <div>
                  <p className="text-[9px] font-semibold uppercase tracking-wide text-tn-text-secondary">Salida</p>
                  <p className="whitespace-pre text-[11px] text-tn-cyan" style={{ fontFamily: 'var(--font-primary)' }}>
                    {io.out}
                  </p>
                </div>
              </div>
            ) : null}
          </div>
          <div className="text-right">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-tn-text-secondary">Límites</p>
            <p className="text-xs">1s · 64 MB</p>
          </div>
        </div>

        <div className="min-h-0 flex-1 bg-tn-surface">
          <CodeEditor value={code} onChange={setCode} />
        </div>

        <div className="h-[225px] shrink-0 overflow-y-auto bg-tn-terminal px-4 py-3" style={{ fontFamily: 'var(--font-primary)' }}>
          <p className="text-[11px] font-semibold tracking-wide text-tn-text-secondary">OMEGAUP · VEREDICTO</p>
          {submitting ? <p className="mt-2 text-[13px] text-tn-text-secondary">&gt; Corriendo casos…</p> : null}
          {submitError ? <p className="mt-2 text-[13px] text-tn-danger">&gt; {submitError}</p> : null}
          {result ? (
            <>
              <p className={`mt-2 text-[13px] font-bold ${result.verdict === 'AC' ? 'text-tn-success' : 'text-tn-danger'}`}>
                &gt; {result.verdict} {result.verdict === 'AC' ? 'Accepted' : 'Wrong Answer / juez'}
              </p>
              <p className="text-[13px] text-tn-text-secondary">&gt; score: {result.score}</p>
              <p className="text-[13px] text-tn-text-secondary">
                &gt; {result.verdict === 'AC' ? 'Nivel 3 desbloqueado. La solución sale del libro.' : 'No se muestra el caso oculto. El coach usa el libro.'}
              </p>
            </>
          ) : null}
          {!submitting && !result && !submitError ? <p className="mt-2 text-[13px] text-tn-text-secondary">&gt; Esperando envío…</p> : null}
        </div>
      </div>

      {/* Right pane */}
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="h-[45%] shrink-0 overflow-y-auto border-b border-tn-border bg-tn-surface p-6">
          {excerpt ? (
            <div className="relative rounded-md p-5" style={{ background: 'var(--color-tn-paper)' }}>
              <div className="absolute inset-1 rounded border-2 border-tn-warning shadow-[0_0_15px_rgba(224,175,104,0.6)]" />
              <p className="relative text-[10px] font-bold uppercase tracking-wide text-[#4a4a68]">Del libro</p>
              <p className="relative mt-2 text-sm leading-relaxed text-[#1f2335]">{excerpt}</p>
            </div>
          ) : (
            <div className="flex h-full items-center justify-center text-center text-sm text-tn-text-secondary">
              Envía tu código para que el coach ancle la pista al párrafo del libro.
            </div>
          )}
        </div>

        <div className="flex min-h-0 flex-1 flex-col bg-tn-bg">
          <div className="flex items-center justify-between border-b border-tn-border px-5 py-3">
            <span className="flex items-center gap-2 text-sm font-bold">
              Coach socrático
              {usingFallback ? <span className="text-[10px] font-normal text-tn-text-secondary">(modo local)</span> : null}
            </span>
            <div className="flex gap-2">
              {[1, 2, 3].map((n) => {
                const lvl = levels.find((l) => l.id === n)
                const locked = n === 3 && !level3Available
                const done = lvl?.status === 'done'
                return (
                  <button
                    key={n}
                    disabled={!result || locked}
                    onClick={() => requestLevel(n as 1 | 2 | 3)}
                    className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
                      activeLevel === n
                        ? 'bg-tn-primary text-tn-on-primary'
                        : done
                          ? 'bg-tn-success-bg text-tn-success'
                          : 'bg-tn-surface text-tn-text-secondary'
                    } ${!result || locked ? 'opacity-40' : 'cursor-pointer'}`}
                  >
                    {n} {n === 1 ? 'Diagnóstico' : n === 2 ? 'Guía' : locked ? <Lock size={11} /> : 'Solución'}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
            {!result ? (
              <p className="text-sm text-tn-text-secondary">Envía tu código para desbloquear el diagnóstico.</p>
            ) : levelLoading === activeLevel ? (
              <p className="flex items-center gap-2 text-sm text-tn-text-secondary">
                <Sparkles size={14} className="animate-pulse" /> Pensando (puede tardar hasta 60s)…
              </p>
            ) : activeMessages.length ? (
              activeMessages.map((m, i) => (
                <div
                  key={i}
                  className={`max-w-[85%] rounded-lg px-3.5 py-2.5 text-sm ${
                    m.role === 'user' ? 'ml-auto bg-tn-primary text-tn-on-primary' : 'border border-tn-border bg-tn-surface text-tn-text-primary'
                  }`}
                >
                  {m.content}
                </div>
              ))
            ) : (
              <p className="text-sm text-tn-text-secondary">
                {activeLevel === 3 && !level3Available ? 'Candado · logra AC para ver la solución del libro.' : 'Pide esta pista con los botones de arriba.'}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 border-t border-tn-border px-4 py-3">
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              disabled={!result || !activeLevelData?.unlocked}
              placeholder={
                !result
                  ? 'Envía tu código primero…'
                  : activeLevel === 3 && !level3Available
                    ? 'Candado · logra AC para ver la solución del libro'
                    : 'Pregúntale algo al coach sobre este ejercicio…'
              }
              className="flex-1 rounded-lg border border-tn-border bg-tn-surface px-3 py-2 text-sm text-tn-text-primary outline-none placeholder:text-tn-text-secondary focus:border-tn-primary disabled:opacity-60"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && question.trim()) {
                  requestLevel(activeLevel, question.trim())
                  setQuestion('')
                }
              }}
            />
            <Button
              variant="outline"
              icon={Send}
              disabled={!result || !activeLevelData?.unlocked || !question.trim()}
              onClick={() => {
                requestLevel(activeLevel, question.trim())
                setQuestion('')
              }}
            >
              Enviar
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
