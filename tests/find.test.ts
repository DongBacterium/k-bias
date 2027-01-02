import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Article } from '../src/engine/types.ts'
import { find } from '../src/ui/find.ts'

const A = ['李, 현충원 참배', '이재명 대통령 "민생 집중"', '국힘 "즉각 기각"', '국민의힘 지도부 회의', '美 이란 공습 재개', '미국 증시 상승', 'K보너스 부정 여론 63%', '조희대 탄핵 심판 쟁점'].map((t, i) => ({ i: String(i), t, o: 'x', d: 0, p: 0 }) as unknown as Article)
const hit = (q: string) => find(A, q).map((a) => a.i).join('')
test('줄여 쓴 말과 풀어 쓴 말을 함께 찾는다', () => { assert.equal(hit('이재명'), '01'); assert.equal(hit('국힘'), '23'); assert.equal(hit('국민의힘'), '23'); assert.equal(hit('미국'), '45') })
test('띄어쓰기와 순서, 대소문자를 가리지 않는다', () => { assert.equal(hit('부정여론'), '6'); assert.equal(hit('k보너스'), '6'); assert.equal(hit('탄핵 조희대'), '7'); assert.equal(hit('  '), '01234567'); assert.equal(hit('없는말'), '') })
