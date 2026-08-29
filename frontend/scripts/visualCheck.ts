import { chromium, type ConsoleMessage } from 'playwright'

const BASE = process.env.APP_URL ?? 'http://localhost:5173'
const USER_ID = process.env.DEMO_USER_ID ?? 'f2ce8775-1523-48ab-92ca-e0fdfafc85d7'
const OUT = '/tmp/shots'

const session = {
  id: USER_ID,
  username: 'ana',
  display_name: 'Ana Martínez',
  role: 'student',
  created_at: new Date().toISOString(),
}

async function main() {
  const browser = await chromium.launch()
  const context = await browser.newContext({ viewport: { width: 1512, height: 900 }, deviceScaleFactor: 1 })
  await context.addInitScript(([user]) => {
    window.localStorage.setItem('codazo:session', user as string)
    window.localStorage.setItem('codazo:seen-howto', '1')
  }, [JSON.stringify(session)])

  const page = await context.newPage()
  const problems: string[] = []
  page.on('console', (m: ConsoleMessage) => {
    if (m.type() === 'error' || m.type() === 'warning') problems.push(`[${m.type()}] ${m.text().slice(0, 300)}`)
  })
  page.on('pageerror', (e) => problems.push(`[pageerror] ${e.message.slice(0, 300)}`))

  const shot = async (name: string, path: string, wait = 2500) => {
    await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle' })
    await page.waitForTimeout(wait)
    await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: false })
    console.log(`  ${name}: ${page.url()}`)
  }

  await shot('1-dashboard', '/student')
  await shot('2-curso', '/student/curso', 3500)
  await shot('3-arena-bubble', '/student/arena/bubble-sort-median', 4500)
  await shot('4-arena-polinomios', '/student/arena/derivando_polinomios', 4500)
  await shot('5-historial', '/student/historial/bubble-sort-median', 3500)

  // Guía de ayuda (dialogo) sobre la Arena
  await page.goto(`${BASE}/student/arena/bubble-sort-median`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(3500)
  await page.getByRole('button', { name: /Cómo funciona/i }).click()
  await page.waitForTimeout(900)
  await page.screenshot({ path: `${OUT}/6-guia.png` })
  console.log('  6-guia: dialogo abierto')

  console.log('\n--- consola del navegador ---')
  if (problems.length === 0) console.log('  sin errores ni advertencias')
  else [...new Set(problems)].forEach((p) => console.log('  ' + p))

  await browser.close()
}

main().catch((e) => {
  console.error('FALLO:', e.message)
  process.exit(1)
})
