import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { lean, leanFeatures, mentions, political } from '../src/engine/lean.ts'
const rows = ['lean', 'lean_test', 'lean_test2', 'lean_test3'].flatMap((f) => readFileSync(`research/${f}.jsonl`, 'utf8').trim().split('\n').map((l) => JSON.parse(l) as { title: string; lean: number; d?: string }))

test('두 진영을 맞바꾸면 모든 제목에서 크기는 같고 방향만 바뀐다', () => {
  let n = 0
  for (const { title, d } of rows) { const a = lean(title, false, d), b = lean(title, true, d); if (a === null) continue; n++; assert.equal(a + b!, 0, title) }
  assert.ok(n > 1600)
})
test('이름만 서로 바꾼 제목도 방향이 바뀐다', () => {
  for (const [a, b] of [['국민의힘 "민주당 폭주, 국민이 심판할 것"', '민주당 "국민의힘 폭주, 국민이 심판할 것"'], ['장동혁 "김민석 대표 사퇴해야"', '김민석 "장동혁 대표 사퇴해야"'], ['민주당 내홍 격화…지도부 책임론', '국민의힘 내홍 격화…지도부 책임론']]) {
    const x = lean(a)!, y = lean(b)!; assert.ok(x > 0 && y < 0 && Math.abs(x + y) <= 1, `${a} ${x} / ${b} ${y}`)
  }
})
test('여당과 야당은 기사가 나온 날의 정부를 따른다', () => {
  const c = (d?: string) => mentions('여당 지도부 회의', d).map((m) => m.camp).join('')
  assert.equal(c('2023-05-01'), 'R'); assert.equal(c('2026-05-01'), 'L'); assert.equal(c(), 'L')
})
test('국내 정치 제목이 아니면 방향을 매기지 않는다', () => {
  for (const t of ['삼성전자, 4분기 영업이익 12조', '美 민주당, 국경 예산안 반대', '제주대 총학생회장 사상 첫 탄핵', '부산 앞바다서 어선 전복…2명 구조', '스위스 대통령 취임…임기 1년', '여소야대 새의회 이틀 전 공습…민주 "모든 수단 동원해 저지"']) assert.equal(lean(t), null, t)
})
test('비슷한 이름을 헷갈리지 않는다', () => {
  const c = (t: string) => mentions(t).map((m) => m.camp).join('')
  assert.equal(c('개혁신당 신년 인사회'), 'R'); assert.equal(c('조국혁신당 신년 인사회'), 'L'); assert.equal(c('MBC 연예대상'), '')
  assert.equal(political('조국 수호 의지 다진 육군').length, 0); assert.ok(leanFeatures('李 대통령 신년사').m.length === 1)
})
test('동명이인과 방송 진행자를 정치인으로 읽지 않는다', () => {
  for (const t of ['새내기 DJ 이엘에게 신신당부', '"CES혁신상에 대통령표창"…세라젬', '김재원, 삼성서울병원에 5000만원', '쿠바 공습 본 金, ICBM 실전배치 공개', '유승민 대한체육회장 신년사', '콜마홀딩스 대표에 윤상현 부회장', '하루는 환호, 하루는 비명…살얼음판 코스피', '세르비아 대통령 된 화학자']) assert.equal(lean(t), null, t)
  assert.notEqual(lean('민주 지도부, DJ·노무현 묘역 참배'), null)
})
test('둘을 함께 부르는 말은 한쪽으로 읽지 않고, 낱말 속 나라 이름에 속지 않는다', () => {
  for (const t of ['양극단으로만 이끌리는 與野', '與·野, 일몰법 합의']) assert.equal(mentions(t).length, 0, t)
  assert.ok(political('계엄의 주요 원인도 민주당의 잇단 탄핵 발의').length > 0); assert.equal(political('인도 여당, 총선 승리').length, 0)
  assert.equal(mentions('친여 유튜버 논란')[0].camp, 'L')
})
