import { readFileSync } from 'node:fs'
import { chromium, type Browser, type ConsoleMessage } from 'playwright'

const BASE = process.env.APP_URL ?? 'http://localhost:5173'
const OUT = '/tmp/shots'
const STUDENT_ID = 'f2ce8775-1523-48ab-92ca-e0fdfafc85d7'
const TEACHER_ID = readFileSync('/tmp/teacher_id.txt', 'utf8').trim()

const problems: string[] = []

async function visit(browser: Browser, user: object | null, routes: [string, string][], wait = 3000) {
  const context = await browser.newContext({ viewport: { width: 1512, height: 900 } })
  if (user) {
    await context.addInitScript(
      ([k, v]) => window.localStorage.setItem(k as string, v as string),
      ['codazo:session', JSON.stringify(user)],
    )
  }
  const page = await context.newPage()
  page.on('console', (m: ConsoleMessage) => {
    if (m.type() === 'error') problems.push(`[console] ${m.text().slice(0, 200)}`)
  })
  page.on('pageerror', (e) => problems.push(`[pageerror] ${e.message.slice(0, 200)}`))

  for (const [name, path] of routes) {
    await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle' })
    await page.waitForTimeout(wait)
    await page.screenshot({ path: `${OUT}/${name}.png` })
    const landed = new URL(page.url()).pathname
    console.log(`  ${name}: ${landed}${landed !== path && !path.includes(':') ? '  <-- redirigido' : ''}`)
  }
  await context.close()
}

async function main() {
  const browser = await chromium.launch()

  console.log('sin sesión:')
  await visit(browser, null, [['s0-login', '/']], 1500)

  console.log('alumno:')
  await visit(browser, { id: STUDENT_ID, username: 'ana', display_name: 'Ana Martínez', role: 'student', created_at: '' }, [
    ['s1-dashboard', '/student'],
    ['s2-curso', '/student/curso'],
    ['s3-historial', '/student/historial/bubble-sort-median'],
  ])

  console.log('profesor:')
  const teacher = { id: TEACHER_ID, username: 'prof_demo_v', display_name: 'Prof. Silva', role: 'teacher', created_at: '' }
  await visit(browser, teacher, [
    ['t1-cursos', '/teacher/cursos'],
    ['t2-clase', '/teacher/curso'],
    ['t3-alumno', `/teacher/alumno/${STUDENT_ID}`],
  ])

  console.log('\n--- errores ---')
  console.log(problems.length ? [...new Set(problems)].join('\n') : '  ninguno')
  await browser.close()
}

main().catch((e) => {
  console.error('FALLO:', e.message)
  process.exit(1)
})
