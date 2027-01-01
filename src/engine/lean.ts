/**
 * 좌우 기울기: 정치 제목이 진보 진영과 보수 진영 중 어느 쪽에 유리하게 읽히는지 잰다.
 * 모든 특징은 '우리 편이면 +, 상대편이면 −'로만 들어가고 절편이 없어서,
 * 두 진영의 자리를 맞바꾸면 값의 부호만 바뀐다(같은 표현이면 어느 쪽이든 같은 크기).
 */
import { ACTORS, ISSUES, type Camp, type Role } from './actors.ts'
import { extract } from './features.ts'
import { parseTitle } from './normalize.ts'
export interface Mention { camp: Camp; role: Role; start: number; end: number; text: string }
const RULES = [...ACTORS, ...ISSUES].map(([camp, role, re]) => ({ camp, role, re: new RegExp(re, 'g') }))
export function mentions(t: string): Mention[] {
  const out: Mention[] = []
  for (const { camp, role, re } of RULES) for (const m of t.matchAll(re)) {
    if (!m[0]) continue
    const s = m.index, e = s + m[0].trimEnd().length
    if (!out.some((x) => s < x.end && e > x.start)) out.push({ camp, role, start: s, end: e, text: t.slice(s, e) })
  }
  return out.sort((a, b) => a.start - b.start)
}
/** 해외 정치 제목의 '민주당', '대통령' 같은 말을 국내 진영으로 읽지 않는다 */
const ABROAD = /(美|미국|트럼프|공화당|바이든|백악관|러시아|푸틴|日|일본|中|중국|시진핑|쿠바|이란|이스라엘|우크라|유럽|프랑스|독일|영국|英|대만|상원|하원|제주대|멕시코|브라질|北|김정은|북한)/
const GENERIC = /^(대통령|민주|여당|야당|야권|여권|보수|당정|민주당)$/
export function political(t: string): Mention[] {
  const m = mentions(t)
  if (!m.length || (ABROAD.test(t) && !m.some((x) => x.role !== 'issue' && !GENERIC.test(x.text)))) return []
  return m.some((x) => x.role !== 'issue') || m.length > 1 || /탄핵|공소 ?취소|필리버스터|국민배당/.test(t) ? m : []
}

const BAD = /(최저|추락|하락|위기|먹구름|불참|사과|논란|의혹|반대|징계|갈등|내홍|내분|반성|사퇴|사임|실패|궤변|빈손|역풍|심판|견제론|불법|사찰|패싱|오기|실수|해명|유죄|비판|책임|폭주|독주|강행|침묵|외면|거짓|가짜뉴스|조작|우려|경고|자신 ?없|거덜|무너|흔들|뇌관|당혹|갸우뚱|회의적|이견|이탈|탈출|허위|부인|번복|철회|괴리|멈추|중단|못 ?받|감옥|부끄|쓴소리|일침|직격|꼴통|극우|극좌|황당|무능|오만|독재|공포|눈치|셈법|면피|모면|화풀이|반발|급락|부정|뒤집|악순환|뇌관|잡음|파문|무산|빗장|물갈이|심판론|무책임|실종|실정|망치|망친|못하|없어|없이|없는|안 된|안돼|않)/g
const GOOD = /(선두|1위|껑충|상승|최고|반등|성과|공감|호평|환영|돌파|선방|진격|희망|새 바람|약진|기대|회복|증명|감동|눈물|인간|무혐의|무죄|통합|소신|호소|훈훈|참배|독보적|압도|앞서|우세|일관)/g
const QUOTE = /"([^"]{2,90})"?|'([^']{2,70})'?/g
const TARGET = /^ ?(대통령|대표|의원|시장|위원장|대변인|장관|지사|원내대표|총리|전 대표|측|정부|정권|지도부)?[^가-힣"]{0,2}(의 )?[^\s"]{0,8}\s?(에게|에|향해|겨냥|향한|두고|상대로|만나)(?![가-힣])|^ ?[^\s"]{0,5}(을|를)(?![가-힣])|^ ?[^"]{0,8}(때린|겨냥|저격|직격|비판|규탄)/
/** 두 진영의 이름을 같은 자리의 역할 이름으로 바꾼 제목. flip이면 진영을 맞바꾼다. 언어 모델 학습과 맞바꾸기 시험에 쓴다 */
const NAME: Record<Camp, Record<Role, string>> = {
  L: { party: '민주당', person: '민주당 의원', president: '민주당 대통령', group: '민주당 측', issue: '민주당 쟁점' },
  R: { party: '국민의힘', person: '국민의힘 의원', president: '국민의힘 대통령', group: '국민의힘 측', issue: '국민의힘 쟁점' },
}
export function mask(title: string, flip = false): string {
  const t = parseTitle(title).clean; let o = '', p = 0
  for (const m of political(t)) { o += t.slice(p, m.start) + NAME[flip ? (m.camp === 'L' ? 'R' : 'L') : m.camp][m.role]; p = m.end }
  return o + t.slice(p)
}
export type Lean = Record<string, number>
export interface LeanX { m: Mention[]; f: Lean; clean: string }

export function leanFeatures(title: string): LeanX {
  const t = parseTitle(title).clean, m = political(t), f: Lean = {}
  if (!m.length) return { m, f, clean: t }
  const sg = (x: Mention) => (x.camp === 'R' ? 1 : -1)
  const add = (k: string, v: number) => { if (v) f[k] = (f[k] ?? 0) + v }
  const qs = [...t.matchAll(QUOTE)].map((q) => ({ s: q.index, e: q.index + q[0].length, body: q[1] ?? q[2], big: (q[1] ?? q[2]).length >= 7 }))
  const inQ = (i: number) => qs.find((q) => q.big && i >= q.s && i < q.e)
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
      for (const g of bigrams(q.body)) add(`q${g}`, s)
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
    for (const g of bigrams(t.slice(x.end, x.end + 14))) add(`>${g}`, s)
    for (const g of bigrams(t.slice(Math.max(0, x.start - 12), x.start))) add(`<${g}`, s)
  }
  // 어느 한 진영만 나오는 제목의 말투
  const net = Math.sign(m.reduce((a, x) => a + sg(x), 0))
  if (net && m.every((x) => sg(x) === net)) { add('only', net); if (X.f.ask) add('only:ask', net); for (const g of bigrams(t)) add(`=${g}`, net) }
  for (const k of Object.keys(f)) if (!/^[><=q]./.test(k) || k.includes(':')) f[k] = Math.max(-3, Math.min(3, f[k])); else f[k] = Math.sign(f[k])
  return { m, f, clean: t }
}
function bigrams(s: string): string[] {
  const out = new Set<string>()
  for (const w of s.replace(/\d+/g, '0').split(/[\s"']+/)) for (let n = 2; n <= 3; n++) for (let i = 0; i + n <= w.length; i++) out.add(w.slice(i, i + n))
  return [...out]
}
