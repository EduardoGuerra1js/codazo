import { chromium } from 'playwright'

const BASE = process.env.APP_URL ?? 'http://localhost:5173'
const USER_ID = process.env.DEMO_USER_ID ?? 'f2ce8775-1523-48ab-92ca-e0fdfafc85d7'
const OUT = '/tmp/shots'

async function main() {
  const browser = await chromium.launch()
  const context = await browser.newContext({ viewport: { width: 1512, height: 900 } })
  await context.addInitScript(([user]) => {
    window.localStorage.setItem('codazo:session', user as string)
    window.localStorage.setItem('codazo:seen-howto', '1')
  }, [
    JSON.stringify({
      id: USER_ID,
      username: 'ana',
      display_name: 'Ana Martínez',
      role: 'student',
      created_at: new Date().toISOString(),
    }),
  ])

  const page = await context.newPage()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))

  await page.goto(`${BASE}/student/curso`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(2500)
  const titles = await page.locator('p.text-\\[15px\\].font-semibold').allTextContents()
  console.log('ejercicios en curso:', titles)
  if (titles.length < 4) throw new Error(`se esperaban 4 ejercicios, hay ${titles.length}: ${titles.join(' | ')}`)
  await page.screenshot({ path: `${OUT}/ui-curso.png` })

  await page.goto(`${BASE}/student/arena/bubble-sort-median`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(3500)

  const howto = page.getByRole('dialog')
  if (await howto.isVisible().catch(() => false)) {
    await page.keyboard.press('Escape')
    await page.waitForTimeout(400)
  }

  await page.getByRole('button', { name: /Casos de ejemplo/i }).click().catch(() => {})
  await page.waitForTimeout(400)
  const cases = await page.getByText(/Ejemplo \d/).count()
  console.log('casos visibles:', cases)
  await page.screenshot({ path: `${OUT}/ui-arena-casos.png` })

  await page.getByRole('button', { name: /^Enviar$/ }).click()
  console.log('enviando…')
  await page.getByText(/corriendo los casos/i).first().waitFor({ timeout: 15_000 }).catch(() => {})
  const badge = page.getByText(/WA \(Wrong Answer\)|AC \(Accepted\)/).first()
  await badge.waitFor({ timeout: 90_000 })
  await page.waitForTimeout(800)
  await page.screenshot({ path: `${OUT}/ui-arena-veredicto.png` })
  console.log('veredicto UI:', (await badge.textContent())?.replace(/\s+/g, ' '))

  await page.getByText(/buscando en el material/i).first().waitFor({ timeout: 20_000 }).catch(() => {})
  await page.locator('text=buscando en el material').waitFor({ state: 'hidden', timeout: 90_000 }).catch(() => {})
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `${OUT}/ui-arena-tutor.png` })
  const tutorBits = await page.locator('aside').last().innerText()
  console.log('tutor (recorte):', tutorBits.slice(0, 360).replace(/\s+/g, ' '))
  if (!/diagn[oó]stico|wrong answer|mediana|burbuja|arreglo/i.test(tutorBits)) {
    throw new Error('el tutor no mostró una respuesta con contenido')
  }

  if (errors.length) console.log('pageerrors:', [...new Set(errors)].join('\n'))
  else console.log('sin pageerrors')
  await browser.close()
}

main().catch((err) => {
  console.error('FALLO:', err.message)
  process.exit(1)
})
