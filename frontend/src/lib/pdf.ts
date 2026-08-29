import { jsPDF } from 'jspdf'
import { verdictTerm } from './glossary'

const PAGE_W = 595.28
const PAGE_H = 841.89
const MARGIN = 48
const CONTENT_W = PAGE_W - MARGIN * 2

const INK = '#1f2335'
const MUTED = '#565f89'
const ACCENT = '#6c4fb0'
const OK = '#3f7d20'
const BAD = '#c1344e'

/** Las fuentes base de jsPDF usan WinAnsi: normalizamos lo que no cubre. */
function ascii(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2014|\u2013/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u00a0/g, ' ')
    .replace(/[\u2022\u25aa]/g, '-')
    .replace(/\u2192/g, '->')
    .replace(/\u2264/g, '<=')
    .replace(/\u2265/g, '>=')
    // Emojis y pictogramas: las fuentes base no los tienen y salen como basura.
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{1F1E6}-\u{1F1FF}]/gu, '')
    .replace(/\u{FE0F}|\u{FE0E}/gu, '')
    .replace(/[ \t]{2,}/g, ' ')
}

type Block =
  | { type: 'h'; level: 1 | 2 | 3; text: string }
  | { type: 'p'; text: string }
  | { type: 'li'; text: string; ordered?: string }
  | { type: 'code'; text: string }
  | { type: 'quote'; text: string }
  | { type: 'table'; rows: string[][] }
  | { type: 'hr' }

function isTableRow(line: string): boolean {
  return /^\s*\|.*\|\s*$/.test(line)
}

function isTableSeparator(line: string): boolean {
  return /^\s*\|[\s:|-]+\|\s*$/.test(line)
}

function parseTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((c) => inline(c.trim()))
}

/** Markdown del tutor -> bloques simples que sí podemos dibujar en el PDF. */
export function markdownToBlocks(md: string): Block[] {
  const blocks: Block[] = []
  const lines = md.split(/\r?\n/)
  let paragraph: string[] = []
  let code: string[] | null = null

  const flushParagraph = () => {
    if (paragraph.length) {
      blocks.push({ type: 'p', text: inline(paragraph.join(' ')) })
      paragraph = []
    }
  }

  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx].replace(/\t/g, '  ')

    // Tabla: se consumen todas las filas seguidas de golpe.
    if (!code && isTableRow(line) && !isTableSeparator(line)) {
      flushParagraph()
      const rows: string[][] = []
      let j = idx
      while (j < lines.length && isTableRow(lines[j])) {
        if (!isTableSeparator(lines[j])) rows.push(parseTableRow(lines[j]))
        j++
      }
      idx = j - 1
      if (rows.length) blocks.push({ type: 'table', rows })
      continue
    }

    if (/^\s*```/.test(line)) {
      if (code) {
        blocks.push({ type: 'code', text: code.join('\n') })
        code = null
      } else {
        flushParagraph()
        code = []
      }
      continue
    }
    if (code) {
      code.push(line)
      continue
    }
    if (!line.trim()) {
      flushParagraph()
      continue
    }
    if (/^\s*(---|___|\*\*\*)\s*$/.test(line)) {
      flushParagraph()
      blocks.push({ type: 'hr' })
      continue
    }
    const heading = line.match(/^(#{1,6})\s+(.*)$/)
    if (heading) {
      flushParagraph()
      const level = Math.min(heading[1].length, 3) as 1 | 2 | 3
      blocks.push({ type: 'h', level, text: inline(heading[2]) })
      continue
    }
    const quote = line.match(/^\s*>\s?(.*)$/)
    if (quote) {
      flushParagraph()
      blocks.push({ type: 'quote', text: inline(quote[1]) })
      continue
    }
    const bullet = line.match(/^\s*[-*+]\s+(.*)$/)
    if (bullet) {
      flushParagraph()
      blocks.push({ type: 'li', text: inline(bullet[1]) })
      continue
    }
    const numbered = line.match(/^\s*(\d+)[.)]\s+(.*)$/)
    if (numbered) {
      flushParagraph()
      blocks.push({ type: 'li', text: inline(numbered[2]), ordered: numbered[1] + '.' })
      continue
    }
    paragraph.push(line.trim())
  }
  flushParagraph()
  if (code?.length) blocks.push({ type: 'code', text: code.join('\n') })
  return blocks
}

function inline(text: string): string {
  return ascii(
    text
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/(^|\s)\*([^*]+)\*/g, '$1$2')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/\$\$?([^$]+)\$\$?/g, '$1')
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1'),
  )
}

class Writer {
  doc: jsPDF
  y = MARGIN

  constructor() {
    this.doc = new jsPDF({ unit: 'pt', format: 'a4' })
  }

  private ensure(space: number) {
    if (this.y + space > PAGE_H - MARGIN - 20) {
      this.doc.addPage()
      this.y = MARGIN
    }
  }

  gap(h = 10) {
    this.y += h
  }

  text(
    content: string,
    opts: { size?: number; color?: string; bold?: boolean; mono?: boolean; indent?: number; lineGap?: number } = {},
  ) {
    const { size = 10.5, color = INK, bold = false, mono = false, indent = 0, lineGap = 4 } = opts
    this.doc.setFont(mono ? 'courier' : 'helvetica', bold ? 'bold' : 'normal')
    this.doc.setFontSize(size)
    this.doc.setTextColor(color)
    const lines = this.doc.splitTextToSize(ascii(content), CONTENT_W - indent) as string[]
    const lineH = size * 1.35
    for (const line of lines) {
      this.ensure(lineH)
      this.doc.text(line, MARGIN + indent, this.y + size)
      this.y += lineH
    }
    this.y += lineGap
  }

  heading(content: string, level: 1 | 2 | 3 = 2) {
    const size = level === 1 ? 15 : level === 2 ? 12.5 : 11
    this.gap(level === 1 ? 6 : 4)
    this.text(content, { size, bold: true, color: level === 3 ? MUTED : ACCENT, lineGap: 2 })
  }

  /** Encabezado de sección con línea, para separar bloques del reporte. */
  section(label: string) {
    this.gap(10)
    this.ensure(30)
    this.doc.setDrawColor(220, 222, 235)
    this.doc.setLineWidth(0.8)
    this.doc.line(MARGIN, this.y, PAGE_W - MARGIN, this.y)
    this.y += 12
    this.text(label.toUpperCase(), { size: 8.5, bold: true, color: MUTED, lineGap: 3 })
  }

  bullet(content: string, marker = '-') {
    this.doc.setFont('helvetica', 'normal')
    this.doc.setFontSize(10.5)
    this.doc.setTextColor(ACCENT)
    const lines = this.doc.splitTextToSize(ascii(content), CONTENT_W - 16) as string[]
    const lineH = 10.5 * 1.35
    this.ensure(lineH)
    this.doc.text(marker, MARGIN + 2, this.y + 10.5)
    this.doc.setTextColor(INK)
    lines.forEach((line, i) => {
      if (i > 0) this.ensure(lineH)
      this.doc.text(line, MARGIN + 16, this.y + 10.5)
      this.y += lineH
    })
    this.y += 3
  }

  /** Caja con fondo para código, contexto del libro y datos crudos. */
  box(content: string, opts: { mono?: boolean; fill?: [number, number, number]; color?: string; size?: number } = {}) {
    const { mono = true, fill = [244, 245, 250], color = INK, size = 9 } = opts
    this.doc.setFont(mono ? 'courier' : 'helvetica', 'normal')
    this.doc.setFontSize(size)
    const lines = this.doc.splitTextToSize(ascii(content), CONTENT_W - 20) as string[]
    const lineH = size * 1.4

    let i = 0
    while (i < lines.length) {
      const available = PAGE_H - MARGIN - 20 - this.y - 14
      const fit = Math.max(1, Math.floor(available / lineH))
      if (fit < 1 || available < lineH) {
        this.doc.addPage()
        this.y = MARGIN
        continue
      }
      const chunk = lines.slice(i, i + fit)
      const boxH = chunk.length * lineH + 14
      this.doc.setFillColor(fill[0], fill[1], fill[2])
      this.doc.roundedRect(MARGIN, this.y, CONTENT_W, boxH, 5, 5, 'F')
      this.doc.setTextColor(color)
      this.doc.setFont(mono ? 'courier' : 'helvetica', 'normal')
      this.doc.setFontSize(size)
      chunk.forEach((line, k) => {
        this.doc.text(line, MARGIN + 10, this.y + 12 + k * lineH)
      })
      this.y += boxH + 8
      i += fit
      if (i < lines.length) {
        this.doc.addPage()
        this.y = MARGIN
      }
    }
  }

  quote(content: string) {
    const size = 10
    this.doc.setFont('helvetica', 'italic')
    this.doc.setFontSize(size)
    const lines = this.doc.splitTextToSize(ascii(content), CONTENT_W - 22) as string[]
    const lineH = size * 1.4
    const boxH = lines.length * lineH + 8
    this.ensure(boxH)
    this.doc.setFillColor(238, 233, 250)
    this.doc.roundedRect(MARGIN, this.y, CONTENT_W, boxH, 3, 3, 'F')
    this.doc.setFillColor(140, 110, 210)
    this.doc.rect(MARGIN, this.y, 3, boxH, 'F')
    this.doc.setTextColor(INK)
    lines.forEach((line, i) => {
      this.doc.text(line, MARGIN + 14, this.y + 12 + i * lineH)
    })
    this.y += boxH + 8
    this.doc.setFont('helvetica', 'normal')
  }

  /** El tutor usa tablas markdown para comparar casos; se dibujan como grid. */
  table(rows: string[][]) {
    if (!rows.length) return
    const size = 8.5
    const padX = 5
    const cols = Math.max(...rows.map((r) => r.length))
    const norm = rows.map((r) => {
      const copy = [...r]
      while (copy.length < cols) copy.push('')
      return copy
    })

    const weights = Array.from({ length: cols }, (_, c) =>
      Math.max(6, ...norm.map((r) => Math.min(r[c].length, 40))),
    )
    const totalWeight = weights.reduce((a, b) => a + b, 0)
    const widths = weights.map((w) => (w / totalWeight) * CONTENT_W)

    this.doc.setFontSize(size)
    const lineH = size * 1.32

    const drawRow = (cells: string[], header: boolean) => {
      this.doc.setFont('helvetica', header ? 'bold' : 'normal')
      const wrapped = cells.map((cell, c) =>
        this.doc.splitTextToSize(ascii(cell) || ' ', widths[c] - padX * 2) as string[],
      )
      const rowH = Math.max(...wrapped.map((w) => w.length)) * lineH + 6

      if (this.y + rowH > PAGE_H - MARGIN - 20) {
        this.doc.addPage()
        this.y = MARGIN
      }
      if (header) {
        this.doc.setFillColor(238, 240, 250)
        this.doc.roundedRect(MARGIN, this.y, CONTENT_W, rowH, 2, 2, 'F')
      }
      this.doc.setDrawColor(224, 226, 238)
      this.doc.setLineWidth(0.5)
      this.doc.line(MARGIN, this.y + rowH, MARGIN + CONTENT_W, this.y + rowH)

      let x = MARGIN
      wrapped.forEach((cellLines, c) => {
        this.doc.setTextColor(header ? ACCENT : INK)
        cellLines.forEach((line, i) => {
          this.doc.text(line, x + padX, this.y + 9 + i * lineH)
        })
        x += widths[c]
      })
      this.y += rowH
    }

    this.gap(4)
    norm.forEach((row, i) => drawRow(row, i === 0))
    this.doc.setFont('helvetica', 'normal')
    this.y += 8
  }

  markdown(md: string) {
    for (const block of markdownToBlocks(md)) {
      switch (block.type) {
        case 'h':
          this.heading(block.text, block.level)
          break
        case 'quote':
          this.quote(block.text)
          break
        case 'table':
          this.table(block.rows)
          break
        case 'li':
          this.bullet(block.text, block.ordered ?? '-')
          break
        case 'code':
          this.box(block.text)
          break
        case 'hr':
          this.gap(4)
          this.ensure(10)
          this.doc.setDrawColor(226, 228, 240)
          this.doc.line(MARGIN, this.y, PAGE_W - MARGIN, this.y)
          this.y += 10
          break
        default:
          this.text(block.text)
      }
    }
  }

  finish(subtitle: string) {
    const pages = this.doc.getNumberOfPages()
    for (let p = 1; p <= pages; p++) {
      this.doc.setPage(p)
      this.doc.setFont('helvetica', 'normal')
      this.doc.setFontSize(8)
      this.doc.setTextColor(MUTED)
      this.doc.text(ascii(subtitle), MARGIN, PAGE_H - 24)
      this.doc.text(`Pagina ${p} de ${pages}`, PAGE_W - MARGIN, PAGE_H - 24, { align: 'right' })
    }
    return this.doc
  }
}

export interface FeedbackReport {
  studentName: string
  problemTitle: string
  alias: string
  verdict?: string | null
  score?: number | null
  date?: string
  attemptNumber?: number
  totalAttempts?: number
  excerpt?: string
  feedback: string
  code?: string | null
  questions?: string[]
}

export function buildFeedbackPdf(r: FeedbackReport): jsPDF {
  const w = new Writer()
  const term = verdictTerm(r.verdict)
  const when = r.date ? new Date(r.date) : new Date()

  // Portada compacta
  w.doc.setFillColor(26, 27, 38)
  w.doc.rect(0, 0, PAGE_W, 92, 'F')
  w.doc.setFont('helvetica', 'bold')
  w.doc.setFontSize(20)
  w.doc.setTextColor('#c0caf5')
  w.doc.text('Codazo', MARGIN, 42)
  w.doc.setFont('helvetica', 'normal')
  w.doc.setFontSize(10)
  w.doc.setTextColor('#7dcfff')
  w.doc.text('Reporte de retroalimentacion', MARGIN, 60)
  w.doc.setFontSize(9)
  w.doc.setTextColor('#9aa5ce')
  w.doc.text(
    ascii(`${r.studentName}  |  ${when.toLocaleDateString('es-MX', { day: '2-digit', month: 'long', year: 'numeric' })}`),
    MARGIN,
    76,
  )
  w.y = 116

  w.text(ascii(r.problemTitle), { size: 16, bold: true, color: INK, lineGap: 2 })
  w.text(`Ejercicio: ${r.alias}`, { size: 9, color: MUTED, lineGap: 6 })

  if (term) {
    const tone = term.code === 'AC' ? OK : BAD
    w.text(`${term.code} (${term.en}) - ${term.es}`, { size: 11.5, bold: true, color: tone, lineGap: 2 })
    w.text(term.help, { size: 9.5, color: MUTED, lineGap: 4 })
    const meta: string[] = []
    if (r.score !== null && r.score !== undefined) meta.push(`Puntaje (score): ${r.score} de 1`)
    if (r.attemptNumber) meta.push(`Intento ${r.attemptNumber}${r.totalAttempts ? ` de ${r.totalAttempts}` : ''}`)
    meta.push(when.toLocaleString('es-MX'))
    w.text(meta.join('   |   '), { size: 9, color: MUTED })
  }

  if (r.excerpt?.trim()) {
    w.section('Material del curso usado por el tutor')
    w.box(r.excerpt.trim(), { mono: false, fill: [252, 246, 229], size: 9.5 })
  }

  w.section('Retroalimentacion del tutor')
  w.markdown(r.feedback?.trim() || 'Sin retroalimentacion registrada para este envio.')

  if (r.questions?.length) {
    w.section('Preguntas que hizo el alumno')
    for (const q of r.questions) w.bullet(q)
  }

  if (r.code?.trim()) {
    w.section('Codigo enviado')
    w.box(r.code.trim(), { mono: true, fill: [240, 241, 248], size: 8.5 })
  }

  return w.finish(`Codazo - ${r.studentName} - ${r.alias}`)
}

export function downloadFeedbackPdf(r: FeedbackReport) {
  const safe = (s: string) => s.replace(/[^a-zA-Z0-9-_]+/g, '-').replace(/^-|-$/g, '')
  buildFeedbackPdf(r).save(`codazo-${safe(r.alias)}-${safe(r.studentName)}.pdf`)
}
