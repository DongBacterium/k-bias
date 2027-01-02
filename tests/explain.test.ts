import test from 'node:test'
import assert from 'node:assert/strict'
import { cut, parts, spans } from '../src/engine/explain.ts'
import { leanWhy } from '../src/engine/lean.ts'

test('제목을 말로 나누고, 점수를 많이 내린 말을 겹치지 않게 고른다', () => {
  const c = '"피로 물든 새해"…트럼프 공습에 3명 사상', w = parts(c), say = w.map(([a, b]) => c.slice(a, b))
  assert.deepEqual(say, ['피로', '물든', '공습에', '사상', '피로 물든', '물든 새해', '공습에 3명', '3명 사상'])
  assert.equal(cut(c, w[2]), '"피로 물든 새해"…트럼프 3명 사상')
  assert.deepEqual(spans(c, w, [20, 30, 2, 9, 50, 32, 3, 20], 4).map(([a, b, n]) => [c.slice(a, b), n]), [['피로 물든', 50], ['3명 사상', 20]])
})
test('왜 치우쳤는지 알리는 줄이 겹치지 않는다', () => {
  for (const t of ['“한동훈 재징계” “윤리위 정치 지양”…국민의힘 새해 첫날부터 각자도생', '張 “시장 관두고 전대 나오나” 吳 “그런 일 없길”… 새해부터 신경전']) { const w = leanWhy(t, -40).map((x) => x.text); assert.equal(new Set(w).size, w.length, w.join()) }
})
