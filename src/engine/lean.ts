/**
 * 좌우 기울기: 정치 제목이 진보 진영과 보수 진영 중 어느 쪽에 유리하게 읽히는지 잰다.
 * 모든 특징은 '우리 편이면 +, 상대편이면 −'로만 들어가고 절편이 없어서,
 * 두 진영의 자리를 맞바꾸면 값의 부호만 바뀐다(같은 표현이면 어느 쪽이든 같은 크기).
 */
import model from './lean_model.json' with { type: 'json' }
import { ACTORS, ISSUES, rulingOn, type Camp, type Role } from './actors.ts'
import { extract } from './features.ts'
import { parseTitle } from './normalize.ts'
export interface Mention { camp: Camp; role: Role; start: number; end: number; text: string }
const RULES = [...ACTORS, ...ISSUES].map(([camp, role, re]) => ({ camp, role, re: new RegExp(re, 'g') }))
/** day는 기사 날짜(YYYY-MM-DD). 없으면 지금 */
export function mentions(t: string, day?: string): Mention[] {
  const out: Mention[] = [], G = rulingOn(day)
  for (const { camp: c, role, re } of RULES) for (const m of t.matchAll(re)) {
    if (!m[0]) continue
    const camp: Camp = c === 'G' ? G : c === 'O' ? (G === 'L' ? 'R' : 'L') : c
    const s = m.index, e = s + m[0].trimEnd().length
    if (!out.some((x) => s < x.end && e > x.start)) out.push({ camp, role, start: s, end: e, text: t.slice(s, e) })
  }
  return out.sort((a, b) => a.start - b.start)
}
/** 해외 정치 제목의 '민주당', '대통령' 같은 말을 국내 진영으로 읽지 않는다 */
const ABROAD = /美|日|中|英|北|ICBM|(?<![가-힣])(?:친|반|대|한|북)?(?:미국|일본|중국|이란|대만)|(?<![가-힣])인도(?!적|주의|[를에]|받)|트럼프|공화당|바이든|백악관|러시아|푸틴|시진핑|쿠바|이스라엘|우크라|유럽|프랑스|독일|영국|(?<![가-힣])[상하]원|제주대|멕시코|브라질|김정은|북한|스위스|이탈리아|스페인|튀르키예|이집트|필리핀|베트남|아르헨|칠레|콜롬비아|베네수엘라|남아공|폴란드|헝가리|벨라루스|마크롱|마두로|젤렌스키|네타냐후|다카이치|핵실험|미사일|IOC|FIFA|세르비아|크로아티아|루마니아|불가리아|체코|오스트리아|벨기에|네덜란드|덴마크|노르웨이|스웨덴|핀란드|포르투갈|그리스|에콰도르|페루|볼리비아|온두라스|과테말라|니카라과|파나마|엘살바도르|케냐|나이지리아|에티오피아|콩고|리비아|시리아|레바논|이라크|사우디|카타르|UAE|파키스탄|네팔|방글라데시|스리랑카|미얀마|태국|캄보디아|말레이시아|싱가포르|카자흐|아제르바이잔|아르메니아|호주|뉴질랜드|캐나다|아이티|공습|침공|테헤란|하메네이|상원|하원의장/
/** 동명이인이 많은 이름은 정치 낱말이 함께 있을 때만 정치인으로 읽는다 */
const COMMON = /^(이수정|김재원|김용태|박정훈|이성윤|김영진|한민수|신동욱|김은혜|김병기|박지원|김기현|조정훈|김영훈|김종훈|이기인|송언석|박용진|이상민|이소영)$/
const POLITICS = /의원|대표|장관|총리|탄핵|대통령|국회|총선|대선|보선|지지율|정치|정권|출마|공천|최고위|시장|지사|윤리위|검찰|특검|여야|[민주혁신진보의]당|국힘|국민의힘|당내|당권|民|與|野|李|曺|헌재|필리버스터|필버|총학|학생회/
const GENERIC = /^(金|韓|文|대통령|민주|여당|야당|야권|여권|보수|당정|민주당)$/
export function political(t: string, day?: string): Mention[] {
  const m = mentions(t, day).filter((x) => !COMMON.test(x.text) || POLITICS.test(t))
  if (!m.length || (ABROAD.test(t) && !m.some((x) => x.role !== 'issue' && !GENERIC.test(x.text)))) return []
  return m.some((x) => x.role !== 'issue') || m.length > 1 || /탄핵|공소 ?취소|필리버스터|국민배당|조작 ?기소/.test(t) ? m : []
}

const BAD = /(최저|추락|하락|위기|먹구름|불참|사과|논란|의혹|반대|징계|갈등|내홍|내분|반성|사퇴|사임|실패|궤변|빈손|역풍|(?<!탄핵|재판)심판|견제론|불법|사찰|패싱|오기|실수|해명|유죄|비판|책임|폭주|독주|강행|침묵|외면|거짓|가짜뉴스|조작|우려|경고|자신 ?없|거덜|무너|흔들|뇌관|당혹|갸우뚱|회의적|이견|이탈|탈출|허위|부인|번복|철회|괴리|멈추|중단|못 ?받|감옥|부끄|쓴소리|일침|직격|꼴통|극우|극좌|황당|무능|오만|독재|공포|눈치|셈법|면피|모면|화풀이|반발|급락|부정|뒤집|악순환|뇌관|잡음|파문|무산|빗장|물갈이|심판론|무책임|실종|실정|망치|망친|못하|없어|없이|없는|안 된|안돼|않)/g
const GOOD = /(선두|1위|껑충|상승|최고|반등|성과|공감|호평|환영|돌파|선방|진격|희망|새 바람|약진|기대|회복|증명|감동|눈물|인간|무혐의|무죄|통합|소신|호소|훈훈|참배|독보적|압도|앞서|우세|일관)/g
const GOOD_ONE = new RegExp(GOOD.source)
const QUOTE = /"([^"]{2,90})"?|'([^']{2,70})'?/g
const TARGET = /^ ?(대통령|대표|의원|시장|위원장|대변인|장관|지사|원내대표|총리|전 대표|측|정부|정권|지도부)?[^가-힣"]{0,2}(의 )?[^\s"]{0,8}\s?(에게|에|향해|겨냥|향한|두고|상대로|만나)(?![가-힣])|^ ?[^\s"]{0,5}(을|를)(?![가-힣])|^ ?[^"]{0,8}(때린|겨냥|저격|직격|비판|규탄)/
/** 두 진영의 이름을 같은 자리의 역할 이름으로 바꾼 제목. flip이면 진영을 맞바꾼다. 언어 모델 학습과 맞바꾸기 시험에 쓴다 */
const NAME: Record<Camp, Record<Role, string>> = {
  L: { party: '민주당', person: '민주당 의원', president: '민주당 대통령', group: '민주당 측', issue: '민주당 쟁점' },
  R: { party: '국민의힘', person: '국민의힘 의원', president: '국민의힘 대통령', group: '국민의힘 측', issue: '국민의힘 쟁점' },
}
export function mask(title: string, flip = false, day?: string): string {
  const t = parseTitle(title).clean; let o = '', p = 0
  for (const m of political(t, day)) { o += t.slice(p, m.start) + NAME[flip ? (m.camp === 'L' ? 'R' : 'L') : m.camp][m.role]; p = m.end }
  return o + t.slice(p)
}
export type Lean = Record<string, number>
export interface LeanX { m: Mention[]; f: Lean; clean: string }

/** flip은 두 진영을 맞바꿔 계산한다. 시험에서 부호만 바뀌는지 확인할 때 쓴다 */
export function leanFeatures(title: string, flip = false, day?: string): LeanX {
  const t = parseTitle(title).clean, m = political(t, day).map((x) => (flip ? { ...x, camp: x.camp === 'L' ? 'R' as const : 'L' as const } : x)), f: Lean = {}
  if (!m.length) return { m, f, clean: t }
  const sg = (x: Mention) => (x.camp === 'R' ? 1 : -1)
  const add = (k: string, v: number) => { if (v) f[k] = (f[k] ?? 0) + v }
  const qs = [...t.matchAll(QUOTE)].map((q) => ({ s: q.index, e: q.index + q[0].length, body: q[1] ?? q[2], big: (q[1] ?? q[2]).length >= 7 }))
  const inQ = (i: number) => qs.find((q) => q.big && i >= q.s && i < q.e)
  // 말투 조각에는 누구인지 남기지 않는다. 같은 편 이름은 ◆, 상대편 이름은 ◇로 바꾼다
  const view = (a: number, b: number, me: Camp) => {
    let o = ''
    for (let i = Math.max(0, a); i < Math.min(t.length, b);) { const x = m.find((y) => i >= y.start && i < y.end); if (x) { o += x.camp === me ? '◆' : '◇'; i = x.end } else o += t[i++] }
    return o
  }
  const marks: { at: number; k: string; v: number }[] = []
  const X = extract(title)
  for (const h of X.hits) if (h.cat !== 'quote' && h.cat !== 'punct') marks.push({ at: h.start, k: 'x', v: h.level === 'strong' ? 1.5 : 1 })
  for (const b of t.matchAll(BAD)) if (!marks.some((x) => x.k === 'x' && Math.abs(x.at - b.index) < 2)) marks.push({ at: b.index, k: 'x', v: 1 })
  for (const b of t.matchAll(GOOD)) marks.push({ at: b.index, k: 'y', v: 1 })
  const out = m.filter((x) => !inQ(x.start))
  const isTarget = (x: Mention) => TARGET.test(t.slice(x.end, x.end + 24))

  for (const q of qs) if (q.big) {
    const near = out.filter((x) => x.end <= q.s && !qs.some((p) => p.big && p.s >= x.end && p.e <= q.s))
    const sp = near.filter((x) => x.role !== 'issue' && !isTarget(x)).at(-1)
      ?? (near.length ? undefined : out.find((x) => x.role !== 'issue' && x.start >= q.e && x.start - q.e < 14 && !isTarget(x)))
    const inside = m.filter((x) => x.start >= q.s && x.end <= q.e)
    const bad = marks.filter((x) => x.k === 'x' && x.at >= q.s && x.at < q.e).length
    if (sp) {
      const s = sg(sp), foe = inside.some((x) => x.camp !== sp.camp) || near.some((x) => x.camp !== sp.camp && isTarget(x))
      const own = inside.some((x) => x.camp === sp.camp && x.role !== 'issue') || near.some((x) => x !== sp && x.camp === sp.camp && isTarget(x))
      add(`sp:${sp.role}`, s)
      if (bad) add('sp:bad', s)
      if (foe) add('sp:foe', s)
      if (foe && bad) add('sp:foebad', s)
      if (own) add('sp:own', s)
      if (own && bad && !foe) add('sp:ownbad', s)
      if (/[?!]/.test(q.body)) add('sp:loud', s)
      for (const g of bigrams(view(q.s, q.e, sp.camp))) add(`q${g}`, s)
    } else for (const x of inside) { add('uq', sg(x)); if (bad) add('uq:bad', sg(x)) }
  }
  for (const x of m) {
    const s = sg(x), q = inQ(x.start), w = q ? 'i' : 'o'
    add(`${w}:${x.role}`, s)
    if (!q && isTarget(x)) add('o:target', s)
    for (const k of marks) {
      const kq = inQ(k.at); if (!!q !== !!kq || (q && q !== kq)) continue
      const d = k.at >= x.end ? k.at - x.end : x.start - k.at, side = k.at >= x.start ? '>' : '<'
      add(`${w}${k.k}${side}`, s * k.v * Math.exp(-Math.max(0, d) / 12))
      if (!q) add(`t${k.k}`, s * k.v / out.length)
    }
    for (const g of bigrams(view(x.end, x.end + 14, x.camp))) add(`>${g}`, s)
    for (const g of bigrams(view(x.start - 12, x.start, x.camp))) add(`<${g}`, s)
  }
  // 어느 한 진영만 나오는 제목의 말투
  const net = Math.sign(m.reduce((a, x) => a + sg(x), 0))
  if (net && m.every((x) => sg(x) === net)) { add('only', net); if (X.f.ask) add('only:ask', net); for (const g of bigrams(view(0, t.length, m[0].camp))) add(`=${g}`, net) }
  for (const k of Object.keys(f)) if (!/^[><=q]./.test(k) || k.includes(':')) f[k] = Math.max(-3, Math.min(3, f[k])); else f[k] = Math.sign(f[k])
  return { m, f, clean: t }
}
function bigrams(s: string): string[] {
  const out = new Set<string>()
  for (const w of s.replace(/\d+/g, '0').split(/[\s"']+/)) for (let n = 2; n <= 3; n++) for (let i = 0; i + n <= w.length; i++) out.add(w.slice(i, i + n))
  return [...out]
}

const M = model as unknown as { f: Lean; g: Lean; eval: Record<string, number> }
export const LEAN_EVAL = M.eval
export const LEAN_ID = Object.values(M.g).reduce((a, b) => a + Math.abs(b), 0).toFixed(1)
/** 모델이 낸 값(−2~2)을 화면의 −97~97로 바꾼다. 살짝 기울면 40, 뚜렷하면 80 */
export const leanPct = (v: number) => Math.sign(v) * Math.round(Math.min(97, 40 * Math.abs(v)))
/** 이 안쪽은 치우침이 거의 없다고 본다 */
export const EVEN = 20
export type Side = 'L' | 'M' | 'R'
export const sideOf = (p: number): Side => (p >= EVEN ? 'R' : p <= -EVEN ? 'L' : 'M')
export const SIDE = { L: '좌편향', M: '치우침 거의 없음', R: '우편향' } as const

/** −는 진보 진영(좌), +는 보수 진영(우)에 유리하게 읽힌다. 국내 정치 제목이 아니면 null */
export function lean(title: string, flip = false, day?: string): number | null {
  const { m, f } = leanFeatures(title, flip, day)
  if (!m.length) return null
  const k = Object.keys(f); let a = 0, g = 0
  for (const x of k) { if (M.f[x] !== undefined) a += M.f[x] * f[x]; else g += (M.g[x] ?? 0) * f[x] }
  return leanPct(a + g / Math.sqrt(k.length)) || 0
}

export interface LeanWhy { /** who = 누구의 말을 실었나, word = 붙은 말, tone = 말투 */ kind: 'who' | 'word' | 'tone'; camp: Camp; text: string; words: string[] }
const CAMP = { L: '진보 진영', R: '보수 진영' } as const
/** 기운 방향과 맞는 근거만 골라 쉬운 말로 적는다 */
export function leanWhy(title: string, p: number): LeanWhy[] {
  const t = parseTitle(title).clean, m = political(t), side = sideOf(p), out: LeanWhy[] = []
  if (side === 'M' || !m.length) return out
  const win: Camp = side, lose: Camp = side === 'L' ? 'R' : 'L'
  const qs = [...t.matchAll(QUOTE)].map((q) => ({ s: q.index, e: q.index + q[0].length, n: (q[1] ?? q[2]).length })).filter((q) => q.n >= 7)
  const inQ = (i: number) => qs.find((q) => i >= q.s && i < q.e)
  const who = m.filter((x) => x.role !== 'issue' && !inQ(x.start)), foes = m.filter((x) => x.camp === lose), pals = m.filter((x) => x.camp === win)
  const name = (x: Mention) => x.text
  for (const q of qs) {
    const sp = who.filter((x) => x.end <= q.s && !TARGET.test(t.slice(x.end, x.end + 24))).at(-1) ?? who.find((x) => x.start >= q.e && x.start - q.e < 14)
    if (sp && sp.camp === win && !out.some((x) => x.words[0] === name(sp))) out.push({ kind: 'who', camp: win, text: `${CAMP[win]}의 주장을 제목에 그대로 실었어요`, words: [name(sp)] })
    else if (sp && sp.camp === lose && m.some((x) => x.camp === lose && x !== sp && x.role !== 'issue') && !out.some((x) => x.kind === 'who' && x.camp === lose && x.words[0] === name(sp))) out.push({ kind: 'who', camp: lose, text: `${CAMP[lose]} 안에서 나온 비판을 실었어요`, words: [name(sp)] })
  }
  const bad = new Set<string>(), good = new Set<string>(), near = (at: number, l: Mention[]) => l.some((x) => Math.abs(at - x.end) < 22 || Math.abs(x.start - at) < 22)
  for (const h of extract(title).hits) if (/^(judge|emotion|fight|figure)$/.test(h.cat) && !GOOD_ONE.test(h.text) && near(h.start, foes)) bad.add(h.text)
  for (const b of t.matchAll(BAD)) if (b[0].length > 1 && !/^(없|못|않|안)/.test(b[0]) && near(b.index, foes) && ![...bad].some((w) => w.includes(b[0]))) bad.add(b[0])
  for (const b of t.matchAll(GOOD)) if (near(b.index, pals)) good.add(b[0])
  if (bad.size && foes.length) out.push({ kind: 'word', camp: lose, text: `${CAMP[lose]} 쪽에 부정적인 말이 붙었어요`, words: [...bad].slice(0, 3) })
  if (good.size && pals.length) out.push({ kind: 'word', camp: win, text: `${CAMP[win]} 쪽에 좋은 말이 붙었어요`, words: [...good].slice(0, 3) })
  if (!out.length) out.push({ kind: 'tone', camp: win, text: `${CAMP[win]}에 유리했던 제목들과 말투가 닮았어요`, words: [] })
  // 같은 이유가 여러 번 나오면 한 줄로 합친다
  const one: LeanWhy[] = []
  for (const x of out) { const z = one.find((y) => y.text === x.text); if (z) z.words = [...new Set([...z.words, ...x.words])]; else one.push(x) }
  return one.slice(0, 3)
}
