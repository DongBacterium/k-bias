import test from 'node:test'
import assert from 'node:assert/strict'
import { breaking, first, hot, look, oneWay, reach, sides } from '../src/engine/front.ts'
import type { Article, Feed, Issue } from '../src/engine/types.ts'

const at = Date.UTC(2027, 0, 2), word = (k: number) => String.fromCharCode(0xac00 + (k * 977) % 11000)
const articles: Article[] = Array.from({ length: 600 }, (_, k) => ({ i: `a${k}`, o: `o${k % 17}`, t: Array.from({ length: 14 }, (_, j) => word(k * 31 + j * 7)).join(''), u: 'https://x.test', d: at - k * 2e5, p: (k * 37) % 97, s: 'politics', ...(k % 9 ? {} : { b: 1 as const }), ...(k % 2 ? {} : { l: ((k * 53) % 180) - 90 }) }))
const issues: Issue[] = Array.from({ length: 60 }, (_, k) => { const a = articles.slice(k * 8, k * 8 + 3 + (k % 6)); return { id: `s${k}`, h: a[0].t, ho: a[0].o, s: 'politics', a: a.map((x) => x.i), n: a.length, lo: Math.min(...a.map((x) => x.p)), md: 30, hi: Math.max(...a.map((x) => x.p)), d: a[0].d, w: [] } })
const feed: Feed = { v: 1, at, outlets: {}, articles, issues }

test('첫 화면용 작은 피드로 그린 것과 전체로 그린 것이 같다', () => {
  const small = first(feed), v = look(feed), w = look(small), P = small.part!
  assert.equal(P.n, 600); assert.ok(small.articles.length < 200)
  assert.deepEqual(P.brk, breaking(v).list.map((a) => a.i)); assert.ok(P.brk.every((i) => w.art.has(i)))
  assert.equal(sides(w)[0].x.id, sides(v)[0].x.id); assert.equal(P.split, sides(v)[0].x.id)
  assert.equal(P.top, hot(v).find((x) => x.id !== P.split)!.id)
  const six = [...issues].sort((a, b) => reach(v, b) - reach(v, a)).slice(0, 6)
  for (const x of six) { assert.ok(w.feed.issues.some((y) => y.id === x.id)); assert.ok(x.a.every((i) => w.art.has(i))) }
})

test('제목이 거의 다 한쪽으로 읽히는 이슈를 좌우 같은 기준으로 찾는다', () => {
  const make = (l: number[]) => { const a = l.map((l, k): Article => ({ i: `w${k}`, o: `p${k}`, t: '', u: '', d: at, p: 10, s: 'politics', l })), x = { ...issues[0], a: a.map((y) => y.i), n: a.length }; return oneWay(look({ ...feed, articles: a, issues: [x] }), x) }
  for (const s of [1, -1]) {
    const g = make([40, 35, 25, 22, 0].map((l) => l * s)); assert.equal(g?.side, s > 0 ? 'R' : 'L'); assert.equal(g?.k, 4); assert.equal(g?.n, 5)
    assert.equal(make([40, 35, 25, 22, -30].map((l) => l * s)), null); assert.equal(make([40, 35, 25, 0, 0, 0].map((l) => l * s)), null); assert.equal(make([40, 35, 25, 22].map((l) => l * s)), null)
  }
})
