import test from 'node:test'
import assert from 'node:assert/strict'
import { cluster, lands } from '../src/engine/cluster.ts'
import { parseTitle } from '../src/engine/normalize.ts'

const at = Date.UTC(2027, 0, 2)
const T = ['사우디 "이란이 쏜 탄도미사일 5발 요격"', '[속보] 사우디, 이란발 탄도미사일 5발 요격…미군 주둔 지역 향해', '사우디 "이란발 탄도미사일 5발 요격…대응할 권리 보유"', '北, 신형 지대공미사일 공개…"탄도미사일 요격 성공" 첫 주장', '김정은, 새해 첫날 "탄도미사일 요격 성공" 주장', '북한 "탄도미사일 요격 성공" 주장…신형 지대공미사일 공개', '한국은행, 기준금리 2.5%로 동결', '한은, 기준금리 연 2.5% 동결', '서울역 진입 KTX, 선로 무단 진입자와 충돌', 'KTX, 서울역서 선로 무단 진입 20대와 충돌', '프로야구 개막전 일정 확정', '올해 수능 11월 18일 시행', '부산 해운대 주택 화재…2명 대피', '전국 대부분 한파특보', '코스피 3% 급등 마감', '국회, 예산안 본회의 통과']
test('말은 비슷해도 다른 나라의 일은 묶지 않는다', () => {
  const c = cluster(T.map((t, i) => ({ id: String(i), outlet: `o${i}`, title: parseTitle(t).clean, date: at + i * 6e4 }))), of = (i: number) => c.findIndex((x) => x.some((d) => d.id === String(i)))
  assert.equal(of(0), of(1)); assert.equal(of(0), of(2)); assert.equal(of(3), of(4)); assert.equal(of(3), of(5)); assert.notEqual(of(0), of(3))
  assert.equal(of(8), of(9))
})
test('나라 이름을 줄여 써도 알아본다', () => { assert.deepEqual(lands('北 김정은'), lands('북한')); assert.deepEqual(lands('美, 이란 공습'), lands('이란 공격한 미국')); assert.deepEqual(lands('여야, 예산안 합의'), []) })
test('방송 편성 글은 기사로 싣지 않는다', () => { for (const t of ['[모닝와이드] 오늘의 주요뉴스', '[뉴스광장 2부 헤드라인]', '이 시각 고속도로', '1월 1일 뉴스TOP10 클로징', '오늘의 날씨 - 오전 (2027년 01월 02일)']) assert.equal(parseTitle(t).kind, 'notice', t); assert.equal(parseTitle('[오늘 날씨] 새해 첫 주말도 강추위…내일 밤 수도권 눈').kind, 'news') })
