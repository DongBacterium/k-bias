import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { leanPct, mask } from '../src/engine/lean.ts'
import { tiny } from '../src/engine/tiny.ts'
const F = JSON.parse(readFileSync('src/engine/tiny.json', 'utf8')), lean = tiny(F.lean), frame = tiny(F.frame)
const sig = (x: number) => 1 / (1 + Math.exp(-x)), pct = (t: string) => { const a = mask(t), b = mask(t, true); return 100 * (a === b ? sig(frame(t)) : (sig(frame(a)) + sig(frame(b))) / 2) }
const side = (t: string) => leanPct(2 * Math.tanh((lean(mask(t)) - lean(mask(t, true))) / 2))

test('재보기용 작은 모델도 진영을 맞바꾸면 방향만 바뀐다', () => {
  const a = side('국민의힘 "민주당 폭주, 국민이 심판할 것"'), b = side('민주당 "국민의힘 폭주, 국민이 심판할 것"')
  assert.ok(a >= 20 && a === -b, `${a} ${b}`)
  assert.ok(Math.abs(side('李대통령, 오늘 일본 총리와 정상회담')) < 20)
})
test('재보기용 프레이밍 모델은 파이썬에서 학습한 값과 같고, 진영을 맞바꿔도 같다', () => {
  for (const [t, y] of [['이스라엘, 이란 최고지도자 \'모즈타바 하메네이\' 암살 시도', 0.13138], ['트럼프 "이란 타격 임박한 행동 없어"…이란은 역내 외교 회담 시사', 0.15893], ['성시경의 \'사랑이 눈에 보이는 것보다 가까이 있음\', 사랑은 이미 와 있었다', 0.35801]] as const) assert.ok(Math.abs(sig(frame(t)) - y) < 0.002, `${t} ${sig(frame(t))}`)
  const a = pct('국민의힘 "민주당 폭주, 국민이 심판할 것"'), b = pct('민주당 "국민의힘 폭주, 국민이 심판할 것"')
  assert.ok(Math.abs(a - b) < 1e-9 && a >= 40, `${a} ${b}`)
  assert.ok(pct('시의회, 버스요금 200원 인상안 의결') < 20 && pct('결국 터졌다…버스요금 폭탄에 서민만 피눈물') > 60)
})
