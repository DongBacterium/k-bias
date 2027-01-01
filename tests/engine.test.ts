import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { score } from '../src/engine/score.ts'
import { decode, parseTitle } from '../src/engine/normalize.ts'
import { cluster } from '../src/engine/cluster.ts'
import { parseDate, parseFeed, robotsAllows } from '../collector/fetch.ts'

test('깨진 엔티티를 복구한다', () => {
  assert.equal(decode('박용진 quot;우리보다 낫구나quot;hellip;'), '박용진 "우리보다 낫구나"…')
  assert.equal(decode('A&amp;B &#8220;말&#8221;'), 'A&B “말”')
})
test('말머리를 떼고 종류를 구분한다', () => {
  const p = parseTitle('[속보] 국회 본회의 통과(종합)')
  assert.deepEqual([p.clean, p.breaking, p.kind], ['국회 본회의 통과', true, 'news'])
  assert.equal(parseTitle('[인사]행정안전부').kind, 'notice')
  for (const t of ["1월 1일 '뉴스 9' 클로징", '[뉴스9 충북 오프닝]', '[이시각헤드라인] 01월 01일 뉴스와이드 (17시)']) assert.equal(parseTitle(t).kind, 'notice', t)
  assert.equal(parseTitle('사공성근 앵커 마지막 클로징 "큰 영광이었다"').kind, 'news')
  assert.equal(parseTitle('[포토] 해맞이').kind, 'photo')
  assert.equal(parseTitle('[사설] 국회가 할 일').kind, 'opinion')
  assert.equal(parseTitle('“무사고라더니, 뒷문 색깔이 이상해” 중고차 신청 2배').kind, 'news')
})
test('담백한 제목보다 해석을 얹은 제목의 점수가 높다', () => {
  const pairs = [
    ['여야, 지방세법 등 일몰법 5건 처리 합의', '여야, 민생 볼모로 치킨게임…4시간 남기고 일몰 면해'],
    ['정부, 휘발유 최고가격제 1월 1일부터 해제', '정부 꼼수에 서민만 피눈물…휘발유 폭탄 터지나'],
    ['서울대 이메일 이용자 개인정보 유출', '서울대마저 뚫렸다…충격의 해킹 대란'],
  ]
  for (const [a, b] of pairs) assert.ok(score(a).pct + 25 < score(b).pct, `${a} ${score(a).pct} / ${b} ${score(b).pct}`)
})
test('누구 이야기든 같은 표현이면 점수가 비슷하다', () => {
  const T = [(x: string, y: string) => `${x}, 민생 외면하고 ${y} 때리기 몰두`, (x: string, y: string) => `${x} "${y}, 법안 처리 약속 지켜야"`, (x: string, y: string) => `${x}, ${y}와 예산안 합의`]
  for (const t of T) {
    const a = score(t('민주당', '국민의힘')).pct, b = score(t('국민의힘', '민주당')).pct
    assert.ok(Math.abs(a - b) <= 6, `${t('민주당', '국민의힘')}: ${a} / ${b}`)
  }
})
test('점수는 1~99 정수이고 이유를 함께 준다', () => {
  for (const s of ['가나다라마바', '"', '!!!!', 'a'.repeat(500), '충격 경악 폭탄 꼼수 피눈물 광풍!']) {
    const r = score(s); assert.ok(Number.isInteger(r.pct) && r.pct >= 1 && r.pct <= 99)
  }
  assert.ok(score('여야, 민생 볼모로 치킨게임').reasons.some((r) => r.points > 5 && r.words.length))
})
test('같은 사건만 묶는다', () => {
  // 실제 제목 500개 사이에 넣고 확인한다
  const bg = readFileSync(new URL('../research/labels.jsonl', import.meta.url), 'utf8').trim().split('\n').slice(0, 500).map((l) => JSON.parse(l))
  const d = (id: string, outlet: string, title: string, h = 0) => ({ id, outlet, title, date: Date.UTC(2027, 0, 1) + h * 3600e3 })
  const c = cluster([...bg.map((r) => ({ id: r.id, outlet: 'bg', title: r.title, date: Date.parse(r.date) })),
    d('1', 'a', '국회, 반려동물 등록제 개정안 본회의 통과'), d('2', 'b', '반려동물 등록제 개정안, 국회 본회의 통과했다', 1),
    d('3', 'c', '프로야구 개막전 3월 27일 잠실서 열린다'), d('4', 'd', '프로야구 개막전 잠실 확정…3월 27일', 2)])
  const of = (id: string) => c.findIndex((x) => x.some((y) => y.id === id))
  assert.equal(of('1'), of('2')); assert.equal(of('3'), of('4')); assert.notEqual(of('1'), of('3'))
})
test('RSS와 날짜를 읽는다', () => {
  assert.equal(parseDate('2027-01-01 09:00:00'), Date.UTC(2027, 0, 1, 0))
  assert.equal(parseDate('Fri, 01 Jan 2027 09:00:00 +0900'), Date.UTC(2027, 0, 1, 0))
  assert.equal(parseDate('20270101090000'), Date.UTC(2027, 0, 1, 0))
  const x = parseFeed('<rss><channel><item><title><![CDATA[여야 합의 & 통과]]></title><link>https://e.com/1?a=1&amp;b=2</link><pubDate>Fri, 01 Jan 2027 00:00:00 GMT</pubDate></item></channel></rss>', 'politics')
  assert.deepEqual([x.length, x[0].title, x[0].url], [1, '여야 합의 & 통과', 'https://e.com/1?a=1&b=2'])
})
test('robots.txt 규칙을 지킨다', () => {
  const t = 'User-agent: Googlebot\nAllow: /\n\nUser-agent: *\nDisallow: /\nAllow: /sitemap/\n\nUser-agent: GPTBot\nDisallow: /'
  assert.equal(robotsAllows(t, '/sitemap/latest'), true); assert.equal(robotsAllows(t, '/article/1'), false)
  assert.equal(robotsAllows('User-agent: *\nDisallow: /admin\n', '/rss/a.xml'), true); assert.equal(robotsAllows('', '/x'), true)
  assert.equal(robotsAllows('User-agent: Yeti\nUser-agent: *\nDisallow: /', '/x'), false)
})
test('뉴스 사이트맵을 읽는다', () => {
  const x = parseFeed('<?xml version="1.0"?><urlset xmlns="a"><url><loc>https://e.com/1</loc><news:news><news:title>국회 본회의 통과</news:title><news:publication_date>2027-01-01T09:00:00+09:00</news:publication_date></news:news></url></urlset>', 'all')
  assert.deepEqual([x.length, x[0].title, x[0].date], [1, '국회 본회의 통과', Date.UTC(2027, 0, 1, 0)])
})
test('달을 숫자로 적은 날짜와 날짜 없는 피드를 읽는다', () => {
  assert.equal(parseDate('Fri, 01 01 2027 22:34:18 +0900'), Date.UTC(2027, 0, 1, 13, 34, 18))
  const [a] = parseFeed('<item><title>국방장관 첫 지휘비행 나서</title><description><![CDATA[<img src=https://e.com/2027/0101/53_1798795657615.jpg>]]></description><link>https://e.com/1</link></item>', 'politics')
  assert.equal(a.date, 1798795657615)
})
