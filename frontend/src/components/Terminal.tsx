import { Check, ClipboardCopy, Loader2, TerminalSquare, Trophy } from 'lucide-react'
import { useEffect, useState } from 'react'
import { cn } from '../lib/cn'
import { verdictTerm } from '../lib/glossary'
import type { StatementCase } from '../lib/omegaupStatement'
import { HelpDot, VerdictBadge } from './Glossary'
import { Markdown } from './Markdown'

type Tab = 'cases' | 'verdict'

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard?.writeText(text)
        setCopied(true)
        setTimeout(() => setCopied(false), 1400)
      }}
      className="inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold text-tn-text-secondary transition-colors hover:bg-tn-border/40 hover:text-tn-text-primary"
    >
      {copied ? <Check size={11} className="text-tn-success" /> : <ClipboardCopy size={11} />}
      {copied ? 'copiado' : 'copiar'}
    </button>
  )
}

function IoBlock({
  label,
  english,
  help,
  value,
  accent,
}: {
  label: string
  english: string
  help: string
  value: string
  accent: string
}) {
  return (
    <div className="min-w-0 flex-1">
      <div className="mb-1 flex items-center gap-1.5">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-tn-text-secondary">
          {label} <span className="normal-case opacity-70">({english})</span>
        </p>
        <HelpDot label={help} />
        {value ? <CopyButton text={value} /> : null}
      </div>
      <pre
        className={cn('overflow-x-auto rounded-md bg-tn-bg/60 p-2.5 text-[12px] leading-relaxed', accent)}
        style={{ fontFamily: 'var(--font-mono)' }}
      >
        {value || '—'}
      </pre>
    </div>
  )
}

export function Terminal({
  cases,
  submitting,
  error,
  verdict,
  score,
  attempt,
}: {
  cases: StatementCase[]
  submitting: boolean
  error: string | null
  verdict?: string | null
  score?: number | null
  attempt: number
}) {
  const [tab, setTab] = useState<Tab>('cases')
  const [elapsed, setElapsed] = useState(0)

  // Al enviar, saltar al veredicto: es lo que el alumno está esperando.
  useEffect(() => {
    if (submitting) {
      setTab('verdict')
      setElapsed(0)
      const t = setInterval(() => setElapsed((s) => s + 1), 1000)
      return () => clearInterval(t)
    }
  }, [submitting])

  useEffect(() => {
    if (verdict || error) setTab('verdict')
  }, [verdict, error])

  const term = verdictTerm(verdict)
  const isAc = verdict === 'AC'

  return (
    <div className="flex h-full min-h-0 flex-col bg-tn-terminal">
      <div className="flex shrink-0 items-center gap-1 border-b border-tn-border/60 px-3 pt-2">
        {(
          [
            ['cases', `Casos de ejemplo${cases.length ? ` (${cases.length})` : ''}`],
            ['verdict', 'Resultado del juez'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={cn(
              'cursor-pointer rounded-t-md px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide transition-colors',
              tab === id
                ? 'bg-tn-bg/70 text-tn-cyan'
                : 'text-tn-text-secondary hover:text-tn-text-primary',
            )}
          >
            {label}
          </button>
        ))}
        <div className="ml-auto flex items-center gap-1.5 pb-1.5 text-[10px] text-tn-text-secondary">
          <TerminalSquare size={12} />
          terminal
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
        {tab === 'cases' ? (
          cases.length === 0 ? (
            <p className="text-[12.5px] leading-relaxed text-tn-text-secondary">
              Este problema no trae casos de ejemplo (input / output) en el enunciado. Lee la sección de salida para
              saber qué imprimir: a veces es un solo número o una frase, no un programa.
            </p>
          ) : (
            <div className="space-y-4">
              <p className="text-[11px] text-tn-text-secondary">
                Prueba tu programa con estos datos antes de enviar. El juez además usa casos ocultos.
              </p>
              {cases.map((c, i) => (
                <div key={i} className="animate-rise rounded-lg border border-tn-border/50 p-3" style={{ animationDelay: `${i * 60}ms` }}>
                  <p className="mb-2 text-[11px] font-bold text-tn-primary">Ejemplo {i + 1}</p>
                  <div className="flex flex-col gap-3 sm:flex-row">
                    <IoBlock
                      label="Entrada"
                      english="input"
                      help="Los datos que tu programa debe leer, tal cual. En Python los lees con input()."
                      value={c.input}
                      accent="text-tn-text-primary"
                    />
                    <IoBlock
                      label="Salida esperada"
                      english="expected output"
                      help="Exactamente lo que tu programa debe imprimir para esa entrada: mismos espacios, saltos de línea y decimales."
                      value={c.output}
                      accent="text-tn-success"
                    />
                  </div>
                  {c.explanation ? (
                    <details className="mt-2 group">
                      <summary className="cursor-pointer text-[11px] font-semibold text-tn-cyan transition-colors hover:text-tn-primary">
                        ¿Por qué da ese resultado?
                      </summary>
                      <div className="mt-1.5 animate-fade-in border-l-2 border-tn-border pl-3">
                        <Markdown text={c.explanation} className="text-[12px]" />
                      </div>
                    </details>
                  ) : null}
                </div>
              ))}
            </div>
          )
        ) : (
          <div style={{ fontFamily: 'var(--font-mono)' }} className="space-y-1.5 text-[12.5px]">
            {submitting ? (
              <>
                <p className="text-tn-text-secondary">
                  <span className="text-tn-cyan">$</span> enviando tu código al juez (OmegaUp)…
                </p>
                <p className="flex items-center gap-2 text-tn-warning">
                  <Loader2 size={12} className="animate-spin" />
                  corriendo los casos de prueba · {elapsed}s
                  <span className="animate-blink">▋</span>
                </p>
                <p className="text-tn-text-secondary">puede tardar unos segundos, no cierres la pestaña</p>
              </>
            ) : error ? (
              <>
                <p className="text-tn-danger">
                  <span className="text-tn-cyan">$</span> {error}
                </p>
                <p className="text-tn-text-secondary">revisa tu conexión y vuelve a intentar</p>
              </>
            ) : term ? (
              <div className="animate-rise space-y-2.5">
                <p className="text-tn-text-secondary">
                  <span className="text-tn-cyan">$</span> intento #{attempt} · juez: OmegaUp
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <VerdictBadge verdict={verdict} size="full" />
                  {isAc ? <Trophy size={14} className="text-tn-warning" /> : null}
                </div>
                <p className={cn('font-bold', isAc ? 'text-tn-success' : 'text-tn-danger')}>
                  {term.es}
                </p>
                <p className="text-tn-text-secondary" style={{ fontFamily: 'var(--font-secondary)' }}>
                  {term.help}
                </p>
                <p className="text-tn-text-secondary">
                  puntaje (score): <span className="text-tn-text-primary">{score ?? 0}</span> de 1
                </p>
                <p className="text-[12px] text-tn-text-secondary" style={{ fontFamily: 'var(--font-secondary)' }}>
                  {isAc
                    ? 'Se desbloqueó la explicación completa del tutor. Puedes seguir preguntándole por qué funciona.'
                    : 'El juez no muestra los casos ocultos. Pregúntale al tutor: te guía con el libro del curso sin darte la respuesta.'}
                </p>
              </div>
            ) : (
              <>
                <p className="text-tn-text-secondary">
                  <span className="text-tn-cyan">$</span> esperando tu primer envío…
                </p>
                <p className="text-tn-text-secondary">
                  escribe tu solución y presiona <span className="text-tn-primary">Enviar</span> para que el juez la revise
                  <span className="animate-blink"> ▋</span>
                </p>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
