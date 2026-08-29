import { writeFileSync } from 'node:fs'
import { buildFeedbackPdf } from '../src/lib/pdf'

const doc = buildFeedbackPdf({
  studentName: 'Ana Martínez',
  problemTitle: 'Ordenamiento Burbuja',
  alias: 'bubble-sort-median',
  verdict: 'WA',
  score: 0,
  attemptNumber: 2,
  totalAttempts: 3,
  excerpt:
    'El algoritmo de ordenamiento burbuja compara pares adyacentes e intercambia si están en el orden incorrecto. La mediana de un conjunto impar es el elemento central; si es par, el promedio de los dos centrales.',
  feedback: `## Diagnóstico

Tu programa **corre**, pero la mediana sale en \`0.00\`. Eso significa que no estás usando el arreglo ordenado.

### Qué revisar
- ¿Ordenaste con burbuja, sin \`sort()\`?
- Si *n* es **par**, la mediana es el promedio de las dos posiciones centrales.

> Recuerda: el juez compara el texto exacto, incluidos los dos decimales.

---

## Sobre tu pregunta

Cuando *n* es par, tomas \`datos[n/2 - 1]\` y \`datos[n/2]\` **después** de ordenar, y promedias.`,
  questions: ['No entiendo cómo calcular la mediana cuando n es par'],
  code: 'n, k = map(int, input().split())\ndatos = list(map(float, input().split()))\nprint("0.00")\n',
})

writeFileSync('/tmp/reporte-codazo.pdf', Buffer.from(doc.output('arraybuffer')))
console.log('PDF', doc.getNumberOfPages(), 'páginas → /tmp/reporte-codazo.pdf')
