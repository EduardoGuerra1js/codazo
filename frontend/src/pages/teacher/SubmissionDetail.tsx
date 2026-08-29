import { ArrowLeft, BookOpen, FileDown, MessageCircleQuestion, Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { VerdictBadge } from '../../components/Glossary'
import { Markdown } from '../../components/Markdown'
import { Button, Card, Kicker } from '../../components/ui'
import { api, ApiError, type HintSession, type TeacherStudentRow, type TeacherSubmit } from '../../lib/api'
import { excerptText, mergeSessionFeedback } from '../../lib/feedback'
import { useSession } from '../../lib/session'

export function SubmissionDetailPage() {
  const { studentId = '', sessionId = '' } = useParams()
  const { user } = useSession()
  const navigate = useNavigate()
  const [student, setStudent] = useState<TeacherStudentRow | null>(null)
  const [submit, setSubmit] = useState<TeacherSubmit | null>(null)
  const [session, setSession] = useState<HintSession | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!user) return
    api
      .teacherStudent(user.id, studentId)
      .then((res) => {
        setStudent(res.student)
        // El veredicto real viene del submit, no del avance de niveles del chat.
        const hs = res.hint_sessions.find((s) => s.id === sessionId)
        setSubmit(res.submits.find((s) => s.id === hs?.submit_id) ?? null)
      })
      .catch(() => {})
    api
      .hintsBySession(sessionId, studentId)
      .then(setSession)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'No se pudo cargar el envío.'))
  }, [studentId, sessionId, user])

  const feedback = session ? mergeSessionFeedback(session) : null
  const excerpt = feedback ? excerptText(feedback.excerptChunks) : ''

  const downloadPdf = async () => {
    if (!session || !feedback) return
    const { downloadFeedbackPdf } = await import('../../lib/pdf')
    downloadFeedbackPdf({
      studentName: student?.display_name || student?.username || 'Alumno',
      problemTitle: session.alias,
      alias: session.alias,
      verdict: submit?.verdict ?? null,
      score: submit?.score ?? null,
      date: submit?.created_at,
      excerpt,
      feedback: feedback.generalText,
      questions: feedback.askedQuestions.map((q) => q.content),
    })
  }

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-tn-border px-8">
        <div className="flex items-center gap-2 text-sm">
          <button
            onClick={() => navigate(`/teacher/alumno/${studentId}`)}
            className="cursor-pointer text-tn-text-secondary transition-colors hover:text-tn-text-primary"
          >
            <ArrowLeft size={15} className="-mt-0.5 inline" /> {student?.display_name || student?.username || 'Ficha'}
          </button>
          <span className="text-tn-text-secondary">/</span>
          <span className="font-semibold">{session?.alias ?? 'Envío'}</span>
        </div>
        <Button variant="outline" icon={FileDown} onClick={downloadPdf} disabled={!session || !feedback}>
          Descargar reporte
        </Button>
      </header>

      <div className="flex-1 overflow-y-auto p-8">
        {error ? <p className="mb-4 text-sm text-tn-danger">{error}</p> : null}
        {!session || !feedback ? (
          <p className="text-sm text-tn-text-secondary">Cargando…</p>
        ) : (
          <div className="mx-auto max-w-3xl animate-fade-in space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold">{session.alias}</h2>
                <p className="text-[12px] text-tn-text-secondary">
                  {student?.display_name || student?.username}
                  {submit ? ` · ${new Date(submit.created_at).toLocaleString('es-MX')}` : ''}
                  {submit ? ` · puntaje ${submit.score} de 1` : ''}
                </p>
              </div>
              <VerdictBadge verdict={submit?.verdict} size="full" />
            </div>

            <div className="space-y-2">
              <Kicker className="flex items-center gap-1.5">
                <Sparkles size={12} /> Retroalimentación que recibió
              </Kicker>
              <Card className="p-5">
                <Markdown text={feedback.generalText} />
              </Card>
            </div>

            <div className="space-y-2">
              <Kicker className="flex items-center gap-1.5">
                <BookOpen size={12} /> Material del curso citado
              </Kicker>
              {excerpt ? (
                <div className="relative rounded-lg p-5" style={{ background: 'var(--color-tn-paper)' }}>
                  <div className="pointer-events-none absolute inset-1 rounded border-2 border-tn-warning" />
                  <p className="relative whitespace-pre-line text-sm leading-relaxed text-[#1f2335]">{excerpt}</p>
                </div>
              ) : (
                <p className="text-sm text-tn-text-secondary">Sin material citado en este envío.</p>
              )}
            </div>

            {feedback.askedQuestions.length ? (
              <div className="space-y-2">
                <Kicker className="flex items-center gap-1.5">
                  <MessageCircleQuestion size={12} /> Preguntas del alumno
                </Kicker>
                <div className="space-y-1.5">
                  {feedback.askedQuestions.map((q) => (
                    <p key={q.id} className="rounded-lg bg-tn-surface px-3.5 py-2 text-sm text-tn-text-primary">
                      “{q.content}”
                    </p>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  )
}
