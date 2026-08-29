import { ArrowLeft, Download, Lock } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Badge, Button, Card, Kicker } from '../../components/ui'
import { api, type HintSession, type Problem } from '../../lib/api'
import { FALLBACK_PROBLEMS } from '../../lib/catalog'
import { useSession } from '../../lib/session'

function verdictOf(s: HintSession): 'AC' | 'WA' {
  return s.unlocked_level >= 3 ? 'AC' : 'WA'
}

export function HistoryPage() {
  const { alias = '' } = useParams()
  const { user } = useSession()
  const navigate = useNavigate()
  const [problem, setProblem] = useState<Problem | undefined>(FALLBACK_PROBLEMS.find((p) => p.alias === alias))

  const [sessions, setSessions] = useState<HintSession[] | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)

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
    return () => {
      alive = false
    }
  }, [alias, user])

  const selected = useMemo(() => sessions?.find((s) => s.hint_session_id === selectedId) ?? null, [sessions, selectedId])

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-tn-border px-8">
        <div className="flex items-center gap-2 text-sm">
          <button onClick={() => navigate('/student/curso')} className="cursor-pointer text-tn-text-secondary hover:text-tn-text-primary">
            <ArrowLeft size={15} className="inline -mt-0.5" /> Curso
          </button>
          <span className="text-tn-text-secondary">/</span>
          <span className="font-semibold text-tn-text-primary">Historial · {problem?.title ?? alias}</span>
        </div>
        {user ? (
          <a href={api.reportDownloadUrl(user.id)} target="_blank" rel="noreferrer">
            <Button variant="outline" icon={Download}>
              Descargar mi reporte
            </Button>
          </a>
        ) : null}
      </header>

      <div className="flex flex-1 overflow-hidden">
        <div className="w-[360px] shrink-0 space-y-2 overflow-y-auto border-r border-tn-border p-5">
          <Kicker>Intentos</Kicker>
          {sessions === null ? (
            <p className="text-sm text-tn-text-secondary">Cargando…</p>
          ) : sessions.length === 0 ? (
            <p className="text-sm text-tn-text-secondary">Sin envíos todavía para este ejercicio.</p>
          ) : (
            sessions
              .slice()
              .reverse()
              .map((s, idx) => {
                const n = sessions.length - idx
                const active = s.hint_session_id === selectedId
                return (
                  <button
                    key={s.hint_session_id}
                    onClick={() => setSelectedId(s.hint_session_id)}
                    className={`block w-full rounded-lg border px-3.5 py-3 text-left ${
                      active ? 'border-tn-primary bg-tn-primary/10' : 'border-transparent bg-tn-surface'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-tn-text-primary">
                        {problem?.title ?? alias} · envío {n}
                      </span>
                      <Badge tone={verdictOf(s) === 'AC' ? 'success' : 'danger'}>{verdictOf(s)}</Badge>
                    </div>
                  </button>
                )
              })
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {!selected ? (
            <p className="text-sm text-tn-text-secondary">Selecciona un envío para ver la retroalimentación.</p>
          ) : (
            <Card className="space-y-4 p-5">
              <div className="flex items-center justify-between">
                <div>
                  <Kicker>Retroalimentación · envío seleccionado</Kicker>
                  <p className="mt-1 text-lg font-bold">
                    {problem?.title ?? alias} · {verdictOf(selected)}
                  </p>
                </div>
              </div>

              {selected.levels.map((lvl) => {
                const locked = lvl.id === 3 && verdictOf(selected) !== 'AC'
                const tone = lvl.id === 1 ? 'danger' : lvl.id === 2 ? 'warning' : locked ? 'neutral' : 'success'
                return (
                  <div
                    key={lvl.id}
                    className={`rounded-lg border-l-[3px] p-3.5 ${
                      tone === 'danger'
                        ? 'border-tn-danger bg-tn-danger-bg'
                        : tone === 'warning'
                          ? 'border-tn-warning bg-tn-warning-bg'
                          : tone === 'success'
                            ? 'border-tn-success bg-tn-success-bg'
                            : 'border-tn-border bg-tn-bg'
                    }`}
                  >
                    <p className="text-[10px] font-semibold uppercase tracking-wide">
                      Nivel {lvl.id} · {lvl.title} {locked ? <Lock size={10} className="ml-1 inline" /> : null}
                    </p>
                    <div className="mt-1 space-y-1 text-sm text-tn-text-primary">
                      {locked ? (
                        <p className="text-tn-text-secondary">Se desbloquea automáticamente al lograr AC en este ejercicio.</p>
                      ) : lvl.messages?.length ? (
                        lvl.messages.filter((m) => m.role === 'assistant').map((m) => <p key={m.id}>{m.content}</p>)
                      ) : (
                        <p className="text-tn-text-secondary">Sin pedir todavía — ábrelo en la Arena.</p>
                      )}
                    </div>
                  </div>
                )
              })}
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
