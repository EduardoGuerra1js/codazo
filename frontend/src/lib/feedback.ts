import type { HintLevelMessage, HintSession, RagChunk } from './api'

export interface SessionFeedback {
  generalText: string
  excerptChunks: RagChunk[]
  askedQuestions: HintLevelMessage[]
}

const LEVEL_ORDER = [1, 2, 3]

/** Junta las respuestas del coach (niveles 1-3) en un solo texto de retroalimentación general. */
export function mergeSessionFeedback(session: HintSession): SessionFeedback {
  const byLevel = new Map<number, HintLevelMessage[]>()
  for (const lvl of session.levels) {
    byLevel.set(lvl.id, lvl.messages ?? [])
  }

  const parts: string[] = []
  const excerptChunks: RagChunk[] = []
  const seenChunkIds = new Set<string>()
  const askedQuestions: HintLevelMessage[] = []

  for (const levelId of LEVEL_ORDER) {
    const msgs = byLevel.get(levelId) ?? []
    for (const m of msgs) {
      if (m.role === 'assistant' && m.content.trim()) {
        parts.push(cleanTutorText(m.content))
      }
      if (m.role === 'user' && m.content.trim() && !['Diagnóstico', 'Guía', 'Solución'].includes(m.content.trim())) {
        askedQuestions.push(m)
      }
      for (const chunk of m.meta?.chunks ?? []) {
        const key = chunk.id ?? chunk.content ?? JSON.stringify(chunk)
        if (!seenChunkIds.has(key)) {
          seenChunkIds.add(key)
          excerptChunks.push(chunk)
        }
      }
    }
  }

  return {
    generalText: parts.join('\n\n---\n\n') || 'Todavía no se pidió retroalimentación para este envío.',
    excerptChunks,
    askedQuestions,
  }
}

/** Nombres que el backend guarda cuando el alumno pide una pista (no los escribió él). */
export const LEVEL_TITLES = ['Diagnóstico', 'Guía', 'Solución']

/**
 * RAGFlow cita los fragmentos con marcadores tipo [ID:3] dentro del texto.
 * Al alumno no le dicen nada, y el fragmento ya se muestra aparte.
 */
export function cleanTutorText(text: string): string {
  return text
    .replace(/\s*\[ID:\s*\d+\]/g, '')
    .replace(/[ \t]+([.,;:])/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** Los mensajes viven dentro de cada nivel; el chat los necesita en un solo hilo ordenado. */
export function flattenMessages(session: HintSession): HintLevelMessage[] {
  const all = session.levels.flatMap((l) => l.messages ?? [])
  return all.sort((a, b) => {
    const byDate = new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    return byDate !== 0 ? byDate : a.level - b.level
  })
}

/** Último trozo del libro citado en la sesión, para mostrarlo como contexto. */
export function latestChunks(session: HintSession): RagChunk[] {
  const messages = flattenMessages(session)
  for (let i = messages.length - 1; i >= 0; i--) {
    const chunks = messages[i].meta?.chunks
    if (chunks?.length) return chunks
  }
  return []
}

/**
 * Los fragmentos vienen del PDF del libro convertido a texto: traen etiquetas
 * HTML y entidades sueltas que no aportan nada al alumno.
 */
export function cleanChunkText(text: string): string {
  return text
    .replace(/<\/?[a-z][^>]*>/gi, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&nbsp;/g, ' ')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l, i, arr) => l !== '' || arr[i - 1] !== '')
    .join('\n')
    .trim()
}

export function excerptText(chunks: RagChunk[], max = 3): string {
  return chunks
    .slice(0, max)
    .map((c) => (c.content ? cleanChunkText(c.content) : ''))
    .filter(Boolean)
    .join('\n\n')
}
