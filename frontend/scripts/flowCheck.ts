import { chromium, type ConsoleMessage, type Page } from 'playwright'

const BASE = process.env.APP_URL ?? 'http://localhost:5173'
const USER_ID = process.env.DEMO_USER_ID ?? 'f2ce8775-1523-48ab-92ca-e0fdfafc85d7'
const ALIAS = process.env.ALIAS ?? 'Suma-de-numeros-elevados'
const OUT = '/tmp/shots'

const session = {
  id: USER_ID,
  username: 'ana',
  display_name: 'Ana Martínez',
  role: 'student',
  created_at: new Date().toISOString(),
}

const SOLUTIONS: Record<string, string> = {
  'Suma-de-numeros-elevados':
    'def s(n):\n    t = 0\n    for c in str(n):\n        d = int(c)\n        t += d ** d\n    return t\n\nfor n in range(1, 10000):\n    if s(n) == n:\n        print(n)\n        break\n',
  'bubble-sort-median': `n, k = map(int, input().split())
datos = list(map(float, input().split()))
for i in range(n - 1):
    for j in range(n - 1 - i):
        if datos[j] > datos[j + 1]:
            datos[j], datos[j + 1] = datos[j + 1], datos[j]
if n % 2 == 1:
    mediana = datos[n // 2]
else:
    mediana = (datos[n // 2 - 1] + datos[n // 2]) / 2
print(f"{mediana:.2f}")
print(" ".join(f"{v:.2f}" for v in datos[:k]))
`,
}

/**
 * Se escribe en el modelo de Monaco, no con el teclado: al teclear línea por
 * línea la auto-indentación del editor deforma el código de prueba.
 */
async function typeInEditor(page: Page, code: string) {
  await page.waitForFunction(() => Boolean((window as never as { monaco?: unknown }).monaco), undefined, {
    timeout: 30_000,
  })
  await page.evaluate((source) => {
    const monaco = (window as never as { monaco: { editor: { getModels: () => { setValue: (v: string) => void }[] } } })
      .monaco
    monaco.editor.getModels()[0].setValue(source)
  }, code)
  await page.waitForTimeout(400)
}

async function main() {
  const browser = await chromium.launch()
  const context = await browser.newContext({ viewport: { width: 1512, height: 900 } })
  await context.addInitScript(
    ([k, v]) => window.localStorage.setItem(k as string, v as string),
    ['codazo:session', JSON.stringify(session)],
  )
  const page = await context.newPage()
  const errors: string[] = []
  page.on('console', (m: ConsoleMessage) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 200))
  })
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message.slice(0, 200)}`))

  console.log(`\n1) Abrir la Arena de ${ALIAS}`)
  await page.goto(`${BASE}/student/arena/${ALIAS}`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(3000)

  const langSelected = await page.locator('select').first().inputValue()
  console.log(`   lenguaje seleccionado automáticamente: ${langSelected}`)

  console.log('2) Escribir una solución correcta y enviar')
  await typeInEditor(page, SOLUTIONS[ALIAS] ?? '# sin solución de prueba\n')
  await page.getByRole('button', { name: /^Enviar$/ }).click()

  console.log('   esperando veredicto del juez…')
  await page.waitForFunction(
    () => /Accepted|Wrong Answer|Time Limit|Runtime|Compilation/i.test(document.body.innerText),
    undefined,
    { timeout: 120_000 },
  )
  const verdictText = await page
    .locator('.animate-rise span:has-text("(")')
    .filter({ hasText: /Accepted|Wrong Answer|Time Limit|Runtime Error|Compilation/ })
    .first()
    .innerText()
  console.log(`   veredicto en la terminal: ${verdictText}`)

  console.log('3) Esperando el diagnóstico automático del tutor…')
  await page.waitForFunction(
    () => document.querySelectorAll('[class*="rounded-bl-sm"]').length > 0,
    undefined,
    { timeout: 120_000 },
  )
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `${OUT}/f1-veredicto-diagnostico.png` })
  const bubbles1 = await page.locator('[class*="rounded-bl-sm"]').count()
  console.log(`   respuestas del tutor en el hilo: ${bubbles1}`)

  console.log('4) Preguntarle algo al tutor por escrito')
  await page.getByPlaceholder(/Pregúntale al tutor/).fill('¿Por qué se eleva cada dígito a sí mismo y no al total?')
  await page.keyboard.press('Enter')
  await page.waitForFunction(
    (prev) => document.querySelectorAll('[class*="rounded-bl-sm"]').length > (prev as number),
    bubbles1,
    { timeout: 120_000 },
  )
  await page.waitForTimeout(1200)
  const bubbles2 = await page.locator('[class*="rounded-bl-sm"]').count()
  console.log(`   respuestas tras la pregunta: ${bubbles2}`)
  await page.screenshot({ path: `${OUT}/f2-pregunta-libre.png` })

  console.log('5) Estado de los botones de pista')
  for (const name of ['Diagnóstico', 'Guía', 'Solución']) {
    const btn = page.getByRole('button', { name: new RegExp(name) }).first()
    console.log(`   ${name}: ${(await btn.isDisabled()) ? 'bloqueado' : 'disponible'}`)
  }

  console.log('6) Pedir la Guía (pista 2)')
  await page.getByRole('button', { name: /Guía/ }).first().click()
  await page.waitForFunction(
    (prev) => document.querySelectorAll('[class*="rounded-bl-sm"]').length > (prev as number),
    bubbles2,
    { timeout: 120_000 },
  )
  await page.waitForTimeout(1200)
  await page.screenshot({ path: `${OUT}/f3-guia.png` })
  console.log(`   respuestas tras la guía: ${await page.locator('[class*="rounded-bl-sm"]').count()}`)

  console.log('7) Casos de ejemplo en la terminal')
  await page.getByRole('button', { name: /Casos de ejemplo/i }).click()
  await page.waitForTimeout(600)
  await page.screenshot({ path: `${OUT}/f4-casos.png` })

  console.log('8) Historial y descarga del PDF')
  await page.getByRole('button', { name: /Intentos/ }).first().click()
  await page.waitForTimeout(3000)
  const download = page.waitForEvent('download', { timeout: 30_000 })
  await page.getByRole('button', { name: /Descargar reporte/ }).click()
  const file = await download
  const path = `/tmp/${file.suggestedFilename()}`
  await file.saveAs(path)
  console.log(`   PDF descargado: ${path}`)
  await page.screenshot({ path: `${OUT}/f5-historial.png` })

  console.log('\n--- errores de consola ---')
  console.log(errors.length ? [...new Set(errors)].join('\n') : '  ninguno')

  await browser.close()
}

main().catch((e) => {
  console.error('FALLO:', e.message)
  process.exit(1)
})
