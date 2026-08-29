import { ChevronRight, Code2 } from 'lucide-react'
import { Badge, Button, verdictTone } from './ui'

interface ExerciseRowProps {
  title: string
  meta: string
  verdict?: string | null
  actionLabel: string
  onAction: () => void
}

export function ExerciseRow({ title, meta, verdict, actionLabel, onAction }: ExerciseRowProps) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-tn-surface px-4.5 py-3.5">
      <div className="flex items-center gap-3">
        <Code2 size={20} className="text-tn-text-secondary" />
        <div>
          <p className="text-[15px] font-semibold text-tn-text-primary">{title}</p>
          <p className="text-xs text-tn-text-secondary">{meta}</p>
        </div>
      </div>
      <div className="flex items-center gap-2.5">
        {verdict ? <Badge tone={verdictTone(verdict)}>{verdict}</Badge> : null}
        <Button variant="outline" icon={ChevronRight} onClick={onAction}>
          {actionLabel}
        </Button>
      </div>
    </div>
  )
}

export function PdfCard({ title }: { title: string }) {
  return (
    <div className="w-[200px] space-y-3 rounded-xl bg-tn-surface p-4">
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" className="text-tn-cyan">
        <path
          d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"
          stroke="currentColor"
          strokeWidth="1.6"
        />
        <path d="M14 2v6h6" stroke="currentColor" strokeWidth="1.6" />
      </svg>
      <p className="text-sm font-semibold text-tn-text-primary">{title}</p>
      <p className="text-xs font-semibold text-tn-cyan">Leer</p>
    </div>
  )
}
