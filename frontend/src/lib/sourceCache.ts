// El backend no expone el código fuente enviado ni el veredicto por intento
// (/progress solo da el último veredicto por ejercicio). Guardamos ambos localmente al enviar.
const KEY = 'codazo:submission-cache'

export interface CachedSubmission {
  source: string
  verdict?: string
  score?: number
  created_at: string
}

function readAll(): Record<string, CachedSubmission> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}')
  } catch {
    return {}
  }
}

export function cacheSubmission(hintSessionId: string, data: Omit<CachedSubmission, 'created_at'>) {
  const all = readAll()
  all[hintSessionId] = { ...data, created_at: new Date().toISOString() }
  try {
    localStorage.setItem(KEY, JSON.stringify(all))
  } catch {
    /* storage lleno/deshabilitado: no es crítico */
  }
}

export function getCachedSubmission(hintSessionId: string): CachedSubmission | null {
  return readAll()[hintSessionId] ?? null
}
