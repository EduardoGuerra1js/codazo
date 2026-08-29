import { BookOpen, ChevronRight, CircleDashed, Code2, PlayCircle, Trophy } from 'lucide-react'
import { cn } from '../lib/cn'
import { VerdictBadge } from './Glossary'
import { Button } from './ui'
import { Hint } from './ui/tooltip'

export type ExerciseStatus = 'pending' | 'in_progress' | 'solved'

const statusMeta: Record<ExerciseStatus, { icon: typeof Code2; color: string; label: string }> = {
  pending: { icon: CircleDashed, color: 'text-tn-text-secondary', label: 'Sin empezar' },
  in_progress: { icon: PlayCircle, color: 'text-tn-warning', label: 'En progreso' },
  solved: { icon: Trophy, color: 'text-tn-success', label: 'Resuelto' },
}

export function ExerciseCard({
  title,
  topic,
  status,
  attempts,
  verdict,
  actionLabel,
  onAction,
  onSecondary,
  delay = 0,
}: {
  title: string
  topic: string
  status: ExerciseStatus
  attempts: number
  verdict?: string | null
  actionLabel: string
  onAction: () => void
  onSecondary?: () => void
  delay?: number
}) {
  const meta = statusMeta[status]
  const Icon = meta.icon

  return (
    <div
      className="animate-rise group flex items-center justify-between gap-3 rounded-xl border border-tn-border/50 bg-tn-surface px-4 py-3.5 transition-all hover:border-tn-primary/50 hover:bg-tn-surface/80"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="flex min-w-0 items-center gap-3">
        <Hint label={meta.label}>
          <span className={cn('shrink-0 cursor-help', meta.color)}>
            <Icon size={20} />
          </span>
        </Hint>
        <div className="min-w-0">
          <p className="truncate text-[15px] font-semibold text-tn-text-primary">{title}</p>
          <p className="text-xs text-tn-text-secondary">
            {topic}
            {attempts > 0 ? ` · ${attempts} ${attempts === 1 ? 'envío' : 'envíos'}` : ' · sin envíos'}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {verdict ? <VerdictBadge verdict={verdict} /> : null}
        {onSecondary ? (
          <Hint label="Ver tus intentos y la retroalimentación">
            <Button variant="ghost" onClick={onSecondary} className="px-2">
              Intentos
            </Button>
          </Hint>
        ) : null}
        <Button variant="outline" icon={ChevronRight} onClick={onAction}>
          {actionLabel}
        </Button>
      </div>
    </div>
  )
}

/** El tutor cita el material del curso indexado; no hay archivos por tema todavía. */
export function MaterialCard({ title, note }: { title: string; note: string }) {
  return (
    <div className="animate-rise flex w-full max-w-md items-start gap-3 rounded-xl border border-tn-border/50 bg-tn-surface p-4">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-tn-cyan/15 text-tn-cyan">
        <BookOpen size={17} />
      </span>
      <div>
        <p className="text-sm font-semibold text-tn-text-primary">{title}</p>
        <p className="mt-0.5 text-xs leading-relaxed text-tn-text-secondary">{note}</p>
      </div>
    </div>
  )
}

/** Se sigue usando en la vista del profesor. */
export function PdfCard({ title }: { title: string }) {
  return (
    <div className="w-[200px] space-y-3 rounded-xl bg-tn-surface p-4">
      <BookOpen size={26} className="text-tn-cyan" />
      <p className="text-sm font-semibold text-tn-text-primary">{title}</p>
      <p className="text-xs font-semibold text-tn-cyan">Material del curso</p>
    </div>
  )
}
