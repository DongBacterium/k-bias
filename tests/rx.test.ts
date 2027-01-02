import assert from 'node:assert/strict'
import { test } from 'node:test'
import { plain, rx } from '../src/engine/rx.ts'

test('뒤돌아보기만 골라 뺀다', () => {
  assert.equal(plain('(?<![가-힣A-Za-z])(?:여당|야당)(?!구)'), '(?:여당|야당)(?!구)')
  assert.equal(plain(String.raw`(?<!美 ?|(?:한|미)국 |\))민주당|(?<=[·)])DJ`), '민주당|DJ')
  assert.equal(plain(String.raw`[(?<!]\(?<(?:a|b)`), String.raw`[(?<!]\(?<(?:a|b)`)
})
test('뒤돌아보기를 모르는 기기에서도 정치 제목을 잰다', async () => {
  const R = globalThis.RegExp
  class Old extends R { constructor(s: string | RegExp, f?: string) { if (/\(\?<[!=]/.test(String((s as RegExp).source ?? s))) throw new SyntaxError('invalid group specifier name'); super(s, f) } }
  globalThis.RegExp = Old as unknown as RegExpConstructor
  try {
    assert.match('與 여당', rx('(?<![가-힣])여당'))
    const { lean } = await import(`../src/engine/lean.ts?${'old'}`)
    assert.ok(lean('국힘 "이재명 정부, 무능과 독재"')! > 0)
  } finally { globalThis.RegExp = R }
})
