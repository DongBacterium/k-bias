/** 같은 사건을 다룬 기사끼리 묶는다. 제목의 낱말과 글자 조각, 요약문 앞부분을 함께 본다. */
const ABBR: [RegExp, string][] = [
  [/與/g, '여당 '], [/野/g, '야당 '], [/靑/g, '청와대 '], [/美/g, '미국 '], [/中/g, '중국 '], [/日/g, '일본 '], [/北/g, '북한 '], [/韓/g, '한국 '],
  [/英/g, '영국 '], [/獨/g, '독일 '], [/佛/g, '프랑스 '], [/印/g, '인도 '], [/檢/g, '검찰 '], [/警/g, '경찰 '], [/軍/g, '군 '], [/女/g, '여성 '], [/男/g, '남성 '], [/亞/g, '아시아 '],
  [/국힘/g, '국민의힘'], [/필버/g, '필리버스터'], [/민주(?=[\s,·…]|$)/g, '민주당'], [/이대통령|李대통령|李 대통령|이 대통령/g, '이재명 대통령'], [/\b李\b|李(?=[\s,·…])/g, '이재명'], [/曺/g, '조희대'], [/崔/g, '최 '],
]
const JOSA = /(으로부터|에서부터|이라고|이라며|이라는|에게서|으로는|으로도|에서는|에서도|까지도|이지만|라고|라며|라는|에서|에게|한테|께서|부터|까지|으로|처럼|보다|마다|조차|마저|이나|이란|에는|에도|과의|와의|로는|로도|했다|한다|하는|하며|하고|해야|된다|됐다|되는|은|는|이|가|을|를|의|에|도|로|과|와|만|서|며|고)$/
const STOP = new Set('속보 단독 종합 영상 신년사 오늘 내일 올해 내년 지난해 작년 새해 첫날 위해 대한 관련 이번 통해 가장 모든 우리 지금 이유 최대 최고 최초 사상 결국 이상 이하 있는 없는 없다 있다 한다 했다 된다 기자 뉴스 사진 연합뉴스 뉴시스 서울 대통령 정부 한국 미국 2026 2027 2026년 2027년 1월 12월 1일 31일'.split(' '))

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

export function cluster(docs: Doc[], opt = { join: 0.36, merge: 0.46, hours: 30 }): Doc[][] {
  const raw = docs.map((d) => tokens(d.title, d.body))
  const df = new Map<string, number>()
  for (const v of raw) for (const k of v.keys()) df.set(k, (df.get(k) ?? 0) + 1)
  const N = docs.length
  const vec = raw.map((v) => { for (const [k, w] of v) v.set(k, w * Math.log(1 + N / (1 + (df.get(k) ?? 0)))); return norm(v) })
  type C = { sum: Vec; cen: Vec; idx: number[]; t: number }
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
      const s = dot(vec[i], cs[c].cen)
      if (s > bs) { bs = s; best = c }
    }
    if (best < 0) { cs.push({ sum: new Map(vec[i]), cen: new Map(vec[i]), idx: [i], t: docs[i].date }); best = cs.length - 1 }
    else { const c = cs[best]; for (const [k, x] of vec[i]) c.sum.set(k, (c.sum.get(k) ?? 0) + x); refresh(c); c.idx.push(i); c.t = Math.max(c.t, docs[i].date) }
    index(best, vec[i])
  }
  // 따로 시작한 같은 사건을 한 번 더 합친다
  const live = cs.map((_, i) => i)
  for (let a = 0; a < live.length; a++) for (let b = a + 1; b < live.length; b++) {
    const A = cs[a], B = cs[b]
    if (!A.idx.length || !B.idx.length || A.idx.length + B.idx.length < 3 || Math.abs(A.t - B.t) > opt.hours * 3600e3) continue
    if (dot(A.cen, B.cen) > opt.merge) { for (const [k, x] of B.sum) A.sum.set(k, (A.sum.get(k) ?? 0) + x); A.idx.push(...B.idx); A.t = Math.max(A.t, B.t); B.idx = []; refresh(A) }
  }
  return cs.filter((c) => c.idx.length).map((c) => c.idx.map((i) => docs[i]).sort((x, y) => y.date - x.date))
}
