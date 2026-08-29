import { readFileSync } from 'node:fs'
import { parseStatement, plainStatement } from '../src/lib/omegaupStatement'

const problems = JSON.parse(readFileSync('/tmp/probs.json', 'utf8')) as Array<{
  alias: string
  statement?: string
}>

for (const p of problems) {
  const parsed = parseStatement(p.statement)
  console.log('#####', p.alias)
  console.log('  casos:', parsed.cases.length)
  parsed.cases.forEach((c, i) => {
    console.log(`  caso ${i + 1} input: ${JSON.stringify(c.input)}`)
    console.log(`  caso ${i + 1} output: ${JSON.stringify(c.output)}`)
    if (c.explanation) console.log(`  caso ${i + 1} expl: ${JSON.stringify(c.explanation.slice(0, 70))}`)
  })
  console.log('  body(plain) primeras 2 líneas:')
  console.log(
    plainStatement(parsed.body)
      .split('\n')
      .filter(Boolean)
      .slice(0, 2)
      .map((l) => '    | ' + l.slice(0, 90))
      .join('\n'),
  )
  console.log('  body contiene marcador ||:', parsed.body.includes('||'))
  console.log()
}
