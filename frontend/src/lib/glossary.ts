/**
 * Los veredictos de OmegaUp son siglas en inglés. Aquí se traducen y se explican
 * para que el alumno entienda qué pasó sin tener que buscarlo aparte.
 */
export type Tone = 'success' | 'danger' | 'warning' | 'neutral' | 'cyan'

export interface Term {
  /** Sigla o palabra en inglés tal como la muestra el juez. */
  code: string
  /** Qué significa la sigla, en inglés. */
  en: string
  /** Traducción corta al español. */
  es: string
  /** Explicación de qué hacer / qué pasó. */
  help: string
  tone: Tone
}

export const VERDICTS: Record<string, Term> = {
  AC: {
    code: 'AC',
    en: 'Accepted',
    es: 'Aceptado',
    help: 'Tu programa dio la salida correcta en todos los casos de prueba. ¡Ejercicio resuelto!',
    tone: 'success',
  },
  WA: {
    code: 'WA',
    en: 'Wrong Answer',
    es: 'Respuesta incorrecta',
    help: 'Tu programa corrió sin romperse, pero la salida no coincide con la esperada. Suele ser la lógica o el formato de impresión.',
    tone: 'danger',
  },
  PA: {
    code: 'PA',
    en: 'Partially Accepted',
    es: 'Parcialmente aceptado',
    help: 'Pasaste algunos casos de prueba pero no todos. Normalmente faltan los casos límite.',
    tone: 'warning',
  },
  TLE: {
    code: 'TLE',
    en: 'Time Limit Exceeded',
    es: 'Tiempo excedido',
    help: 'Tu programa tardó más de lo permitido. Tu solución funciona pero es demasiado lenta: necesitas un algoritmo más eficiente.',
    tone: 'warning',
  },
  MLE: {
    code: 'MLE',
    en: 'Memory Limit Exceeded',
    es: 'Memoria excedida',
    help: 'Tu programa usó más memoria de la permitida. Revisa si estás guardando más datos de los necesarios.',
    tone: 'warning',
  },
  OLE: {
    code: 'OLE',
    en: 'Output Limit Exceeded',
    es: 'Salida demasiado grande',
    help: 'Tu programa imprimió mucho más de lo esperado. Revisa si tienes un ciclo infinito imprimiendo.',
    tone: 'warning',
  },
  RTE: {
    code: 'RTE',
    en: 'Runtime Error',
    es: 'Error en ejecución',
    help: 'Tu programa se rompió mientras corría: índice fuera de rango, división entre cero o un tipo de dato inesperado.',
    tone: 'danger',
  },
  RE: {
    code: 'RE',
    en: 'Runtime Error',
    es: 'Error en ejecución',
    help: 'Tu programa se rompió mientras corría: índice fuera de rango, división entre cero o un tipo de dato inesperado.',
    tone: 'danger',
  },
  CE: {
    code: 'CE',
    en: 'Compilation Error',
    es: 'Error de compilación',
    help: 'El código no se pudo compilar/interpretar. Casi siempre es un error de sintaxis: revisa dos puntos, paréntesis e indentación.',
    tone: 'danger',
  },
  PE: {
    code: 'PE',
    en: 'Presentation Error',
    es: 'Error de formato',
    help: 'El resultado es correcto pero el formato no: espacios, saltos de línea o decimales de más o de menos.',
    tone: 'warning',
  },
  RFE: {
    code: 'RFE',
    en: 'Restricted Function Error',
    es: 'Función restringida',
    help: 'Tu programa usó algo que el juez no permite (leer archivos, abrir red, etc.).',
    tone: 'danger',
  },
  VE: {
    code: 'VE',
    en: 'Validator Error',
    es: 'Error del validador',
    help: 'El validador del problema falló al revisar tu salida. Vuelve a enviar; si sigue, avisa a tu profesor.',
    tone: 'danger',
  },
  JE: {
    code: 'JE',
    en: 'Judge Error',
    es: 'Error del juez',
    help: 'Falló el juez, no tu código. Vuelve a enviar en un momento.',
    tone: 'neutral',
  },
}

export function verdictTerm(verdict?: string | null): Term | null {
  if (!verdict) return null
  const key = verdict.trim().toUpperCase()
  return (
    VERDICTS[key] ?? {
      code: key,
      en: key,
      es: 'Veredicto del juez',
      help: 'El juez devolvió este resultado. Pregúntale al tutor qué significa para tu código.',
      tone: 'neutral',
    }
  )
}

/** Términos técnicos en inglés que aparecen en la interfaz. */
export const TERMS: Record<string, { en: string; es: string; help: string }> = {
  input: {
    en: 'input',
    es: 'entrada',
    help: 'Los datos que tu programa lee. En estos ejercicios llegan por la entrada estándar (input() en Python).',
  },
  output: {
    en: 'output',
    es: 'salida',
    help: 'Lo que tu programa imprime. Debe coincidir exactamente con la salida esperada, incluidos espacios y decimales.',
  },
  score: {
    en: 'score',
    es: 'puntaje',
    help: 'Fracción de casos de prueba que pasaste: 1 es todo correcto, 0 es ninguno.',
  },
  judge: {
    en: 'judge',
    es: 'juez',
    help: 'El sistema que corre tu código contra casos de prueba ocultos y decide el veredicto. Aquí es OmegaUp.',
  },
  testcase: {
    en: 'test case',
    es: 'caso de prueba',
    help: 'Una pareja de entrada y salida esperada con la que el juez comprueba tu programa.',
  },
}
