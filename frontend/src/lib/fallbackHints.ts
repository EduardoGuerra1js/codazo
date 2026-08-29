// Respuestas locales de respaldo: se usan SOLO si el backend real (RAGFlow) falla,
// para que la demo no se vea rota. En cuanto RAGFlow responda, dejan de usarse.

interface FallbackText {
  diagnosis: string
  guide: string
  solution: string
  excerpt: string
}

const GENERIC: FallbackText = {
  diagnosis:
    'Tu salida no coincide con el caso esperado. Antes de tocar el código: ¿qué pasa con tu lógica en un caso límite (vacío, negativo, o el primer/último elemento)? Ese es probablemente el punto de quiebre — no es un tema de sintaxis.',
  guide:
    '¿Qué invariante debería cumplirse en cada paso de tu recorrido? Vuelve a leer la sección del libro sobre este tema y compara: ¿tu condición cubre TODOS los casos que menciona, o solo el caso general?',
  solution:
    'La idea clave (tal como la describe el libro): recorrer la entrada una sola vez, actualizando el estado según la condición correcta en cada paso, sin recomputar desde cero. Tu solución aceptada ya sigue ese patrón — por eso pasó todos los casos.',
  excerpt:
    '"...al recorrer la estructura, es fundamental actualizar el estado en cada paso según la condición del problema, prestando especial atención a los casos límite que suelen omitirse en una primera implementación..."',
}

export function fallbackFor(level: 1 | 2 | 3): { answer: string; excerpt: string } {
  if (level === 1) return { answer: GENERIC.diagnosis, excerpt: GENERIC.excerpt }
  if (level === 2) return { answer: GENERIC.guide, excerpt: GENERIC.excerpt }
  return { answer: GENERIC.solution, excerpt: GENERIC.excerpt }
}
