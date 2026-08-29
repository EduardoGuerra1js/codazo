/**
 * Prueba el camino que el alumno vive: envío → veredicto → tutor → pregunta libre.
 * Sale con código != 0 si el tutor no responde o el juez no acepta el envío.
 */
const API = process.env.API_BASE ?? 'http://127.0.0.1:3211'
const USER_ID = process.env.DEMO_USER_ID ?? 'f2ce8775-1523-48ab-92ca-e0fdfafc85d7'

async function post<T>(path: string, body: unknown, timeoutMs = 90_000): Promise<T> {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), timeoutMs)
  const res = await fetch(`${API}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: ctrl.signal,
  })
  clearTimeout(t)
  const data = await res.json()
  if (!res.ok) throw new Error(`${path} ${res.status}: ${data.error ?? JSON.stringify(data)}`)
  return data as T
}

async function main() {
  const problems = await (await fetch(`${API}/problems`)).json()
  if (!Array.isArray(problems) || problems.length !== 4) {
    throw new Error(`Se esperaban 4 ejercicios, llegaron ${Array.isArray(problems) ? problems.length : problems}`)
  }
  console.log(
    'ejercicios:',
    problems.map((p: { alias: string; title: string }) => p.alias).join(', '),
  )

  const source = `n, k = map(int, input().split())
datos = list(map(float, input().split()))
print("0.00")
print(" ".join(f"{v:.2f}" for v in datos[:k]))
`
  const submit = await post<{
    verdict: string
    score: number
    hint_session_id: string
  }>('/submit', {
    alias: 'bubble-sort-median',
    language: 'py3',
    source,
    user_id: USER_ID,
  })
  console.log('envío:', submit.verdict, 'score', submit.score, 'sesión', submit.hint_session_id)
  if (!submit.hint_session_id) throw new Error('el envío no abrió sesión de tutor')

  const hint1 = await post<{ answer: string; chunks?: unknown[]; unlocked_level: number }>(
    '/hints',
    { hint_session_id: submit.hint_session_id, user_id: USER_ID, level: 1 },
  )
  console.log('tutor L1:', hint1.answer.slice(0, 160).replace(/\s+/g, ' '), '…')
  console.log('chunks:', Array.isArray(hint1.chunks) ? hint1.chunks.length : 0, 'unlocked', hint1.unlocked_level)
  if (!hint1.answer.trim() || hint1.answer.length < 40) throw new Error('el tutor no devolvió retroalimentación útil')

  const q = await post<{ answer: string }>(
    '/hints',
    {
      hint_session_id: submit.hint_session_id,
      user_id: USER_ID,
      level: 1,
      question: 'No entiendo cómo calcular la mediana cuando n es par. ¿Me lo explicas con el ejemplo del enunciado?',
    },
  )
  console.log('pregunta libre:', q.answer.slice(0, 160).replace(/\s+/g, ' '), '…')
  if (!q.answer.trim() || q.answer.length < 40) throw new Error('el tutor no respondió la pregunta libre')
  console.log('OK tutor')
}

main().catch((err) => {
  console.error('FALLO:', err.message)
  process.exit(1)
})
