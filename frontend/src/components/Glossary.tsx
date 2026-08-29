import { HelpCircle } from 'lucide-react'
import { cn } from '../lib/cn'
import { TERMS, verdictTerm, type Tone } from '../lib/glossary'
import { Hint } from './ui/tooltip'

const toneClass: Record<Tone, string> = {
  success: 'bg-tn-success-bg text-tn-success',
  danger: 'bg-tn-danger-bg text-tn-danger',
  warning: 'bg-tn-warning-bg text-tn-warning',
  neutral: 'bg-tn-border/40 text-tn-text-secondary',
  cyan: 'bg-tn-cyan/20 text-tn-cyan',
}

/**
 * Veredicto del juez con la sigla traducida. `size="full"` incluye el nombre en
 * inglés entre paréntesis; en cualquier caso el tooltip explica qué hacer.
 */
export function VerdictBadge({
  verdict,
  size = 'full',
  className,
}: {
  verdict?: string | null
  size?: 'compact' | 'full'
  className?: string
}) {
  const term = verdictTerm(verdict)
  if (!term) return null

  return (
    <Hint
      label={
        <span>
          <strong className="text-tn-text-primary">
            {term.code} · {term.en}
          </strong>
          <span className="text-tn-text-secondary"> ({term.es})</span>
          <br />
          {term.help}
        </span>
      }
    >
      <span
        className={cn(
          'inline-flex cursor-help items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold transition-transform hover:scale-105',
          toneClass[term.tone],
          className,
        )}
      >
        {term.code}{' '}
        <span className={size === 'full' ? 'font-medium opacity-80' : 'font-medium opacity-70'}>({term.en})</span>
      </span>
    </Hint>
  )
}

/** Palabra técnica en inglés con su traducción entre paréntesis y explicación. */
export function Term({ name, className }: { name: keyof typeof TERMS; className?: string }) {
  const t = TERMS[name]
  return (
    <Hint label={t.help}>
      <span className={cn('cursor-help underline decoration-dotted decoration-tn-text-secondary/70', className)}>
        {t.en} <span className="text-tn-text-secondary">({t.es})</span>
      </span>
    </Hint>
  )
}

/** Icono de ayuda con explicación al pasar el cursor. */
export function HelpDot({ label, className }: { label: string; className?: string }) {
  return (
    <Hint label={label}>
      <button
        type="button"
        aria-label="Ayuda"
        className={cn(
          'inline-flex cursor-help items-center text-tn-text-secondary transition-colors hover:text-tn-cyan',
          className,
        )}
      >
        <HelpCircle size={13} />
      </button>
    </Hint>
  )
}
