import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from 'react'
import {
  type LucideIcon,
  Loader2,
} from 'lucide-react'

type Variant = 'primary' | 'outline' | 'ghost'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  icon?: LucideIcon
  loading?: boolean
}

const variantClass: Record<Variant, string> = {
  primary:
    'bg-tn-primary text-tn-on-primary hover:bg-tn-primary-hover disabled:opacity-50 disabled:cursor-not-allowed',
  outline:
    'bg-transparent text-tn-text-primary border border-tn-border hover:border-tn-primary disabled:opacity-50',
  ghost: 'bg-transparent text-tn-text-secondary hover:text-tn-text-primary',
}

export function Button({ variant = 'primary', icon: Icon, loading, className = '', children, ...rest }: ButtonProps) {
  return (
    <button
      {...rest}
      disabled={rest.disabled || loading}
      className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-all duration-200 cursor-pointer hover:scale-[1.02] active:scale-[0.98] ${variantClass[variant]} ${className}`}
    >
      {loading ? <Loader2 size={15} className="animate-spin" /> : Icon ? <Icon size={15} /> : null}
      {children}
    </button>
  )
}

type BadgeTone = 'success' | 'danger' | 'warning' | 'neutral' | 'cyan'

const badgeClass: Record<BadgeTone, string> = {
  success: 'bg-tn-success-bg text-tn-success',
  danger: 'bg-tn-danger-bg text-tn-danger',
  warning: 'bg-tn-warning-bg text-tn-warning',
  neutral: 'bg-tn-border/40 text-tn-text-secondary',
  cyan: 'bg-tn-cyan/20 text-tn-cyan',
}

export function Badge({ tone = 'neutral', children }: { tone?: BadgeTone; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold ${badgeClass[tone]}`}>
      {children}
    </span>
  )
}

export function verdictTone(verdict?: string | null): BadgeTone {
  if (!verdict) return 'neutral'
  if (verdict === 'AC') return 'success'
  return 'danger'
}

export function Card({
  className = '',
  style,
  children,
}: {
  className?: string
  style?: CSSProperties
  children: ReactNode
}) {
  return <div className={`rounded-xl bg-tn-surface border border-tn-border/60 ${className}`} style={style}>{children}</div>
}

export function Kicker({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <p
      className={`text-[11px] font-semibold uppercase tracking-wider text-tn-text-secondary ${className}`}
      style={{ fontFamily: 'var(--font-primary)' }}
    >
      {children}
    </p>
  )
}

export function EmptyHint({ children }: { children: ReactNode }) {
  return <p className="text-sm text-tn-text-secondary">{children}</p>
}
