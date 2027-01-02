import assert from 'node:assert/strict'
import { test } from 'node:test'
import { alerts } from '../src/engine/front.ts'
import type { Article, Feed, Issue } from '../src/engine/types.ts'

const at = 1_800_000_000_000, MIN = 60_000
const story = (id: string, n: number, age: number, breaking = true, lean?: [number, number]) => {
  const A = Array.from({ length: n }, (_, k) => ({ i: `${id}${k}`, o: `o${k}`, t: `${id} 제목 ${k}`, d: at - age * MIN + k, p: 5 + k, ...(breaking && !k ? { b: 1 } : {}), ...(lean && k < 2 ? { l: lean[k] } : {}) }) as unknown as Article)
  return { A, x: { id, h: `${id} 대표 제목`, a: A.map((a) => a.i), n, d: at - age * MIN, lo: 5, hi: 4 + n } as unknown as Issue }
}
const feed = (...S: ReturnType<typeof story>[]) => ({ at, outlets: {}, articles: S.flatMap((s) => s.A), issues: S.map((s) => s.x) }) as unknown as Feed

test('여러 곳이 막 다룬 속보만 알린다', () => {
  const r = alerts(feed(story('few', 7, 10), story('old', 20, 200), story('plain', 12, 10, false), story('big', 9, 10), story('more', 12, 20)))
  assert.deepEqual(r.map((a) => a.x), ['more', 'big'])
  assert.equal(r[1].t, 'big 대표 제목'); assert.equal(r[1].b, '9곳 보도 · 프레이밍 5%부터 13%까지')
})
test('좌우로 갈린 이슈는 그 폭도 적는다', () => assert.match(alerts(feed(story('split', 8, 10, true, [-40, 35])))[0].b, /좌 40%부터 우 35%까지 갈렸어요$/))
