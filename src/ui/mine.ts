import { useSyncExternalStore } from 'react'
import type { Article } from '../engine/types.ts'
import type { Seen } from './balance.ts'

/** 내가 눌러 본 제목. 이 기기에만 이레 동안 남기고 어디에도 보내지 않는다 */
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
