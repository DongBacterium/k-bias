import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { leanPct, mask } from '../src/engine/lean.ts'
import { tiny } from '../src/engine/tiny.ts'
const F = JSON.parse(readFileSync('src/engine/tiny.json', 'utf8')), lean = tiny(F.lean)
const side = (t: string) => leanPct(2 * Math.tanh((lean(mask(t)) - lean(mask(t, true))) / 2))

test('재보기용 작은 모델도 진영을 맞바꾸면 방향만 바뀐다', () => {
  const a = side('국민의힘 "민주당 폭주, 국민이 심판할 것"'), b = side('민주당 "국민의힘 폭주, 국민이 심판할 것"')
  assert.ok(a >= 20 && a === -b, `${a} ${b}`)
  assert.ok(Math.abs(side('李대통령, 오늘 일본 총리와 정상회담')) < 20)
})
