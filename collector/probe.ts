/** 수집기를 한 번 돌려 본 결과를 작업 기록에 남긴다. 공개 데이터는 건드리지 않는다 */
import { execFileSync } from 'node:child_process'
import { readFileSync, mkdtempSync } from 'node:fs'
const d = mkdtempSync('/tmp/kb-')
console.log(execFileSync('node', ['collector/run.ts', d], { encoding: 'utf8' }))
const st = JSON.parse(readFileSync(`${d}/status.json`, 'utf8')), f = JSON.parse(readFileSync(`${d}/feed.json`, 'utf8'))
for (const x of st.feeds) if (!x.ok || x.e) console.log('문제', x.o, x.u, x.e)
const k = (t: number) => new Date(t + 9 * 3600e3).toISOString().slice(5, 16)
for (const o of Object.keys(f.outlets)) { const a = f.articles.filter((x: { o: string }) => x.o === o); console.log(`\n## ${o} ${a.length}건 ${k(a[a.length - 1].d)} ~ ${k(a[0].d)}`); for (const x of a.slice(0, 4)) console.log('  ', k(x.d), x.p, x.t, x.u) }
