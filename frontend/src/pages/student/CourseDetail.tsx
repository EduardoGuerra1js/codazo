import { GraduationCap, Info, LogOut, Trophy } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ExerciseCard, MaterialCard, type ExerciseStatus } from '../../components/ExerciseRow'
import { HowToDialog } from '../../components/HowToDialog'
import { Button, Card, Kicker } from '../../components/ui'
import { api, type Problem, type ProgressRow } from '../../lib/api'
import { COURSE, FALLBACK_PROBLEMS } from '../../lib/catalog'
import { useSession } from '../../lib/session'

interface ExerciseState {
  problem: Problem
  attempts: number
  status: ExerciseStatus
  lastVerdict: string | null
}

export function CourseDetailPage() {
  const { user } = useSession()
  const navigate = useNavigate()
  const [exercises, setExercises] = useState<ExerciseState[] | null>(null)

  useEffect(() => {
    let alive = true
    async function load() {
      let problems: Problem[]
      try {
        problems = await api.problems()
        if (!problems.length) problems = FALLBACK_PROBLEMS
      } catch {
        problems = FALLBACK_PROBLEMS
      }

      // /progress es la fuente autoritativa: status, último veredicto y número de envíos.
      let progress: ProgressRow[] = []
      if (user) {
        progress = await api
          .progress(user.id)
          .then((r) => r.progress)
          .catch(() => [])
      }
      const byAlias = new Map(progress.map((p) => [p.alias, p]))

      const list: ExerciseState[] = problems.map((problem) => {
        const p = byAlias.get(problem.alias)
        const attempts = p?.submit_count ?? 0
        return {
          problem,
          attempts,
          status: p?.status === 'solved' ? 'solved' : attempts > 0 ? 'in_progress' : 'pending',
          lastVerdict: p?.last_verdict ?? null,
        }
      })

      if (alive) setExercises(list)
    }
    load()
    return () => {
      alive = false
    }
  }, [user])

  const solved = exercises?.filter((e) => e.status === 'solved') ?? []
  const inProgress = exercises?.filter((e) => e.status === 'in_progress') ?? []
  const pending = exercises?.filter((e) => e.status === 'pending') ?? []
  const total = exercises?.length ?? 0
  const pct = total ? Math.round((solved.length / total) * 100) : 0

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-tn-border px-8">
        <div className="flex items-center gap-2 text-sm">
          <button
            onClick={() => navigate('/student', { viewTransition: true })}
            className="cursor-pointer text-tn-text-secondary transition-colors hover:text-tn-text-primary"
          >
            Cursos
          </button>
          <span className="text-tn-text-secondary">/</span>
          <span className="font-semibold text-tn-text-primary">{COURSE.title}</span>
        </div>
        <div className="flex items-center gap-2">
          <HowToDialog
            trigger={
              <Button variant="outline" icon={Info}>
                ¿Cómo funciona?
              </Button>
            }
          />
          <Button variant="ghost" icon={LogOut} onClick={() => navigate('/student', { viewTransition: true })}>
            Salir
          </Button>
        </div>
      </header>

      <div className="flex-1 space-y-8 overflow-y-auto p-8">
        <Card className="animate-rise flex flex-wrap items-center justify-between gap-5 p-5">
          <div className="flex items-center gap-3.5">
            <span className="flex size-11 items-center justify-center rounded-xl bg-tn-primary/15 text-tn-primary">
              <GraduationCap size={22} />
            </span>
            <div>
              <p className="text-base font-bold">{COURSE.title}</p>
              <p className="text-xs text-tn-text-secondary">
                {COURSE.teacherName} · {total} {total === 1 ? 'ejercicio' : 'ejercicios'}
              </p>
            </div>
          </div>
          <div className="min-w-[220px] flex-1">
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 text-tn-text-secondary">
                <Trophy size={12} className={solved.length ? 'text-tn-success' : ''} />
                {solved.length} de {total} resueltos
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
        </Card>

        <section className="space-y-3">
          <Kicker>Material del curso</Kicker>
          <MaterialCard
            title="Libro del curso"
            note="El tutor busca en este material para darte pistas y te muestra el fragmento exacto que necesitas repasar."
          />
        </section>

        <section className="space-y-6">
          <Kicker>Ejercicios</Kicker>

          {exercises === null ? (
            <div className="space-y-2">
              {[0, 1, 2].map((i) => (
                <div key={i} className="animate-shimmer h-16 rounded-xl bg-tn-surface" style={{ animationDelay: `${i * 120}ms` }} />
              ))}
            </div>
          ) : (
            <>
              {inProgress.length ? (
                <div className="space-y-2.5">
                  <p className="text-sm font-semibold text-tn-warning">Continuar</p>
                  {inProgress.map((e, i) => (
                    <ExerciseCard
                      key={e.problem.alias}
                      title={e.problem.title}
                      topic={e.problem.topic}
                      status={e.status}
                      attempts={e.attempts}
                      verdict={e.lastVerdict}
                      actionLabel="Continuar"
                      onAction={() => navigate(`/student/arena/${e.problem.alias}`, { viewTransition: true })}
                      onSecondary={() => navigate(`/student/historial/${e.problem.alias}`, { viewTransition: true })}
                      delay={i * 50}
                    />
                  ))}
                </div>
              ) : null}

              {pending.length ? (
                <div className="space-y-2.5">
                  <p className="text-sm font-semibold text-tn-text-primary">Por empezar</p>
                  {pending.map((e, i) => (
                    <ExerciseCard
                      key={e.problem.alias}
                      title={e.problem.title}
                      topic={e.problem.topic}
                      status={e.status}
                      attempts={e.attempts}
                      actionLabel="Resolver"
                      onAction={() => navigate(`/student/arena/${e.problem.alias}`, { viewTransition: true })}
                      delay={i * 50}
                    />
                  ))}
                </div>
              ) : null}

              {solved.length ? (
                <div className="space-y-2.5">
                  <p className="flex items-center gap-1.5 text-sm font-semibold text-tn-success">
                    <Trophy size={13} /> Resueltos
                  </p>
                  {solved.map((e, i) => (
                    <ExerciseCard
                      key={e.problem.alias}
                      title={e.problem.title}
                      topic={e.problem.topic}
                      status={e.status}
                      attempts={e.attempts}
                      verdict="AC"
                      actionLabel="Repasar"
                      onAction={() => navigate(`/student/arena/${e.problem.alias}`, { viewTransition: true })}
                      onSecondary={() => navigate(`/student/historial/${e.problem.alias}`, { viewTransition: true })}
                      delay={i * 50}
                    />
                  ))}
                </div>
              ) : null}

              {total === 0 ? (
                <p className="text-sm text-tn-text-secondary">
                  No hay ejercicios disponibles. Revisa que el concurso de OmegaUp tenga problemas asignados.
                </p>
              ) : null}
            </>
          )}
        </section>
      </div>
    </div>
  )
}
