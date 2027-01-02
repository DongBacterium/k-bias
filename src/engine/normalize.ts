/** 제목 정리: 깨진 HTML 엔티티 복구, 말머리 분리, 따옴표 통일. */
const ENT: Record<string, string> = {
  quot: '"', apos: "'", amp: '&', lt: '<', gt: '>', nbsp: ' ', hellip: '…', middot: '·', rarr: '→', larr: '←',
  ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', ndash: '–', mdash: '—', times: '×', bull: '•', uarr: '↑', darr: '↓',
}
export function decode(s: string): string {
  let t = s.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/\\(?=['"‘’“”&])/g, '')
  for (let i = 0; i < 2; i++) {
    t = t
      .replace(/&#x([0-9a-f]+);/gi, (_, h) => cp(parseInt(h, 16)))
      .replace(/&#(\d+);/g, (_, d) => cp(Number(d)))
      .replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m)
  }
  // 일부 언론사 RSS는 '&'가 빠진 채 'quot;'처럼 내려온다
  t = t.replace(/(quot|hellip|middot|ldquo|rdquo|lsquo|rsquo|rarr|larr|ndash|mdash|uarr|darr|nbsp|amp);/gi, (m: string, n: string, at: number, all: string) => /[a-z]/i.test(all[at - 1] ?? '') ? m : ENT[n.toLowerCase()])
  return t.replace(/<[^>]{1,300}>/g, ' ').replace(/[\u00ad\u200b-\u200f\u2060\ufeff]/g, '').replace(/\s+/g, ' ').trim()
}
function cp(n: number): string {
  try { return n > 31 ? String.fromCodePoint(n) : ' ' } catch { return '' }
}

export type Kind = 'news' | 'opinion' | 'photo' | 'notice' | 'ad'
export interface Parsed { clean: string; breaking: boolean; exclusive: boolean; kind: Kind }

const PHOTO = /\[?(포토|사진|화보|현장 ?화보|뉴시스Pic|한강로 사진관|청계천 옆 사진관|그래픽|카드뉴스|만평|영상)(뉴스)?[\]\s]/i
const NOTICE = /^\s*[\[<【(]?(인사|부음|부고|알림|사고|단신|플라자|게시판|동정|오늘의 ?(주요 ?)?(일정|날씨|운세)|오늘날씨|날씨|운세|띠별 운세|일정|모집|공고|이 시각 헤드라인)[\]>】)]/
/** 말머리 밖에 적힌 운세·방송 예고·편성 안내 */
const FILLER = /(오늘의|이번 ?주|띠별|별자리|MBTI|주간) ?[^\s\]]{0,6} ?운세|^\d{4}년 \d{1,2}월 \d{1,2}일 .{0,8}(뉴스|헤드라인)$|^\[?.{0,10}이 ?시각 ?헤드라인|^[\[<]?(클로징|오프닝|엔딩)|^.{0,10}(뉴스 ?\d{1,2}|뉴스데스크|뉴스룸|뉴스와이드|스포츠 ?\d|투데이)['’"”]?[^\]]{0,14}(클로징|오프닝|헤드라인|다시 ?보기)|^오늘의 특집 .{0,12}예고|^\[[^\]]{0,16}헤드라인\]$|오늘의 ?(주요 ?)?뉴스$|^\d{1,2}월 \d{1,2}일 .*(클로징|오프닝|다시 ?보기)$|^이 ?시각 ?(고속도로|날씨|주요 ?뉴스)$|^오늘의 ?날씨 ?-/
const OPINION = /[\[(<【](사설|칼럼|기고|시론|시평|기자수첩|기자의 ?눈|데스크|논설|오피니언|세계의 창|왜냐면|여적|만물상|횡설수설|특파원 ?칼럼|[^\]]{0,12}(칼럼|시선|시각|에세이|논단|광장|포럼|창)|[^\]]{1,8}의 (의미|생각|말|눈|시선)[^\]]{0,8})[\])>】]/
const AD = /초특가|최저가|특가 판매|\d+% ?할인 ?판매|공동구매/

export function parseTitle(raw: string): Parsed {
  const t = decode(raw).replace(/[\uf900-\ufaff]/g, (c) => c.normalize('NFKC')) // 李·金 등의 호환용 한자를 보통 한자로
  const breaking = /[\[(<【]?(속보|긴급)[\])>】]/.test(t) || /^속보[:\s]/.test(t)
  const exclusive = /[\[(<【]단독[\])>】]/.test(t)
  const kind: Kind = AD.test(t) ? 'ad' : NOTICE.test(t) || FILLER.test(t) ? 'notice' : PHOTO.test(t + ' ') ? 'photo' : OPINION.test(t) ? 'opinion' : 'news'
  const clean = t
    .replace(/^(\s*[\[【<(][^\]】>)]{1,30}[\]】>)]\s*)+/g, '')
    .replace(/\s*[\[【][^\]】]{1,30}[\]】]\s*$/g, '')
    .replace(/\s*\((종합|종합\d보|\d보|상보|영상)\)\s*$/g, '')
    .replace(/[“”„‟«»「」『』]/g, '"').replace(/[‘’‚‛`´]/g, "'")
    .replace(/\.{2,}|···|ㆍㆍㆍ|⋯/g, '…').replace(/\s+/g, ' ').trim()
  return { clean: clean || t, breaking, exclusive, kind }
}
