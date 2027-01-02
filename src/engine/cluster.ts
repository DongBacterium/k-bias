/** 같은 사건을 다룬 기사끼리 묶는다. 제목의 낱말과 글자 조각, 요약문 앞부분을 함께 본다. */
const ABBR: [RegExp, string][] = [
  [/與/g, '여당 '], [/野/g, '야당 '], [/靑/g, '청와대 '], [/美/g, '미국 '], [/中/g, '중국 '], [/日/g, '일본 '], [/北/g, '북한 '], [/韓/g, '한국 '],
  [/英/g, '영국 '], [/獨/g, '독일 '], [/佛/g, '프랑스 '], [/印/g, '인도 '], [/檢/g, '검찰 '], [/警/g, '경찰 '], [/軍/g, '군 '], [/女/g, '여성 '], [/男/g, '남성 '], [/亞/g, '아시아 '],
  [/국힘/g, '국민의힘'], [/필버/g, '필리버스터'], [/민주(?=[\s,·…]|$)/g, '민주당'], [/이대통령|李대통령|李 대통령|이 대통령/g, '이재명 대통령'], [/\b李\b|李(?=[\s,·…])/g, '이재명'], [/曺/g, '조희대'], [/崔/g, '최 '],
]
const JOSA = /(으로부터|에서부터|이라고|이라며|이라는|에게서|으로는|으로도|에서는|에서도|까지도|이지만|라고|라며|라는|에서|에게|한테|께서|부터|까지|으로|처럼|보다|마다|조차|마저|이나|이란|에는|에도|과의|와의|로는|로도|했다|한다|하는|하며|하고|해야|된다|됐다|되는|은|는|이|가|을|를|의|에|도|로|과|와|만|서|며|고)$/
export const STOP = new Set('속보 단독 종합 영상 신년사 오늘 내일 올해 내년 지난해 작년 새해 첫날 벽두 정미년 시작한 위해 대한 관련 이번 통해 가장 모든 우리 지금 이유 최대 최고 최초 사상 결국 이상 이하 있는 없는 없다 있다 한다 했다 된다 기자 뉴스 사진 연합뉴스 뉴시스 서울 대통령 정부 한국 미국 2026 2027 2026년 2027년 1월 12월 1일 31일'.split(' '))

/** 나라마다 부르는 말. 낱말은 비슷해도 나라가 하나도 겹치지 않으면 다른 사건으로 본다(사우디의 요격과 북한의 요격) */
const LAND: RegExp[] = [/북한|김정은|김여정|김주애|평양/, /미국|트럼프|백악관|펜타곤/, /중국|시진핑|베이징/, /일본|도쿄|자위대/, /러시아|푸틴|크렘린/, /우크라이나|젤렌스키/, /이란|테헤란|하메네이|혁명수비대/, /이스라엘|네타냐후|아이젠코트|텔아비브/, /사우디/, /쿠바|카스트로/, /대만|타이완/, /베네수엘라|베네수|마두로/, /영국|런던/, /프랑스|마크롱/, /독일|베를린/, /인도(?![적주네])/, /캐나다/, /카타르/, /쿠웨이트/, /이라크/, /UAE|아랍에미리트|두바이/, /바레인/, /요르단/, /튀르키예|에르도안/, /이집트/, /미얀마/, /태국/, /베트남/, /필리핀/, /교황|바티칸/]
/** 한자나 줄임말로 쓴 이름을 풀어 쓴다 */
export function full(title: string) { for (const [re, to] of ABBR) title = title.replace(re, to); return title }
export function lands(title: string): number[] { title = full(title); return LAND.flatMap((re, i) => (re.test(title) ? [i] : [])) }

export function tokens(title: string, body = ''): Map<string, number> {
  const v = new Map<string, number>()
  const put = (s: string, w: number) => {
    for (const [re, to] of ABBR) s = s.replace(re, to)
    for (const raw of s.split(/[^가-힣A-Za-z0-9.%一-龥]+/)) {
      let t = raw.toLowerCase().replace(/^\.+|\.+$/g, '').replace(/([0-9%])(으로|로|은|는|이|가|을|를|에|의|도)$/, '$1')
      if (t.length < 2) continue
      if (/^[가-힣]{3,}$/.test(t)) { const u = t.replace(JOSA, ''); if (u.length >= 2) t = u }
      const k = STOP.has(t) ? 0.15 : 1
      v.set(t, Math.max(v.get(t) ?? 0, w * k))
      if (/^[가-힣]{3,}$/.test(t)) for (let i = 0; i < t.length - 1; i++) { const g = '#' + t.slice(i, i + 2); v.set(g, Math.max(v.get(g) ?? 0, w * k * 0.45)) }
    }
  }
  put(title, 1)
  if (body) put(body.slice(0, 160), 0.35)
  return v
}

export interface Doc { id: string; outlet: string; title: string; body?: string; date: number }
type Vec = Map<string, number>
const norm = (v: Vec) => { let s = 0; for (const x of v.values()) s += x * x; const n = Math.sqrt(s) || 1; for (const [k, x] of v) v.set(k, x / n); return v }
const dot = (a: Vec, b: Vec) => { if (a.size > b.size) [a, b] = [b, a]; let s = 0; for (const [k, x] of a) { const y = b.get(k); if (y) s += x * y } return s }

export function cluster(docs: Doc[], opt = { join: 0.36, merge: 0.46, again: 0.42, hours: 30 }): Doc[][] {
  const raw = docs.map((d) => tokens(d.title, d.body))
  const df = new Map<string, number>()
  for (const v of raw) for (const k of v.keys()) df.set(k, (df.get(k) ?? 0) + 1)
  const N = docs.length
  const vec = raw.map((v) => { for (const [k, w] of v) v.set(k, w * Math.log(1 + N / (1 + (df.get(k) ?? 0)))); return norm(v) })
  const land = docs.map((d) => lands(d.title))
  type C = { sum: Vec; cen: Vec; idx: number[]; t: number; land: Map<number, number>; told: number }
  const visit = (c: C, l: number[]) => { if (l.length) c.told++; for (const x of l) c.land.set(x, (c.land.get(x) ?? 0) + 1) }
  const main = (c: C) => [...c.land].filter(([, n]) => n >= c.told * 0.25).map(([x]) => x)
  const cs: C[] = []
  const inv = new Map<string, Set<number>>()
  const order = docs.map((_, i) => i).sort((a, b) => docs[a].date - docs[b].date)
  const index = (c: number, v: Vec) => { for (const k of v.keys()) { let s = inv.get(k); if (!s) inv.set(k, (s = new Set())); s.add(c) } }
  const refresh = (c: C) => { c.cen = norm(new Map(c.sum)) }
  for (const i of order) {
    const cand = new Map<number, number>()
    for (const k of vec[i].keys()) if ((df.get(k) ?? 0) < Math.max(12, N * 0.08)) for (const c of inv.get(k) ?? []) cand.set(c, (cand.get(c) ?? 0) + 1)
    let best = -1, bs = opt.join
    for (const [c, n] of cand) {
      if (n < 2 || !cs[c].idx.length || docs[i].date - cs[c].t > opt.hours * 3600e3) continue
      const s = dot(vec[i], cs[c].cen) * apart(land[i], main(cs[c]))
      if (s > bs) { bs = s; best = c }
    }
    if (best < 0) { cs.push({ sum: new Map(vec[i]), cen: new Map(vec[i]), idx: [i], t: docs[i].date, land: new Map(), told: 0 }); best = cs.length - 1 }
    else { const c = cs[best]; for (const [k, x] of vec[i]) c.sum.set(k, (c.sum.get(k) ?? 0) + x); refresh(c); c.idx.push(i); c.t = Math.max(c.t, docs[i].date) }
    index(best, vec[i]); visit(cs[best], land[i])
  }
  // 따로 시작한 같은 사건을 한 번 더 합친다
  const live = cs.map((_, i) => i)
  for (let a = 0; a < live.length; a++) for (let b = a + 1; b < live.length; b++) {
    const A = cs[a], B = cs[b]
    if (!A.idx.length || !B.idx.length || A.idx.length + B.idx.length < 3 || Math.abs(A.t - B.t) > opt.hours * 3600e3) continue
    if (dot(A.cen, B.cen) * apart(main(A), main(B)) > opt.merge) { for (const [k, x] of B.sum) A.sum.set(k, (A.sum.get(k) ?? 0) + x); for (const i of B.idx) visit(A, land[i]); A.idx.push(...B.idx); A.t = Math.max(A.t, B.t); B.idx = []; refresh(A) }
  }
  return again(cs.filter((c) => c.idx.length).map((c) => c.idx.map((i) => docs[i])), opt.again, opt.hours).map((c) => c.sort((x, y) => y.date - x.date))
}

// 둘 다 나라를 말하는데, 한쪽이 주로 말하는 나라가 다른 쪽에 없으면 비슷한 정도를 깎는다
const apart = (a: number[], b: number[]) => (a.length && b.length && !a.some((x) => b.includes(x)) ? 0.6 : 1)
/**
 * 묶음이 커지면 말이 퍼져서, 늦게 생긴 작은 묶음과 같은 사건인데도 멀어 보인다.
 * 기사 대신 묶음을 세어 낱말 무게를 다시 정하고, 제목만으로 묶음끼리 한 번 더 견준다.
 */
export function again(groups: Doc[][], min = 0.42, hours = 30): Doc[][] {
  // 저마다 거의 모든 제목에 나오는 말이 상대에게는 없으면, 일어난 일이 비슷할 뿐 주인공이 다르다고 본다(두 기관의 개인정보 유출)
  const own = (x: { core: string[] }, y: { all: Vec }) => x.core.some((k) => (y.all.get(k) ?? 0) < 0.06)
  let G = groups
  for (let round = 0; round < 3; round++) {
    const L = G.filter((c) => c.length >= 2), cd = new Map<string, number>()
    const info = L.map((c) => {
      const v: Vec = new Map(), land = new Map<number, number>(); let told = 0
      for (const d of c) { for (const [k, w] of tokens(d.title)) if (k[0] !== '#' && w === 1) v.set(k, (v.get(k) ?? 0) + 1 / c.length); const l = lands(d.title); if (l.length) told++; for (const x of l) land.set(x, (land.get(x) ?? 0) + 1) }
      for (const k of v.keys()) cd.set(k, (cd.get(k) ?? 0) + 1)
      return { c, v, core: [...v].filter(([, w]) => c.length >= 3 && w >= 0.8).map(([k]) => k), all: new Map(v), t: Math.max(...c.map((d) => d.date)), land: [...land].filter(([, n]) => n >= told * 0.25).map(([x]) => x) }
    })
    for (const x of info) { for (const [k, w] of x.v) x.v.set(k, w * Math.log(L.length / cd.get(k)!)); norm(x.v) }
    const pairs: [number, number, number][] = [], used = new Set<Doc[]>()
    for (let a = 0; a < L.length; a++) for (let b = a + 1; b < L.length; b++) {
      if (Math.abs(info[a].t - info[b].t) > hours * 3600e3) continue
      const s = dot(info[a].v, info[b].v) * apart(info[a].land, info[b].land) * (own(info[a], info[b]) && own(info[b], info[a]) ? 0.8 : 1); if (s > min + round * 0.03) pairs.push([s, a, b])
    }
    const made: Doc[][] = []
    for (const [, a, b] of pairs.sort((p, q) => q[0] - p[0])) if (!used.has(L[a]) && !used.has(L[b])) { used.add(L[a]).add(L[b]); made.push([...L[a], ...L[b]]) }
    if (!made.length) break
    G = [...G.filter((c) => !used.has(c)), ...made]
  }
  return G
}
