import { useSyncExternalStore } from 'react'
import { EVEN, sideOf } from '../engine/lean.ts'
import type { Article } from '../engine/types.ts'

/** 내가 눌러 본 제목. 이 기기에만 이레 동안 남기고 어디에도 보내지 않는다 */
export interface Seen { i: string; o: string; p: number; l?: number; /** 본 시각 */ d: number }
const KEY = 'kb-seen', WEEK = 7 * 24 * 3600e3, MAX = 400
/** 이만큼은 봐야 어느 쪽이 많은지 말한다 */
export const MIN_SEEN = 5
const fit = (s: Seen[], now = Date.now()) => s.filter((x) => now - x.d < WEEK).slice(0, MAX)
const load = (): Seen[] => { try { const x = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(x) ? fit(x) : [] } catch { return [] } }
let st: Seen[] = load()
const subs = new Set<() => void>()
const set = (s: Seen[]) => { st = s; try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* 저장하지 못해도 이번에는 보여 준다 */ } subs.forEach((f) => f()) }
export const saw = (a: Article) => set(fit([{ i: a.i, o: a.o, p: a.p, ...(a.l === undefined ? {} : { l: a.l }), d: Date.now() }, ...st.filter((x) => x.i !== a.i)]))
export const forget = () => set([])
export const useSeen = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => st)

export interface Mine { pol: (Seen & { l: number })[]; n: Record<'L' | 'M' | 'R', number>; /** 많이 본 쪽. 고르면 M */ side: 'L' | 'M' | 'R' }
export function mine(s: Seen[]): Mine {
  const pol = s.filter((x): x is Seen & { l: number } => x.l !== undefined), n = { L: 0, M: 0, R: 0 }
  for (const x of pol) n[sideOf(x.l)]++
  const both = n.L + n.R, side = both >= 3 && Math.max(n.L, n.R) / both >= 0.65 ? (n.L > n.R ? 'L' : 'R') : 'M'
  return { pol, n, side }
}
/** 덜 본 쪽 제목. 내가 이미 본 이슈의 다른 제목을 먼저 권하고, 한 이슈와 한 언론사가 되풀이되지 않게 한다 */
export function others(all: Article[], s: Seen[], side: Mine['side'], issue: (i: string) => string | undefined, now: number): Article[] {
  const seen = new Set(s.map((x) => x.i)), mineIssue = new Set(s.map((x) => issue(x.i)).filter(Boolean)), used = new Set<string>(), by = new Map<string, number>(), out: Article[] = []
  const fits = (a: Article) => a.l !== undefined && !a.k && !seen.has(a.i) && now - a.d < 36 * 3600e3 && (side === 'M' ? Math.abs(a.l) < EVEN && a.p < 25 : side === 'L' ? a.l >= EVEN : a.l <= -EVEN)
  // 표현이 센 제목보다 담백한 제목을 먼저 권한다
  const cost = (a: Article) => a.p + (now - a.d) / 3600e3 - (mineIssue.has(issue(a.i)) ? 40 : 0)
  for (const a of all.filter(fits).sort((x, y) => cost(x) - cost(y))) {
    const k = issue(a.i) ?? a.i; if (used.has(k) || (by.get(a.o) ?? 0) >= 1) continue
    used.add(k); by.set(a.o, 1); out.push(a); if (out.length === 5) break
  }
  return out
}
