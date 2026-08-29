import { BookOpen, FileText, Keyboard, Lightbulb, MessageCircleQuestion, Send, Sparkles } from 'lucide-react'
import type { ReactNode } from 'react'
import { VERDICTS } from '../lib/glossary'
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from './ui/dialog'

const STEPS: { icon: typeof Send; title: string; body: ReactNode }[] = [
  {
    icon: BookOpen,
    title: '1. Lee el enunciado',
    body: (
      <>
        Fíjate en dos cosas: qué datos <strong>lee</strong> tu programa (entrada / <em>input</em>) y qué debe{' '}
        <strong>imprimir</strong> (salida / <em>output</em>). El formato importa: espacios y decimales cuentan.
      </>
    ),
  },
  {
    icon: Keyboard,
    title: '2. Escribe tu solución',
    body: (
      <>
        Elige el lenguaje arriba a la derecha. En Python 3 lee con{' '}
        <code className="rounded bg-tn-terminal px-1 text-tn-cyan">input()</code> e imprime con{' '}
        <code className="rounded bg-tn-terminal px-1 text-tn-cyan">print()</code>. Si el ejercicio es de{' '}
        <strong>salida literal</strong>, no escribas código: solo el resultado.
      </>
    ),
  },
  {
    icon: FileText,
    title: '3. Compara con los casos de ejemplo',
    body: (
      <>
        Abajo, en la terminal, está la pestaña <strong>Casos de ejemplo</strong> con la entrada (input) y la salida
        esperada (expected output). Puedes copiarlos. El juez también usa casos ocultos.
      </>
    ),
  },
  {
    icon: Send,
    title: '4. Presiona Enviar',
    body: (
      <>
        Tu intento va al juez <strong>OmegaUp</strong>. Tarda unos segundos. El resultado aparece en la pestaña{' '}
        <strong>Resultado del juez</strong> de la terminal. Puedes reenviar las veces que necesites.
      </>
    ),
  },
  {
    icon: Sparkles,
    title: '5. Entiende el veredicto',
    body: (
      <>
        El juez responde con siglas en inglés. En Codazo siempre verás la traducción:{' '}
        <strong>WA (Wrong Answer)</strong>, <strong>AC (Accepted)</strong>, <strong>TLE (Time Limit Exceeded)</strong>.
        Pasa el cursor sobre el badge para leer qué revisar.
      </>
    ),
  },
  {
    icon: MessageCircleQuestion,
    title: '6. Pregúntale al tutor',
    body: (
      <>
        Después de enviar, el tutor te escribe solo. También puedes hacerle preguntas. Te guía con el material del
        curso: no te da el código. La explicación completa se abre cuando logras <strong>AC (Accepted)</strong>.
      </>
    ),
  },
]

export const HOWTO_SEEN = 'codazo:seen-howto'

export function HowToDialog({
  trigger,
  defaultOpen,
}: {
  trigger: ReactNode
  defaultOpen?: boolean
}) {
  return (
    <Dialog
      defaultOpen={defaultOpen}
      onOpenChange={(open) => {
        if (!open) localStorage.setItem(HOWTO_SEEN, '1')
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-w-2xl">
        <div className="mb-4 flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-xl bg-tn-primary/20 text-tn-primary">
            <Lightbulb size={18} />
          </span>
          <div>
            <DialogTitle className="text-base font-bold text-tn-text-primary">¿Cómo resuelvo un ejercicio?</DialogTitle>
            <DialogDescription className="text-xs text-tn-text-secondary">
              Seis pasos. Puedes volver a abrir esta guía cuando quieras.
            </DialogDescription>
          </div>
        </div>

        <ol className="space-y-3">
          {STEPS.map((s, i) => (
            <li
              key={s.title}
              className="animate-rise flex gap-3 rounded-xl border border-tn-border/60 bg-tn-surface/60 p-3"
              style={{ animationDelay: `${i * 45}ms` }}
            >
              <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-tn-bg text-tn-cyan">
                <s.icon size={14} />
              </span>
              <div>
                <p className="text-[13px] font-bold text-tn-text-primary">{s.title}</p>
                <p className="mt-0.5 text-[12.5px] leading-relaxed text-tn-text-secondary">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="mt-5">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-tn-text-secondary">
            Qué significan las siglas del juez
          </p>
          <div className="overflow-hidden rounded-xl border border-tn-border/60">
            <table className="w-full border-collapse text-[12px]">
              <tbody>
                {['AC', 'WA', 'TLE', 'RTE', 'CE', 'PE'].map((code) => {
                  const t = VERDICTS[code]
                  return (
                    <tr key={code} className="border-b border-tn-border/40 last:border-0">
                      <td className="w-14 px-2.5 py-2 align-top font-bold text-tn-primary">{t.code}</td>
                      <td className="px-2.5 py-2 align-top">
                        <span className="font-semibold text-tn-text-primary">{t.en}</span>
                        <span className="text-tn-text-secondary"> — {t.es}.</span>{' '}
                        <span className="text-tn-text-secondary">{t.help}</span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
