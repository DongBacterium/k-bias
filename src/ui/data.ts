import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { look, type Look } from '../engine/front.ts'
import type { Article, Daily, Feed, Issue } from '../engine/types.ts'

const SITE = 'https://dongbacterium.github.io/k-bias/'
export const isNative = !!(globalThis as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()
const base = isNative ? SITE : './'
export const shareBase = isNative || /localhost|127\.0/.test(location.hostname) ? SITE : location.origin + location.pathname

interface S { feed: Feed | null; daily: Daily | null; next: Feed | null; err: boolean; busy: boolean }
let st: S = { feed: null, daily: null, next: null, err: false, busy: false }
const subs = new Set<() => void>()
const set = (p: Partial<S>) => { st = { ...st, ...p }; subs.forEach((f) => f()) }
const get = async <T,>(f: string) => { const r = await fetch(`${base}data/${f}?t=${Math.floor(Date.now() / 30e3)}`, { cache: 'no-cache' }); if (!r.ok) throw new Error(String(r.status)); return (await r.json()) as T }

/** index.html이 화면 코드보다 먼저 받기 시작한 작은 피드 */
const early = async () => { const w = globalThis as { __first?: Promise<Feed | null> }, p = w.__first ?? get<Feed>('first.json').catch(() => null); delete w.__first; const f = await p; return f?.part ? f : null }

/** 사용자가 보고 있을 때는 바로 바꾸지 않고 '새 기사' 알림으로 먼저 알려 준다 */
export async function refresh(now = false) {
  if (st.busy) return
  set({ busy: true })
  try {
    // 처음 열 때는 첫 화면에 필요한 것만 담은 작은 파일부터 그린다
    if (!st.feed) { const f = await early(); if (f && !st.feed) set({ feed: f, err: false }) }
    const feed = await get<Feed>('feed.json')
    if (!st.feed || st.feed.part || now) set({ feed, next: null, err: false })
    else if (feed.at > st.feed.at) set({ next: feed, err: false })
    else set({ err: false })
    if (!st.daily || now) get<Daily>('daily.json').then((daily) => set({ daily })).catch(() => {})
  } catch { set({ err: true }) } finally { set({ busy: false }) }
}
export const applyNext = () => { if (st.next) set({ feed: st.next, next: null }) }
export const useStore = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => st)

export function usePolling() {
  useEffect(() => {
    refresh()
    const t = setInterval(() => { if (!document.hidden) refresh() }, 60e3)
    const v = () => { if (!document.hidden) refresh() }
    document.addEventListener('visibilitychange', v)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', v) }
  }, [])
}

export interface View extends Look { issue: Map<string, Issue> }
export function useView(): View | null {
  const { feed } = useStore()
  return useMemo(() => (feed ? { ...look(feed), issue: new Map(feed.issues.map((x) => [x.id, x])) } : null), [feed])
}

export const SECTIONS = [['', '전체'], ['politics', '정치'], ['economy', '경제'], ['society', '사회'], ['world', '국제']] as const
export function ago(d: number, now = Date.now()) {
  const m = Math.round((now - d) / 60e3)
  if (m < 1) return '방금'
  if (m < 60) return `${m}분 전`
  if (m < 60 * 24) return `${Math.floor(m / 60)}시간 전`
  return `${Math.floor(m / 1440)}일 전`
}
/** 이슈 안에서 언론사마다 좌우 기울기 하나씩. 정치 제목이 없는 곳은 뺀다 */
export function tilts(v: View, x: Issue) {
  const by = new Map<string, number[]>()
  for (const i of x.a) { const a = v.art.get(i); if (a?.l !== undefined) by.set(a.o, [...(by.get(a.o) ?? []), a.l]) }
  return [...by].map(([o, s]) => { s.sort((a, b) => a - b); const m = s.length >> 1; return { o, n: s.length, p: s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2) } }).sort((a, b) => a.p - b.p)
}
/** 이슈 안에서 언론사마다 점 하나: 그 언론사 기사들의 가운데 값 */
export function dots(v: View, x: Issue) {
  const by = new Map<string, Article[]>()
  for (const i of x.a) { const a = v.art.get(i); if (a) by.set(a.o, [...(by.get(a.o) ?? []), a]) }
  return [...by].map(([o, l]) => { const s = l.map((a) => a.p).sort((a, b) => a - b); const m = s.length >> 1; return { o, n: s.length, p: s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2) } }).sort((a, b) => a.p - b.p)
}
