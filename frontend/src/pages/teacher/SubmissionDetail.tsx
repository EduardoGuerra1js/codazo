import { ArrowLeft, Download } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Badge, Button, Card, Kicker } from '../../components/ui'
import { api, ApiError, type HintSession, type TeacherStudentRow } from '../../lib/api'
import { useSession } from '../../lib/session'

export function SubmissionDetailPage() {
  const { studentId = '', sessionId = '' } = useParams()
  const { user } = useSession()
  const navigate = useNavigate()
  const [student, setStudent] = useState<TeacherStudentRow | null>(null)
  const [session, setSession] = useState<HintSession | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!user) return
    api
      .teacherStudent(user.id, studentId)
      .then((res) => setStudent(res.student))
      .catch(() => {})
    api
      .hintsBySession(sessionId, studentId)
      .then(setSession)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'No se pudo cargar el envío.'))
  }, [studentId, sessionId, user])

  const verdict = session ? (session.unlocked_level >= 3 ? 'AC' : 'WA') : null
  const assistantMsgs = session?.levels
    .flatMap((l) => l.messages ?? [])
    .filter((m) => m.role === 'assistant')
    .map((m) => m.content)

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-tn-border px-8">
        <div className="flex items-center gap-2 text-sm">
          <button
            onClick={() => navigate(`/teacher/alumno/${studentId}`)}
            className="cursor-pointer text-tn-text-secondary hover:text-tn-text-primary"
          >
            <ArrowLeft size={15} className="-mt-0.5 inline" /> {student?.display_name || student?.username || 'Ficha'}
          </button>
          <span className="text-tn-text-secondary">/</span>
          <span className="font-semibold">{session?.alias ?? 'Envío'}</span>
        </div>
        <Button variant="outline" icon={Download} disabled>
          Descargar detalle
        </Button>
      </header>

      <div className="flex-1 overflow-y-auto p-8">
        {error ? <p className="mb-4 text-sm text-tn-danger">{error}</p> : null}
        {!session ? (
          <p className="text-sm text-tn-text-secondary">Cargando…</p>
        ) : (
          <>
            <div className="mb-6 flex items-center gap-3">
              <h2 className="text-xl font-bold">{session.alias}</h2>
              {verdict ? <Badge tone={verdict === 'AC' ? 'success' : 'danger'}>{verdict}</Badge> : null}
            </div>

            <div className="grid grid-cols-2 gap-6">
              <div className="space-y-2">
                <Kicker>Código enviado</Kicker>
                <Card className="bg-tn-terminal p-4 text-sm text-tn-text-secondary" style={{ fontFamily: 'var(--font-primary)' }}>
                  GET /teacher/student no expone el código todavía. El backend necesita agregar el campo `source` a la
                  respuesta para que esta vista sea real (hoy es boceto).
                </Card>
              </div>
              <div className="space-y-2">
                <Kicker>Retroalimentación general</Kicker>
                <Card className="space-y-2 p-4 text-sm">
                  {assistantMsgs && assistantMsgs.length > 0 ? (
                    assistantMsgs.map((c, i) => <p key={i}>{c}</p>)
                  ) : (
                    <p className="text-tn-text-secondary">
                      Sin respuesta del coach todavía (nivel {session.unlocked_level} de 3 abierto).
                    </p>
                  )}
                  <p className="text-xs text-tn-text-secondary">
                    {session.levels.filter((l) => l.status === 'done').length} de 3 niveles con retroalimentación completa.
                  </p>
                </Card>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
