import { ChevronRight, UserPlus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Badge, Button, Card, verdictTone } from '../../components/ui'
import { PdfCard } from '../../components/ExerciseRow'
import { api, ApiError, type TeacherDashboard } from '../../lib/api'
import { COURSE } from '../../lib/catalog'
import { useSession } from '../../lib/session'

export function TeacherDashboardPage() {
  const { user } = useSession()
  const navigate = useNavigate()
  const [data, setData] = useState<TeacherDashboard | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [showAdd, setShowAdd] = useState(false)

  useEffect(() => {
    if (!user) return
    api
      .teacherDashboard(user.id)
      .then(setData)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'No se pudo cargar el curso.'))
  }, [user])

  const totals = data?.totals
  const problemCount = data?.contest.problem_count ?? 0

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-tn-border px-8">
        <div className="flex items-center gap-2 text-sm">
          <button onClick={() => navigate('/teacher/cursos')} className="cursor-pointer text-tn-text-secondary hover:text-tn-text-primary">
            Cursos
          </button>
          <span className="text-tn-text-secondary">/</span>
          <span className="font-semibold">{COURSE.title}</span>
        </div>
        <Button icon={UserPlus} onClick={() => setShowAdd(true)}>
          Agregar estudiantes
        </Button>
      </header>

      <div className="flex-1 space-y-8 overflow-y-auto p-8">
        {error ? <p className="text-sm text-tn-danger">{error}</p> : null}

        <section className="grid grid-cols-4 gap-4">
          {[
            ['Alumnos en el curso', totals?.students ?? '—'],
            ['Problemas del contest', problemCount],
            ['Envíos totales', totals?.submits ?? '—'],
            ['AC totales', totals?.accepted ?? '—'],
          ].map(([label, value]) => (
            <Card key={label} className="p-4">
              <p className="text-2xl font-bold text-tn-text-primary">{value}</p>
              <p className="text-xs text-tn-text-secondary">{label}</p>
            </Card>
          ))}
        </section>

        <section className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-tn-text-secondary">Libros y guías (PDF)</p>
          <div className="flex gap-4">
            <PdfCard title="arreglos-recorrido.pdf" />
          </div>
          <label className="block max-w-md text-xs font-semibold text-tn-text-secondary">
            OmegaUp Contest Alias
            <input
              defaultValue={data?.contest.alias ?? COURSE.alias}
              className="mt-1 w-full rounded-lg border border-tn-border bg-tn-bg px-3 py-2 text-sm text-tn-text-primary outline-none focus:border-tn-primary"
            />
          </label>
        </section>

        <section className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-tn-text-secondary">
            Progreso de alumnos · clic en Ver ficha
          </p>
          <Card className="overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-tn-border text-xs text-tn-text-secondary">
                  <th className="px-4 py-3">Alumno</th>
                  <th className="px-4 py-3">Último problema</th>
                  <th className="px-4 py-3">Envíos</th>
                  <th className="px-4 py-3">AC</th>
                  <th className="px-4 py-3">Veredicto</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {!data ? (
                  <tr>
                    <td className="px-4 py-4 text-tn-text-secondary" colSpan={6}>
                      Cargando…
                    </td>
                  </tr>
                ) : data.students.length === 0 ? (
                  <tr>
                    <td className="px-4 py-4 text-tn-text-secondary" colSpan={6}>
                      Todavía no hay alumnos con envíos.
                    </td>
                  </tr>
                ) : (
                  data.students.map((s) => (
                    <tr key={s.id} className="border-b border-tn-border/50">
                      <td className="px-4 py-3 font-semibold">{s.display_name || s.username}</td>
                      <td className="px-4 py-3 text-tn-text-secondary">{s.last_submit?.alias ?? '—'}</td>
                      <td className="px-4 py-3">{s.submit_count}</td>
                      <td className="px-4 py-3">{s.accepted_count}</td>
                      <td className="px-4 py-3">
                        {s.last_submit ? <Badge tone={verdictTone(s.last_submit.verdict)}>{s.last_submit.verdict}</Badge> : '—'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button variant="outline" icon={ChevronRight} onClick={() => navigate(`/teacher/alumno/${s.id}`)}>
                          Ver ficha
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </Card>
        </section>
      </div>

      {showAdd ? (
        <div className="fixed inset-0 flex items-center justify-center bg-black/60" onClick={() => setShowAdd(false)}>
          <div className="w-[420px] space-y-4 rounded-2xl border border-tn-border bg-tn-surface p-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold">Agregar estudiantes</h3>
            <label className="block text-xs font-semibold text-tn-text-secondary">
              Usuarios (separados por coma)
              <input
                placeholder="ana, carlos, sofia"
                className="mt-1 w-full rounded-lg border border-tn-border bg-tn-bg px-3 py-2 text-sm text-tn-text-primary outline-none focus:border-tn-primary"
              />
            </label>
            <p className="text-xs text-tn-text-secondary">
              Demo: hoy cualquier estudiante se registra solo desde el login. Este alta manual queda como mock.
            </p>
            <div className="flex justify-end gap-2.5">
              <Button variant="outline" onClick={() => setShowAdd(false)}>
                Cerrar
              </Button>
              <Button onClick={() => setShowAdd(false)}>Agregar</Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
