import { chromium } from 'playwright'

const BASE = 'http://localhost:5173'
const session = {
  id: 'f2ce8775-1523-48ab-92ca-e0fdfafc85d7',
  username: 'ana',
  display_name: 'Ana Martínez',
  role: 'student',
  created_at: new Date().toISOString(),
}

async function main() {
  const browser = await chromium.launch()
  const context = await browser.newContext({ viewport: { width: 1512, height: 900 } })
  await context.addInitScript(
    ([k, v]) => window.localStorage.setItem(k as string, v as string),
    ['codazo:session', JSON.stringify(session)],
  )
  const page = await context.newPage()

  const report = async (label: string) => {
    const chips = await page.locator('aside:last-of-type button:has-text("Diagnóstico"), aside:last-of-type button:has-text("Guía"), aside:last-of-type button:has-text("Solución")').all()
    const states: string[] = []
    for (const c of chips) {
      states.push(`${(await c.innerText()).trim()}=${(await c.isDisabled()) ? 'bloqueado' : 'libre'}`)
    }
    console.log(`${label}: ${states.join('  ')}`)
  }

  // Ejercicio con AC (envío hecho en la prueba anterior)
  await page.goto(`${BASE}/student/arena/bubble-sort-median`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(4000)
  const verdict = await page.locator('header span:has-text("AC"), header span:has-text("WA")').first().innerText().catch(() => '(sin veredicto)')
  console.log(`veredicto restaurado en el encabezado: ${verdict}`)
  await report('tras restaurar sesión con AC')

  const solucion = page.locator('aside:last-of-type button:has-text("Solución")').first()
  if (!(await solucion.isDisabled())) {
    console.log('Solución disponible: pidiéndola…')
    const before = await page.locator('[class*="rounded-bl-sm"]').count()
    await solucion.click()
    await page.waitForFunction((p) => document.querySelectorAll('[class*="rounded-bl-sm"]').length > (p as number), before, {
      timeout: 120_000,
    })
    await page.waitForTimeout(1200)
    await page.screenshot({ path: '/tmp/shots/g1-solucion-desbloqueada.png' })
    console.log('el tutor entregó la solución (nivel 3)')
  }

  // Ejercicio sin AC: la solución debe seguir bloqueada
  await page.goto(`${BASE}/student/arena/Suma-de-numeros-elevados`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(4000)
  await report('ejercicio sin AC')

  await browser.close()
}

main().catch((e) => {
  console.error('FALLO:', e.message)
  process.exit(1)
})
