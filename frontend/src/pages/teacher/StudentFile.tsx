import { ArrowLeft, ChevronRight, Download } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { VerdictBadge } from '../../components/Glossary'
import { Button, Card, Kicker } from '../../components/ui'
import { Hint } from '../../components/ui/tooltip'
import { api, ApiError, type TeacherStudentDetail } from '../../lib/api'
import { initials, useSession } from '../../lib/session'

export function StudentFilePage() {
  const { studentId = '' } = useParams()
  const { user } = useSession()
  const navigate = useNavigate()
  const [data, setData] = useState<TeacherStudentDetail | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!user) return
    api
      .teacherStudent(user.id, studentId)
      .then(setData)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'No se pudo cargar la ficha.'))
  }, [studentId, user])

  const student = data?.student
  const submits = data?.submits ?? []
  const ac = submits.filter((s) => s.verdict === 'AC').length
  const wa = submits.filter((s) => s.verdict !== 'AC').length

  const sessionBySubmit = new Map((data?.hint_sessions ?? []).map((s) => [s.submit_id, s]))

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-tn-border px-8">
        <div className="flex items-center gap-2 text-sm">
          <button onClick={() => navigate('/teacher/curso')} className="cursor-pointer text-tn-text-secondary hover:text-tn-text-primary">
            <ArrowLeft size={15} className="-mt-0.5 inline" /> Clases
          </button>
          <span className="text-tn-text-secondary">/</span>
          <span className="font-semibold">{student?.display_name || student?.username || 'Alumno'}</span>
        </div>
        {user ? (
          <a href={api.teacherReportDownloadUrl(user.id)} target="_blank" rel="noreferrer">
            <Button variant="outline" icon={Download}>
              Descargar reporte de clase
            </Button>
          </a>
        ) : null}
      </header>

      <div className="flex-1 overflow-y-auto p-8">
        {error ? <p className="mb-4 text-sm text-tn-danger">{error}</p> : null}

        <Card className="mb-6 flex items-center gap-6 p-5">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-tn-primary text-lg font-bold text-tn-on-primary">
            {initials(student?.display_name || student?.username || '??')}
          </div>
          <div className="flex-1">
            <p className="text-lg font-bold">{student?.display_name || student?.username}</p>
            <p className="text-sm text-tn-text-secondary">
              Estudiante · último problema {student?.last_submit?.alias ?? '—'}
            </p>
          </div>
          <div className="flex gap-3">
            {[
              ['Envíos', student?.submit_count ?? 0, 'Total de envíos al juez'],
              ['AC (Accepted)', ac, 'Accepted: envíos aceptados (correctos)'],
              ['Fallidos', wa, 'Envíos que no fueron aceptados (WA, TLE, RTE, etc.)'],
            ].map(([l, v, help]) => (
              <Hint key={String(l)} label={String(help)}>
                <div className="cursor-help rounded-lg bg-tn-bg px-4 py-2 text-center">
                  <p className="text-lg font-bold">{v}</p>
                  <p className="text-xs text-tn-text-secondary">{l}</p>
                </div>
              </Hint>
            ))}
          </div>
        </Card>

        <Kicker className="mb-3">Historial de envíos</Kicker>
        <div className="space-y-2">
          {data === null ? (
            <p className="text-sm text-tn-text-secondary">Cargando…</p>
          ) : submits.length === 0 ? (
            <p className="text-sm text-tn-text-secondary">Sin envíos todavía.</p>
          ) : (
            submits
              .slice()
              .reverse()
              .map((s) => {
                const session = sessionBySubmit.get(s.id)
                return (
                  <button
                    key={s.id}
                    disabled={!session}
                    onClick={() => session && navigate(`/teacher/alumno/${studentId}/envio/${session.id}`)}
                    className="flex w-full items-center justify-between rounded-xl bg-tn-surface px-4 py-3 text-left disabled:opacity-60"
                  >
                    <div>
                      <span className="text-sm font-semibold">{s.alias}</span>
                      <p className="text-xs text-tn-text-secondary">{new Date(s.created_at).toLocaleString()}</p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <VerdictBadge verdict={s.verdict} />
                      <ChevronRight size={16} className="text-tn-text-secondary" />
                    </div>
                  </button>
                )
              })
          )}
        </div>
      </div>
    </div>
  )
}
