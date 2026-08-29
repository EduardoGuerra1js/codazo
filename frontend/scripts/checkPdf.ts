import { readFileSync, writeFileSync } from 'node:fs'
import { cleanTutorText } from '../src/lib/feedback'
import { buildFeedbackPdf } from '../src/lib/pdf'

function answer(file: string): string {
  return cleanTutorText(JSON.parse(readFileSync(file, 'utf8')).answer ?? '')
}

const feedback = [answer('/tmp/h1.json'), answer('/tmp/hq.json'), answer('/tmp/h2.json')].join('\n\n---\n\n')
const chunks = JSON.parse(readFileSync('/tmp/h1.json', 'utf8')).chunks ?? []
const excerpt = chunks
  .slice(0, 3)
  .map((c: { content?: string }) => c.content?.trim())
  .filter(Boolean)
  .join('\n\n')

const doc = buildFeedbackPdf({
  studentName: 'Ana Martínez',
  problemTitle: 'Ordenamiento Burbuja',
  alias: 'bubble-sort-median',
  verdict: 'WA',
  score: 0,
  attemptNumber: 2,
  totalAttempts: 3,
  excerpt,
  feedback,
  questions: ['No entiendo como calcular la mediana cuando n es par, me puedes explicar con el ejemplo?'],
  code: 'n, k = map(int, input().split())\ndatos = list(map(float, input().split()))\nmediana = 0.0\nprint(f"{mediana:.2f}")\n',
})

writeFileSync('/tmp/reporte.pdf', Buffer.from(doc.output('arraybuffer')))
console.log('PDF escrito en /tmp/reporte.pdf, paginas:', doc.getNumberOfPages())
console.log('longitud feedback:', feedback.length, 'excerpt:', excerpt.length)
