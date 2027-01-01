import { readFileSync } from 'node:fs'
import { cluster } from '../src/engine/cluster.ts'
import { parseTitle } from '../src/engine/normalize.ts'
const rows = readFileSync(process.argv[2], 'utf8').trim().split('\n').map((l) => JSON.parse(l))
  .filter((r) => r.cats.some((c: string) => ['politics', 'economy', 'society', 'international'].includes(c)) && parseTitle(r.title).kind === 'news')
const t0 = Date.now()
const cs = cluster(rows.map((r) => ({ id: r.id, outlet: r.pub, title: parseTitle(r.title).clean, body: r.body, date: Date.parse(r.date) })))
const multi = cs.filter((c) => new Set(c.map((d) => d.outlet)).size >= 2).sort((a, b) => b.length - a.length)
console.log(rows.length, 'docs', cs.length, 'clusters', multi.length, 'multi', Date.now() - t0, 'ms')
for (const c of multi.slice(0, Number(process.argv[3] ?? 40))) { console.log(`\n## ${c.length}`); for (const d of c.slice(0, 9)) console.log('  ', d.outlet.padEnd(9), d.title) }
