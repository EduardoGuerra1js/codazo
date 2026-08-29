import * as TooltipPrimitive from '@radix-ui/react-tooltip'
import type { ComponentProps, ReactNode } from 'react'
import { cn } from '../../lib/cn'

export const TooltipProvider = TooltipPrimitive.Provider

export function TooltipContent({
  className,
  sideOffset = 6,
  ...props
}: ComponentProps<typeof TooltipPrimitive.Content>) {
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Content
        sideOffset={sideOffset}
        className={cn(
          'z-50 max-w-xs rounded-lg border border-tn-border bg-tn-surface px-3 py-2 text-xs leading-relaxed text-tn-text-primary shadow-xl',
          'data-[state=delayed-open]:animate-pop data-[state=instant-open]:animate-pop',
          className,
        )}
        {...props}
      />
    </TooltipPrimitive.Portal>
  )
}

/** Tooltip de una sola pieza: el caso común en la app. */
export function Hint({
  label,
  children,
  side = 'top',
  asChild = true,
}: {
  label: ReactNode
  children: ReactNode
  side?: 'top' | 'right' | 'bottom' | 'left'
  asChild?: boolean
}) {
  return (
    <TooltipPrimitive.Root delayDuration={200}>
      <TooltipPrimitive.Trigger asChild={asChild}>{children}</TooltipPrimitive.Trigger>
      <TooltipContent side={side}>{label}</TooltipContent>
    </TooltipPrimitive.Root>
  )
}
