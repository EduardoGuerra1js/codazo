import { chromium } from 'playwright'

const BASE = 'http://localhost:5173'
const session = {
  id: 'f2ce8775-1523-48ab-92ca-e0fdfafc85d7',
  username: 'ana',
  display_name: 'Ana Martínez',
  role: 'student',
  created_at: new Date().toISOString(),
}

const CODE = `n, k = map(int, input().split())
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
`

async function main() {
  const browser = await chromium.launch()
  const context = await browser.newContext({ viewport: { width: 1512, height: 900 } })
  await context.addInitScript(
    ([k, v]) => window.localStorage.setItem(k as string, v as string),
    ['codazo:session', JSON.stringify(session)],
  )
  const page = await context.newPage()
  await page.goto(`${BASE}/student/arena/bubble-sort-median`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(3000)

  await page.click('.monaco-editor')
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.press('Delete')
  await page.keyboard.insertText(CODE)
  await page.waitForTimeout(800)

  // El texto visible del editor (Monaco usa espacios especiales para la sangría).
  const shown = await page.locator('.view-lines').innerText()
  console.log('--- lo que quedó en el editor ---')
  console.log(shown.replace(/\u00a0/g, '·'))
  console.log('--- iguales? ---', shown.replace(/\u00a0/g, ' ').trim() === CODE.trim())
  await browser.close()
}

main().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
