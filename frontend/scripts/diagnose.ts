import { chromium, type Page } from 'playwright'

const BASE = 'http://localhost:5173'
const USER_ID = 'f2ce8775-1523-48ab-92ca-e0fdfafc85d7'
const ALIAS = process.env.ALIAS ?? 'Suma-de-numeros-elevados'

const session = {
  id: USER_ID,
  username: 'ana',
  display_name: 'Ana Martínez',
  role: 'student',
  created_at: new Date().toISOString(),
}

async function typeInEditor(page: Page, code: string) {
  await page.click('.monaco-editor')
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.press('Delete')
  await page.keyboard.insertText(code)
}

async function main() {
  const browser = await chromium.launch()
  const context = await browser.newContext({ viewport: { width: 1512, height: 900 } })
  await context.addInitScript(
    ([k, v]) => window.localStorage.setItem(k as string, v as string),
    ['codazo:session', JSON.stringify(session)],
  )
  const page = await context.newPage()

  page.on('response', async (r) => {
    const u = new URL(r.url())
    if (/3211/.test(r.url())) {
      let extra = ''
      if (!r.ok()) {
        try {
          extra = ' body=' + (await r.text()).slice(0, 200)
        } catch {
          /* sin cuerpo */
        }
      }
      console.log(`  [http ${r.status()}] ${r.request().method()} ${u.pathname}${extra}`)
    }
  })
  page.on('requestfailed', (r) => console.log(`  [FALLO red] ${r.method()} ${r.url()} :: ${r.failure()?.errorText}`))
  page.on('pageerror', (e) => console.log(`  [pageerror] ${e.message.slice(0, 200)}`))

  console.log(`abriendo ${ALIAS}`)
  await page.goto(`${BASE}/student/arena/${ALIAS}`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(2500)

  await typeInEditor(
    page,
    'def s(n):\n    t = 0\n    for c in str(n):\n        d = int(c)\n        t += d ** d\n    return t\n\nfor n in range(1, 10000):\n    if s(n) == n:\n        print(n)\n        break\n',
  )
  console.log('enviando…')
  await page.getByRole('button', { name: /^Enviar$/ }).click()

  for (let i = 1; i <= 14; i++) {
    await page.waitForTimeout(10_000)
    const terminal = await page
      .locator('div:has-text("Resultado del juez")')
      .last()
      .innerText()
      .catch(() => '(no leído)')
    const bubbles = await page.locator('[class*="rounded-bl-sm"]').count()
    console.log(`\n== t+${i * 10}s == burbujas tutor: ${bubbles}`)
    console.log('terminal:', terminal.replace(/\n+/g, ' | ').slice(0, 300))
    if (bubbles > 0) {
      await page.screenshot({ path: '/tmp/shots/diag-ok.png' })
      console.log('tutor respondió')
      break
    }
    if (i === 14) await page.screenshot({ path: '/tmp/shots/diag-timeout.png' })
  }

  await browser.close()
}

main().catch((e) => {
  console.error('FALLO:', e.message)
  process.exit(1)
})
