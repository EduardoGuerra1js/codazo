import { ArrowLeft, BookOpen, Code2, FileDown, MessageCircleQuestion, Pencil, Sparkles } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { VerdictBadge } from '../../components/Glossary'
import { Markdown } from '../../components/Markdown'
import { Button, Card, Kicker } from '../../components/ui'
import { Hint } from '../../components/ui/tooltip'
import { api, type HintSession, type Problem, type ProgressRow } from '../../lib/api'
import { FALLBACK_PROBLEMS } from '../../lib/catalog'
import { cn } from '../../lib/cn'
import { excerptText, mergeSessionFeedback } from '../../lib/feedback'
import { useSession } from '../../lib/session'
import { getCachedSubmission } from '../../lib/sourceCache'

function SectionTitle({ icon: Icon, children }: { icon: typeof BookOpen; children: React.ReactNode }) {
  return (
    <Kicker className="flex items-center gap-1.5">
      <Icon size={12} /> {children}
    </Kicker>
  )
}

export function HistoryPage() {
  const { alias = '' } = useParams()
  const { user } = useSession()
  const navigate = useNavigate()

  const [problem, setProblem] = useState<Problem | undefined>(FALLBACK_PROBLEMS.find((p) => p.alias === alias))
  const [sessions, setSessions] = useState<HintSession[] | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [progress, setProgress] = useState<ProgressRow | null>(null)

  useEffect(() => {
    api
      .problems()
      .then((list) => {
        const found = list.find((p) => p.alias === alias)
        if (found) setProblem(found)
      })
      .catch(() => {})
  }, [alias])

  useEffect(() => {
    let alive = true
    if (!user) return
    api
      .hintsByUser(user.id)
      .then((res) => {
        if (!alive) return
        const own = res.sessions.filter((s) => s.alias === alias)
        setSessions(own)
        setSelectedId(own[0]?.hint_session_id ?? null)
      })
      .catch(() => alive && setSessions([]))
    api
      .progress(user.id, alias)
      .then((r) => alive && setProgress(r.progress[0] ?? null))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [alias, user])

  // El veredicto por intento no lo expone el backend: usamos el caché del envío y,
  // como respaldo para el intento más reciente, el último veredicto de /progress.
  const verdictFor = (s: HintSession): string | null => {
    const cached = getCachedSubmission(s.hint_session_id)
    if (cached?.verdict) return cached.verdict
    const isLatest = sessions?.[0]?.hint_session_id === s.hint_session_id
    if (isLatest && progress?.last_verdict) return progress.last_verdict
    return null
  }

  const selected = useMemo(() => sessions?.find((s) => s.hint_session_id === selectedId) ?? null, [sessions, selectedId])
  const feedback = useMemo(() => (selected ? mergeSessionFeedback(selected) : null), [selected])
  const excerpt = feedback ? excerptText(feedback.excerptChunks) : ''
  const cached = selected ? getCachedSubmission(selected.hint_session_id) : null
  const total = sessions?.length ?? 0
  const attemptNumber = selected && sessions ? total - sessions.findIndex((s) => s.hint_session_id === selected.hint_session_id) : undefined

  // jsPDF es pesado: solo se carga cuando el alumno descarga el reporte.
  const downloadPdf = async () => {
    if (!selected || !feedback) return
    const { downloadFeedbackPdf } = await import('../../lib/pdf')
    downloadFeedbackPdf({
      studentName: user?.display_name || user?.username || 'Alumno',
      problemTitle: problem?.title ?? alias,
      alias,
      verdict: verdictFor(selected),
      score: cached?.score ?? progress?.best_score ?? null,
      date: cached?.created_at,
      attemptNumber,
      totalAttempts: total,
      excerpt,
      feedback: feedback.generalText,
      code: cached?.source ?? null,
      questions: feedback.askedQuestions.map((q) => q.content),
    })
  }

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-tn-border px-8">
        <div className="flex items-center gap-2 text-sm">
          <button
            onClick={() => navigate('/student/curso', { viewTransition: true })}
            className="cursor-pointer text-tn-text-secondary transition-colors hover:text-tn-text-primary"
          >
            <ArrowLeft size={15} className="-mt-0.5 inline" /> Curso
          </button>
          <span className="text-tn-text-secondary">/</span>
          <span className="font-semibold text-tn-text-primary">{problem?.title ?? alias}</span>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" icon={Pencil} onClick={() => navigate(`/student/arena/${alias}`, { viewTransition: true })}>
            Seguir resolviendo
          </Button>
          <Hint label="Genera un PDF con la retroalimentación, el material citado y tu código">
            <Button variant="outline" icon={FileDown} onClick={downloadPdf} disabled={!selected || !feedback}>
              Descargar reporte
            </Button>
          </Hint>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <div className="w-[300px] shrink-0 space-y-2 overflow-y-auto border-r border-tn-border p-5">
          <Kicker>Tus intentos</Kicker>
          {sessions === null ? (
            <p className="text-sm text-tn-text-secondary">Cargando…</p>
          ) : sessions.length === 0 ? (
            <div className="space-y-3">
              <p className="text-sm text-tn-text-secondary">Todavía no has enviado nada en este ejercicio.</p>
              <Button icon={Pencil} onClick={() => navigate(`/student/arena/${alias}`, { viewTransition: true })}>
                Empezar
              </Button>
            </div>
          ) : (
            sessions.map((s, idx) => {
              const n = total - idx
              const active = s.hint_session_id === selectedId
              const v = verdictFor(s)
              const when = getCachedSubmission(s.hint_session_id)?.created_at
              return (
                <button
                  key={s.hint_session_id}
                  onClick={() => setSelectedId(s.hint_session_id)}
                  className={cn(
                    'animate-rise block w-full cursor-pointer rounded-xl border px-3.5 py-3 text-left transition-all hover:border-tn-primary/60',
                    active ? 'border-tn-primary bg-tn-primary/10' : 'border-transparent bg-tn-surface',
                  )}
                  style={{ animationDelay: `${idx * 40}ms` }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-tn-text-primary">Envío {n}</span>
                    {v ? <VerdictBadge verdict={v} /> : null}
                  </div>
                  <p className="mt-0.5 text-[11px] text-tn-text-secondary">
                    {when ? new Date(when).toLocaleString('es-MX', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'envío anterior'}
                  </p>
                </button>
              )
            })
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-7">
          {!selected || !feedback ? (
            <p className="text-sm text-tn-text-secondary">Selecciona un envío para ver su retroalimentación.</p>
          ) : (
            <div className="mx-auto max-w-3xl animate-fade-in space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xl font-bold">{problem?.title ?? alias}</p>
                  <p className="text-[12px] text-tn-text-secondary">
                    Envío {attemptNumber} de {total}
                    {typeof cached?.score === 'number' ? ` · puntaje (score) ${cached.score} de 1` : ''}
                  </p>
                </div>
                <VerdictBadge verdict={verdictFor(selected)} size="full" />
              </div>

              <div className="space-y-2">
                <SectionTitle icon={Sparkles}>Retroalimentación del tutor</SectionTitle>
                <Card className="p-5">
                  <Markdown text={feedback.generalText} />
                </Card>
              </div>

              <div className="space-y-2">
                <SectionTitle icon={BookOpen}>Material del curso que usó el tutor</SectionTitle>
                {excerpt ? (
                  <div className="relative rounded-lg p-5" style={{ background: 'var(--color-tn-paper)' }}>
                    <div className="animate-glow pointer-events-none absolute inset-1 rounded border-2 border-tn-warning" />
                    <p className="relative whitespace-pre-line text-sm leading-relaxed text-[#1f2335]">{excerpt}</p>
                  </div>
                ) : (
                  <p className="text-sm text-tn-text-secondary">Este envío no tiene material citado.</p>
                )}
              </div>

              {feedback.askedQuestions.length > 0 ? (
                <div className="space-y-2">
                  <SectionTitle icon={MessageCircleQuestion}>Lo que le preguntaste</SectionTitle>
                  <div className="space-y-1.5">
                    {feedback.askedQuestions.map((q) => (
                      <p key={q.id} className="rounded-lg bg-tn-surface px-3.5 py-2 text-sm text-tn-text-primary">
                        “{q.content}”
                      </p>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="space-y-2">
                <SectionTitle icon={Code2}>Código que enviaste</SectionTitle>
                {cached?.source ? (
                  <Card
                    className="overflow-x-auto bg-tn-terminal p-4 text-[12.5px] text-tn-text-primary"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    <pre className="whitespace-pre">{cached.source}</pre>
                  </Card>
                ) : (
                  <p className="text-sm text-tn-text-secondary">
                    Este envío se hizo en otro navegador o antes de activarse el guardado local, así que no se puede mostrar
                    el código.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
