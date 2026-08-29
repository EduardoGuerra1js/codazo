import { ArrowRight, LogIn } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Badge, Button, Card } from '../../components/ui'
import { api } from '../../lib/api'
import { COURSE, FALLBACK_PROBLEMS } from '../../lib/catalog'
import { useSession } from '../../lib/session'

export function StudentDashboardPage() {
  const { user } = useSession()
  const navigate = useNavigate()
  const [code, setCode] = useState('')
  const [joined, setJoined] = useState(false)
  const [progress, setProgress] = useState({ solved: 0, total: FALLBACK_PROBLEMS.length })

  useEffect(() => {
    if (!user) return
    async function load() {
      const problems = await api.problems().catch(() => FALLBACK_PROBLEMS)
      const sessions = await api
        .hintsByUser(user!.id)
        .then((r) => r.sessions)
        .catch(() => [])
      const solvedAliases = new Set(sessions.filter((s) => s.unlocked_level >= 3).map((s) => s.alias))
      setProgress({ solved: solvedAliases.size, total: problems.length || 1 })
    }
    load()
  }, [user])

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-tn-border px-8">
        <h1 className="text-xl font-bold" style={{ fontFamily: 'var(--font-primary)' }}>
          Hola, {user?.display_name?.split(' ')[0] || user?.username}
        </h1>
        <div className="flex items-center gap-3">
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Código del curso"
            className="w-44 rounded-lg border border-tn-border bg-tn-bg px-3 py-2 text-sm text-tn-text-primary outline-none focus:border-tn-primary"
          />
          <Button variant="outline" icon={LogIn} onClick={() => setJoined(true)}>
            Unirse
          </Button>
        </div>
      </header>

      <div className="flex-1 space-y-8 overflow-y-auto p-8">
        {joined ? (
          <p className="text-sm text-tn-success">Te uniste con el código «{code}» (demo: se vincula al curso activo).</p>
        ) : null}

        <section className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-tn-text-secondary">Mis cursos</p>
          <div className="flex flex-wrap gap-5">
            <Card className="w-[400px] space-y-4 p-5">
              <div>
                <h3 className="text-base font-bold text-tn-text-primary">{COURSE.title}</h3>
                <p className="text-xs text-tn-text-secondary">{COURSE.teacherName}</p>
              </div>
              <div className="space-y-1.5">
                <p className="text-xs text-tn-text-secondary">
                  {progress.solved} de {progress.total} resueltos
                </p>
                <div className="h-2 w-full rounded-full bg-tn-bg">
                  <div
                    className="h-2 rounded-full bg-tn-primary"
                    style={{ width: `${Math.min(100, (progress.solved / Math.max(1, progress.total)) * 100)}%` }}
                  />
                </div>
              </div>
              <Button icon={ArrowRight} className="w-full justify-center" onClick={() => navigate('/student/curso')}>
                Ver curso
              </Button>
            </Card>
          </div>
        </section>

        <section className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-tn-text-secondary">Cómo funciona</p>
          <div className="flex gap-4">
            {[
              ['1', 'Entra al curso y elige un ejercicio pendiente.'],
              ['2', 'Resuelve en el editor y envía — el juez (OmegaUp) da el veredicto real.'],
              ['3', 'Si falla, el coach da diagnóstico + guía anclada al libro. Nunca el código.'],
            ].map(([n, t]) => (
              <Card key={n} className="flex-1 p-4">
                <Badge tone="cyan">{n}</Badge>
                <p className="mt-2 text-sm text-tn-text-secondary">{t}</p>
              </Card>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
