import test from 'node:test'
import assert from 'node:assert/strict'
import type { Article } from '../src/engine/types.ts'
const { mine, others } = await import('../src/ui/mine.ts')
const S = (l: number | undefined, k: number) => ({ i: `s${k}`, o: 'a', p: 20, l, d: Date.now() })
test('한쪽 제목을 더 많이 봤을 때만 그렇게 말한다', () => {
  assert.equal(mine([40, 50, 30, 0].map(S)).side, 'R'); assert.equal(mine([-40, -50, -30, 0, 25].map(S)).side, 'L')
  assert.equal(mine([40, -50, 30, -25].map(S)).side, 'M'); assert.equal(mine([40, 50, 0, 5].map(S)).side, 'M'); assert.equal(mine([undefined, 40].map(S)).pol.length, 1)
})
test('덜 본 쪽 제목을, 이슈와 언론사가 겹치지 않게 권한다', () => {
  const A = (i: string, o: string, l: number, p = 30): Article => ({ i, o, t: i, u: '', d: 1000, p, l, s: 'politics', f: 0 })
  const all = [A('a', 'x', -30), A('b', 'x', -40), A('c', 'y', 50), A('d', 'y', -25, 60), A('e', 'z', -25, 10), A('s0', 'w', -30)]
  assert.deepEqual(others(all, [S(40, 0)], 'R', (i) => (i === 'd' || i === 's0' ? 'q' : undefined), 2000).map((a) => a.i), ['e', 'd', 'a'])
  assert.deepEqual(others(all, [], 'L', () => undefined, 2000).map((a) => a.i), ['c'])
})
