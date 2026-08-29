import { ArrowRight, GraduationCap, Info, LogIn, Trophy } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { HowToDialog } from '../../components/HowToDialog'
import { Button, Card, Kicker } from '../../components/ui'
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
      const rows = await api
        .progress(user!.id)
        .then((r) => r.progress)
        .catch(() => [])
      const aliases = new Set(problems.map((p) => p.alias))
      const solved = rows.filter((p) => p.status === 'solved' && aliases.has(p.alias)).length
      setProgress({ solved, total: problems.length || 1 })
    }
    load()
  }, [user])

  const pct = Math.round((progress.solved / Math.max(1, progress.total)) * 100)

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-tn-border px-8">
        <h1 className="text-xl font-bold" style={{ fontFamily: 'var(--font-primary)' }}>
          Hola, {user?.display_name?.split(' ')[0] || user?.username}
        </h1>
        <div className="flex items-center gap-2.5">
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Código del curso"
            className="w-44 rounded-lg border border-tn-border bg-tn-bg px-3 py-2 text-sm text-tn-text-primary outline-none transition-colors focus:border-tn-primary"
          />
          <Button variant="outline" icon={LogIn} onClick={() => setJoined(true)} disabled={!code.trim()}>
            Unirse
          </Button>
        </div>
      </header>

      <div className="flex-1 space-y-8 overflow-y-auto p-8">
        {joined ? (
          <p className="animate-rise text-sm text-tn-success">
            Te uniste con el código «{code}». Ya puedes entrar al curso.
          </p>
        ) : null}

        <section className="space-y-4">
          <Kicker>Mis cursos</Kicker>
          <Card className="animate-rise w-full max-w-md space-y-4 p-5">
            <div className="flex items-center gap-3">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-tn-primary/15 text-tn-primary">
                <GraduationCap size={22} />
              </span>
              <div>
                <h3 className="text-base font-bold text-tn-text-primary">{COURSE.title}</h3>
                <p className="text-xs text-tn-text-secondary">{COURSE.teacherName}</p>
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-tn-text-secondary">
                  <Trophy size={12} className={progress.solved ? 'text-tn-success' : ''} />
                  {progress.solved} de {progress.total} ejercicios resueltos
                </span>
                <span className="font-semibold text-tn-text-primary">{pct}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-tn-bg">
                <div
                  className="h-2 rounded-full bg-gradient-to-r from-tn-primary to-tn-cyan transition-all duration-700"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
            <Button icon={ArrowRight} className="w-full justify-center" onClick={() => navigate('/student/curso', { viewTransition: true })}>
              Entrar al curso
            </Button>
          </Card>
        </section>

        <section className="space-y-3">
          <Kicker>Así aprendes en Codazo</Kicker>
          <div className="flex flex-wrap gap-4">
            {[
              ['1', 'Resuelve', 'Elige un ejercicio y escribe tu solución en el editor, con el enunciado al lado.'],
              ['2', 'Envía', 'El juez (OmegaUp) corre tu programa con casos de prueba ocultos y te da un veredicto real.'],
              [
                '3',
                'Entiende',
                'Si falla, el tutor te muestra qué revisar usando el material del curso. No te da el código: te ayuda a llegar.',
              ],
            ].map(([n, title, text], i) => (
              <Card key={n} className="animate-rise min-w-[240px] flex-1 p-4" >
                <div className="flex items-center gap-2">
                  <span className="flex size-6 items-center justify-center rounded-full bg-tn-cyan/20 text-[11px] font-bold text-tn-cyan">
                    {n}
                  </span>
                  <p className="text-sm font-bold text-tn-text-primary">{title}</p>
                </div>
                <p className="mt-2 text-[13px] leading-relaxed text-tn-text-secondary">{text}</p>
                {i === 2 ? (
                  <HowToDialog
                    trigger={
                      <Button variant="ghost" icon={Info} className="mt-2 px-0">
                        Ver la guía completa
                      </Button>
                    }
                  />
                ) : null}
              </Card>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
