import test from 'node:test'
import assert from 'node:assert/strict'
import { cut, spans, wordsOf } from '../src/engine/explain.ts'

test('제목을 말로 나누고, 점수를 많이 내린 말을 고른다', () => {
  const c = '"피로 물든 새해"…축하 사격에 3명 사상', w = wordsOf(c)
  assert.deepEqual(w.map(([a, b]) => c.slice(a, b)), ['피로', '물든', '새해', '축하', '사격에', '3명', '사상'])
  assert.equal(cut(c, w[3]), '"피로 물든 새해"… 사격에 3명 사상')
  assert.deepEqual(spans(c, w, [20, 30.4, 25, 0, 1, 40, 9], 4).map(([a, b, n]) => [c.slice(a, b), n]), [['피로 물든', 50]])
})
