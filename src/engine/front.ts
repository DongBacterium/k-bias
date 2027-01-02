/**
 * 첫 화면에 무엇을 보여 줄지 고른다. 화면과 수집기가 같은 기준을 쓴다:
 * 수집기는 첫 화면에 필요한 기사만 담은 작은 파일(first.json)을 함께 만들고, 화면은 그것부터 그린 뒤 나머지를 받는다.
 */
import { EVEN, sideOf } from './scale.ts'
import type { Article, Feed, Issue } from './types.ts'

export interface Look { feed: Feed; art: Map<string, Article>; issueOf: Map<string, Issue> }
export function look(feed: Feed): Look {
  const issueOf = new Map<string, Issue>(); for (const x of feed.issues) for (const a of x.a) issueOf.set(a, x)
  return { feed, art: new Map(feed.articles.map((a) => [a.i, a])), issueOf }
}
export const H = 3600e3
export const grams2 = (s: string) => { const t = s.replace(/[^가-힣A-Za-z0-9一-龥]/g, ''), o = new Set<string>(); for (let i = 0; i + 2 <= t.length; i++) o.add(t.slice(i, i + 2)); return o }
export const overlap = (a: Set<string>, b: Set<string>) => { let n = 0; for (const x of a) if (b.has(x)) n++; return n / Math.max(1, Math.min(a.size, b.size)) }

/** 많이 보도됐고, 새롭고, 언론사마다 많이 갈린 순서 */
const heat = (v: Look, x: Issue) => (Math.min(x.n, 12) * 2.2 + (x.hi - x.lo) * 0.7) * Math.exp(-(v.feed.at - x.d) / (14 * H))
export const hot = (v: Look) => v.feed.issues.filter((x) => x.n >= 3).sort((a, b) => heat(v, b) - heat(v, a))
/** 많이 보도된 순서. 오래된 일은 천천히 내려간다 */
export const reach = (v: Look, x: Issue) => x.n * Math.exp(-(v.feed.at - x.d) / (16 * H))

/** 한 사건에서 왼쪽으로 읽히는 제목과 오른쪽으로 읽히는 제목이 함께 나온 이슈 */
export interface Sides { x: Issue; l: Article; r: Article }
const gap = (v: Look, s: Sides) => (s.r.l! - s.l.l! + Math.min(s.x.n, 10) * 3) * Math.exp(-(v.feed.at - s.x.d) / (18 * H))
export const sides = (v: Look): Sides[] => v.feed.issues.flatMap((x) => {
  const A = x.a.map((i) => v.art.get(i)).filter((a): a is Article => a?.l !== undefined).sort((a, b) => a.l! - b.l!), l = A[0], r = A[A.length - 1]
  return l && r && l.o !== r.o && l.l! <= -EVEN && r.l! >= EVEN ? [{ x, l, r }] : []
}).sort((a, b) => gap(v, b) - gap(v, a))

/** 이슈 안에서 언론사마다 하나: 그 언론사 정치 제목들의 좌우 기울기 가운데 값 */
export function tilts(v: Look, x: Issue) {
  const by = new Map<string, number[]>()
  for (const i of x.a) { const a = v.art.get(i); if (a?.l !== undefined) by.set(a.o, [...(by.get(a.o) ?? []), a.l]) }
  return [...by].map(([o, s]) => { s.sort((a, b) => a - b); const m = s.length >> 1; return { o, n: s.length, p: s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2) } }).sort((a, b) => a.p - b.p)
}
/** 다섯 곳 넘게 다뤘는데 제목이 거의 다 한쪽으로만 읽히고 반대쪽은 하나도 없는 정치 이슈. 좌우에 같은 기준을 쓴다 */
export interface OneWay { x: Issue; side: 'L' | 'R'; /** 그쪽으로 읽힌 언론사 수 */ k: number; /** 정치 제목을 낸 언론사 수 */ n: number }
export function oneWay(v: Look, x: Issue): OneWay | null {
  const A = x.a.flatMap((i) => v.art.get(i)?.l ?? []), L = A.some((l) => sideOf(l) === 'L'), t = tilts(v, x), n = t.length, k = t.filter((y) => sideOf(y.p) !== 'M').length
  return n >= 5 && !(L && A.some((l) => sideOf(l) === 'R')) && k >= n * 0.7 ? { x, side: L ? 'L' : 'R', k, n } : null
}
export const oneWays = (v: Look): OneWay[] => v.feed.issues.flatMap((x) => oneWay(v, x) ?? []).sort((a, b) => reach(v, b.x) - reach(v, a.x))

/** 방금 들어온 속보. 세 시간 안에 속보가 넉넉하면 속보만, 새벽처럼 뜸하면 여러 곳이 다룬 새 기사도 함께 고른다 */
export function breaking(v: Look): { only: boolean; list: Article[] } {
  const l = v.feed.articles.filter((a) => !a.k && a.d > v.feed.at - 12 * H), b = l.filter((a) => a.b && a.d > v.feed.at - 3 * H), only = b.length >= 4
  // 같은 사건이 줄지어 나오지 않게, 사건마다 가장 담백한 제목 하나만 보여 준다
  const best = new Map<string, Article>()
  for (const a of only ? b : l.filter((x) => x.b || v.issueOf.has(x.i))) { const k = v.issueOf.get(a.i)?.id ?? a.i, o = best.get(k); if (!o || a.p < o.p) best.set(k, a) }
  const pick: { a: Article; g: Set<string> }[] = []
  for (const a of [...best.values()].sort((x, y) => y.d - x.d)) { const g = grams2(a.t); if (!pick.some((x) => overlap(x.g, g) > 0.4)) pick.push({ a, g }); if (pick.length === 12) break }
  return { only, list: pick.map((x) => x.a) }
}

/** 첫 화면 위쪽에 보이는 것만 담은 작은 피드 */
export function first(feed: Feed): Feed {
  const v = look(feed), b = breaking(v), S = sides(v)[0]?.x, T = hot(v).filter((x) => x !== S)[0]
  const show = new Set([S, T, ...[...feed.issues].sort((p, q) => reach(v, q) - reach(v, p)).slice(0, 6)].filter((x): x is Issue => !!x))
  const arts = new Set([...b.list.map((a) => a.i), ...[...show].flatMap((x) => x.a)])
  for (const a of b.list) { const x = v.issueOf.get(a.i); if (x) show.add(x) }
  return { ...feed, part: { n: feed.articles.length, only: b.only, brk: b.list.map((a) => a.i), split: S?.id, top: T?.id }, articles: feed.articles.filter((a) => arts.has(a.i)), issues: feed.issues.filter((x) => show.has(x)) }
}

/** 안드로이드 앱의 속보 알림이 15분마다 읽는 파일. 세 시간 안에 처음 나와 여덟 곳 넘게 다루고 두 곳 넘게 속보로 낸 것만, 많이 보도된 순서로 담는다. 매주 정해진 때 나오는 당첨 번호는 뺀다 */
export interface Alert { x: string; /** 이슈의 가장 담백한 편인 제목 */ t: string; b: string; d: number }
export function alerts(feed: Feed): Alert[] {
  const v = look(feed), S = new Map(sides(v).map((s) => [s.x.id, s]))
  return [...feed.issues].sort((p, q) => q.n - p.n).flatMap((x): Alert[] => {
    const A = x.a.map((i) => v.art.get(i)).filter((a): a is Article => !!a), d = Math.min(...A.map((a) => a.d)), s = S.get(x.id)
    if (x.n < 8 || feed.at - d > 3 * H || A.filter((a) => a.b).length < 2 || /로또|복권/.test(x.h)) return []
    const P = A.map((a) => a.p), w = oneWay(v, x), lean = s ? ` · 좌 ${-s.l.l!}%부터 우 ${s.r.l}%까지 갈렸어요` : w ? ` · ${w.n}곳 가운데 ${w.k}곳이 ${w.side === 'L' ? '좌' : '우'}편향으로 읽혀요` : ''
    return [{ x: x.id, t: x.h, b: `${x.n}곳 보도 · 프레이밍 ${Math.min(...P)}%부터 ${Math.max(...P)}%까지${lean}`, d }]
  }).slice(0, 12)
}
