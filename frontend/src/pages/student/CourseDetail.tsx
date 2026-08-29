import { LogOut } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ExerciseRow, PdfCard } from '../../components/ExerciseRow'
import { Button } from '../../components/ui'
import { api, type HintSession, type Problem } from '../../lib/api'
import { COURSE, FALLBACK_PROBLEMS } from '../../lib/catalog'
import { useSession } from '../../lib/session'

interface ExerciseState {
  problem: Problem
  attempts: number
  lastVerdict: 'AC' | 'WA' | null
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

      let sessions: HintSession[] = []
      if (user) {
        try {
          const res = await api.hintsByUser(user.id)
          sessions = res.sessions
        } catch {
          sessions = []
        }
      }

      const byAlias = new Map<string, HintSession[]>()
      for (const s of sessions) {
        byAlias.set(s.alias, [...(byAlias.get(s.alias) ?? []), s])
      }

      const list: ExerciseState[] = problems.map((problem) => {
        const own = byAlias.get(problem.alias) ?? []
        const lastVerdict: 'AC' | 'WA' | null = own.length === 0 ? null : own.some((s) => s.unlocked_level >= 3) ? 'AC' : 'WA'
        return { problem, attempts: own.length, lastVerdict }
      })

      if (alive) setExercises(list)
    }
    load()
    return () => {
      alive = false
    }
  }, [user])

  const pendientes = exercises?.filter((e) => e.attempts === 0) ?? []
  const entregados = exercises?.filter((e) => e.attempts > 0) ?? []

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-tn-border px-8">
        <div className="flex items-center gap-2 text-sm">
          <button onClick={() => navigate('/student')} className="cursor-pointer text-tn-text-secondary hover:text-tn-text-primary">
            Cursos
          </button>
          <span className="text-tn-text-secondary">/</span>
          <span className="font-semibold text-tn-text-primary">{COURSE.title}</span>
        </div>
        <Button variant="outline" icon={LogOut} onClick={() => navigate('/student')}>
          Salir del curso
        </Button>
      </header>

      <div className="flex-1 space-y-8 overflow-y-auto p-8">
        <section className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-tn-text-secondary">Documentos del curso</p>
          <div className="flex gap-4">
            <PdfCard title="Arreglos y suma" />
            <PdfCard title="Grafos" />
            <PdfCard title="Programación dinámica" />
          </div>
        </section>

        <section className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-tn-text-secondary">Ejercicios</p>

          {exercises === null ? (
            <p className="text-sm text-tn-text-secondary">Cargando ejercicios…</p>
          ) : (
            <>
              <div className="space-y-2.5">
                <p className="text-sm font-semibold text-tn-warning">Pendientes</p>
                {pendientes.length === 0 ? (
                  <p className="text-sm text-tn-text-secondary">Sin ejercicios pendientes.</p>
                ) : (
                  pendientes.map((e) => (
                    <ExerciseRow
                      key={e.problem.alias}
                      title={e.problem.title}
                      meta={`${e.problem.topic} · sin intentos`}
                      actionLabel="Resolver"
                      onAction={() => navigate(`/student/arena/${e.problem.alias}`)}
                    />
                  ))
                )}
              </div>

              <div className="space-y-2.5">
                <p className="text-sm font-semibold text-tn-text-primary">Entregados</p>
                {entregados.length === 0 ? (
                  <p className="text-sm text-tn-text-secondary">Todavía no has entregado nada.</p>
                ) : (
                  entregados.map((e) => (
                    <ExerciseRow
                      key={e.problem.alias}
                      title={e.problem.title}
                      meta={`${e.problem.topic} · ${e.attempts} intento${e.attempts === 1 ? '' : 's'}`}
                      verdict={e.lastVerdict}
                      actionLabel="Ver intentos"
                      onAction={() => navigate(`/student/historial/${e.problem.alias}`)}
                    />
                  ))
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  )
}
