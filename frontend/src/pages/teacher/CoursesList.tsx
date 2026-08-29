import { ArrowRight, Check, Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Card } from '../../components/ui'
import { api } from '../../lib/api'
import { COURSE } from '../../lib/catalog'
import { useSession } from '../../lib/session'

export function CoursesListPage() {
  const { user } = useSession()
  const navigate = useNavigate()
  const [showCreate, setShowCreate] = useState(false)
  const [name, setName] = useState('')
  const [stats, setStats] = useState({ students: 0, problems: 0 })

  useEffect(() => {
    if (!user) return
    api
      .teacherDashboard(user.id)
      .then((d) => setStats({ students: d.totals.students, problems: d.contest.problem_count }))
      .catch(() => {})
  }, [user])

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-tn-border px-8">
        <h1 className="text-xl font-bold" style={{ fontFamily: 'var(--font-primary)' }}>
          Mis cursos
        </h1>
        <Button icon={Plus} onClick={() => setShowCreate(true)}>
          Crear curso
        </Button>
      </header>

      <div className="flex-1 space-y-6 overflow-y-auto p-8">
        <p className="text-xs font-semibold uppercase tracking-wider text-tn-text-secondary">Cursos activos</p>
        <div className="flex flex-wrap gap-5">
          <Card className="w-[400px] space-y-3.5 p-5">
            <h3 className="text-base font-bold">{COURSE.title}</h3>
            <p className="text-xs text-tn-cyan">alias {COURSE.alias}</p>
            <p className="text-sm text-tn-text-secondary">
              {stats.students} alumno{stats.students === 1 ? '' : 's'} · {stats.problems} problema{stats.problems === 1 ? '' : 's'}
            </p>
            <Button icon={ArrowRight} className="w-full justify-center" onClick={() => navigate('/teacher/curso')}>
              Gestionar curso
            </Button>
          </Card>
        </div>
      </div>

      {showCreate ? (
        <div className="fixed inset-0 flex items-center justify-center bg-black/60" onClick={() => setShowCreate(false)}>
          <div className="w-[420px] space-y-4 rounded-2xl border border-tn-border bg-tn-surface p-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold">Crear curso</h3>
            <label className="block text-xs font-semibold text-tn-text-secondary">
              Nombre del curso
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="ICPC Training 2026"
                className="mt-1 w-full rounded-lg border border-tn-border bg-tn-bg px-3 py-2 text-sm text-tn-text-primary outline-none focus:border-tn-primary"
              />
            </label>
            <label className="block text-xs font-semibold text-tn-text-secondary">
              Alias de OmegaUp
              <input
                defaultValue={COURSE.alias}
                className="mt-1 w-full rounded-lg border border-tn-border bg-tn-bg px-3 py-2 text-sm text-tn-text-primary outline-none focus:border-tn-primary"
              />
            </label>
            <p className="text-xs text-tn-text-secondary">
              Demo: el contest real se configura hoy con <code>OMEGAUP_CONTEST_ALIAS</code> en el backend.
            </p>
            <div className="flex justify-end gap-2.5">
              <Button variant="outline" onClick={() => setShowCreate(false)}>
                Cancelar
              </Button>
              <Button icon={Check} onClick={() => setShowCreate(false)}>
                Crear curso
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
