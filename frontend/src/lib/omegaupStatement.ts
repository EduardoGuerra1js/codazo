/**
 * Los enunciados de OmegaUp son markdown con bloques propios para los ejemplos:
 *
 *   ||input      ||output      ||description      ||end
 *
 * Un enunciado puede traer varios ejemplos seguidos. Aquí se separan del cuerpo
 * para poder mostrarlos en la terminal (entrada / salida esperada) y dejar el
 * resto del texto como markdown normal.
 */
export interface StatementCase {
  input: string
  output: string
  /** El bloque ||description explica por qué ese ejemplo da ese resultado. */
  explanation?: string
}

export interface ParsedStatement {
  /** Markdown del enunciado sin los bloques de ejemplo. */
  body: string
  cases: StatementCase[]
}

const MARKER = /^\s*\|\|(input|output|description|end)\s*$/i

/** OmegaUp deja líneas en blanco entre cada renglón; estorban al mostrar datos. */
function compactBlock(lines: string[]): string {
  return lines
    .map((l) => l.trimEnd())
    .filter((l) => l.trim() !== '')
    .join('\n')
}

function trimBlock(lines: string[]): string {
  return lines.join('\n').replace(/^\n+|\n+$/g, '').trim()
}

export function parseStatement(raw?: string): ParsedStatement {
  if (!raw) return { body: '', cases: [] }

  const lines = raw.split(/\r?\n/)
  const bodyLines: string[] = []
  const cases: StatementCase[] = []

  let mode: 'body' | 'input' | 'output' | 'description' = 'body'
  let buffer: string[] = []
  let current: StatementCase | null = null

  const flush = () => {
    if (mode === 'input') {
      current = { input: compactBlock(buffer), output: '' }
      cases.push(current)
    } else if (mode === 'output' && current) {
      current.output = compactBlock(buffer)
    } else if (mode === 'description' && current) {
      current.explanation = trimBlock(buffer)
    }
    buffer = []
  }

  for (const line of lines) {
    const marker = line.match(MARKER)
    if (marker) {
      if (mode !== 'body') flush()
      buffer = []
      const kind = marker[1].toLowerCase()
      mode = kind === 'end' ? 'body' : (kind as 'input' | 'output' | 'description')
      continue
    }
    if (mode === 'body') bodyLines.push(line)
    else buffer.push(line)
  }
  if (mode !== 'body') flush()

  return { body: bodyLines.join('\n').trim(), cases: cases.filter((c) => c.input || c.output) }
}

/**
 * react-markdown ignora el HTML crudo, y OmegaUp usa <br> para separar líneas.
 * También quita el encabezado inicial, porque el título ya se muestra aparte.
 */
export function cleanStatementMarkdown(text: string, title?: string): string {
  let out = text.replace(/<br\s*\/?>/gi, '\n').replace(/^#\s*(Problema|Descripción)\s*$/gim, '')

  const firstHeading = out.match(/^\s*#\s+(.+?)\s*$/m)
  if (firstHeading) {
    const heading = firstHeading[1].trim().toLowerCase()
    const sameAsTitle = title && heading === title.trim().toLowerCase()
    // El primer H1 del enunciado suele repetir el título del problema.
    if (sameAsTitle || out.trimStart().startsWith(firstHeading[0].trim())) {
      out = out.replace(firstHeading[0], '')
    }
  }
  return out.replace(/\n{3,}/g, '\n\n').trim()
}

/** Texto plano (sin markdown ni LaTeX) para vistas compactas y para el PDF. */
export function plainStatement(text: string): string {
  return text
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/^#+\s*/gm, '')
    .replace(/\$\$([^$]+)\$\$/g, '$1')
    .replace(/\$([^$]+)\$/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\[([^\]]+)\]\[\d+\]/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}
