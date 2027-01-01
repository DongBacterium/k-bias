import { animate, motion, useReducedMotion, type HTMLMotionProps } from 'motion/react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { levelOf, LEVELS, score } from '../engine/score.ts'
import { extract } from '../engine/features.ts'
import { ago, isNative, type View } from './data.ts'
import type { Article, Issue } from '../engine/types.ts'
import { dots } from './data.ts'
import { go } from './router.ts'

type Hap = { impact?: (o: { style: string }) => Promise<void>; selectionChanged?: () => Promise<void> }
/** 누를 때 아주 짧게 울린다. 앱은 기기의 햅틱을, 웹은 진동을 쓴다 */
export function haptic(style: 'light' | 'medium' = 'light') {
  const h = (globalThis as { Capacitor?: { Plugins?: { Haptics?: Hap } } }).Capacitor?.Plugins?.Haptics
  if (isNative && h?.impact) h.impact({ style: style === 'light' ? 'LIGHT' : 'MEDIUM' }).catch(() => {})
  else navigator.vibrate?.(style === 'light' ? 6 : 12)
}
export const SPRING = { type: 'spring', stiffness: 520, damping: 34, mass: 0.8 } as const
export const PUSH = { type: 'spring', stiffness: 360, damping: 38, mass: 0.9 } as const

export function Tap({ scale = 0.97, onClick, className = '', children, ...p }: HTMLMotionProps<'button'> & { scale?: number }) {
  return (
    <motion.button type="button" className={`tap ${className}`} whileTap={{ scale }} transition={SPRING} onTapStart={() => haptic()} onClick={onClick} {...p}>
      {children}
    </motion.button>
  )
}

export function Count({ to, className }: { to: number; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null), prev = useRef(0), still = useReducedMotion()
  useEffect(() => {
    const el = ref.current; if (!el) return
    if (still) { el.textContent = String(to); prev.current = to; return }
    const c = animate(prev.current, to, { type: 'spring', stiffness: 120, damping: 22, onUpdate: (x) => { el.textContent = String(Math.round(x)) } })
    prev.current = to
    return () => { c.stop(); el.textContent = String(to) }
  }, [to, still])
  return <span className={className} ref={ref}>{to}</span>
}

/** '35%로'가 %와 조사 사이에서 줄이 나뉘지 않게 한다 */
export const glue = (s: string) => s.replace(/([%)\]'"’”])(?=[가-힣])/g, '$1\u2060')

/** 점수에 영향을 준 표현에 형광펜을 긋는다 */
export function Marked({ title, strong = true }: { title: string; strong?: boolean }) {
  const seg = useMemo(() => {
    const { parsed, hits } = extract(title)
    const t = parsed.clean, out: { s: string; k: 0 | 1 | 2 }[] = []
    const lv = new Uint8Array(t.length)
    for (const h of hits) {
      if (h.cat === 'quote' || h.cat === 'punct') continue
      for (let i = h.start; i < h.end; i++) lv[i] = Math.max(lv[i], h.level === 'strong' ? 2 : 1)
    }
    for (let i = 0; i < t.length;) { let j = i; while (j < t.length && lv[j] === lv[i]) j++; out.push({ s: t.slice(i, j), k: lv[i] as 0 | 1 | 2 }); i = j }
    return out
  }, [title])
  return <>{seg.map((x, i) => (x.k && strong ? <mark key={i} className={`m${x.k}`}>{glue(x.s)}</mark> : <span key={i}>{glue(x.s)}</span>))}</>
}

export function Pct({ p, size = 'm' }: { p: number; size?: 's' | 'm' }) {
  return <span className={`pct ${size}`} aria-label={`프레이밍 ${p}퍼센트, ${LEVELS[levelOf(p)].short}`}><i className={`sw l${levelOf(p)}`} />{p}<small>%</small></span>
}

/** 언론사별 점 그림. 겹치는 점은 위로 쌓는다 */
export function Strip({ items, names, big = false, sel, onSel }: { items: { o: string; p: number }[]; names: (o: string) => string; big?: boolean; sel?: string | null; onSel?: (o: string) => void }) {
  const step = big ? 5 : 4
  const pos = useMemo(() => { const c = new Map<number, number>(); return items.map((x) => { const b = Math.round(x.p / step); const k = c.get(b) ?? 0; c.set(b, k + 1); return { ...x, x: Math.min(98, Math.max(2, b * step)), y: k } }) }, [items, step])
  const top = Math.max(0, ...pos.map((x) => x.y)), d = big ? 16 : 9
  const cur = pos.find((x) => x.o === sel)
  return (
    <div className={`strip ${big ? 'big' : ''}`} style={{ paddingTop: big ? Math.max(56, top * (d + 2) + 46) : Math.min(3, top) * (d + 1) }} role={big ? 'group' : 'img'} aria-label={`언론사별 프레이밍: ${items.map((x) => `${names(x.o)} ${x.p}%`).join(', ')}`}>
      <div className="axis" />
      {pos.map((x, i) => {
        const st = { left: `${x.x}%`, bottom: (big ? 0 : 0) + Math.min(big ? 9 : 3, x.y) * (d + (big ? 2 : 1)) }
        const c = `dot l${levelOf(x.p)} ${sel === x.o ? 'on' : ''}`
        return big
          ? <motion.button key={x.o} type="button" className={c} style={st} initial={{ scale: 0 }} animate={{ scale: sel === x.o ? 1.25 : 1 }} transition={{ ...SPRING, delay: sel ? 0 : i * 0.025 }} onClick={() => { haptic(); onSel?.(x.o) }} onPointerEnter={(e) => { if (e.pointerType === 'mouse') onSel?.(x.o) }} aria-label={`${names(x.o)} ${x.p}%`} />
          : <i key={x.o} className={c} style={st} />
      })}
      {big && cur && <motion.div layout="position" className="tip" style={{ left: `${Math.min(82, Math.max(18, cur.x))}%` }} transition={SPRING}>{names(cur.o)} <b>{cur.p}%</b></motion.div>}
      {big && <div className="ends"><span>담백해요</span><span>많이 얹었어요</span></div>}
    </div>
  )
}

export function IssueRow({ v, x, i = 0 }: { v: View; x: Issue; i?: number }) {
  const d = useMemo(() => dots(v, x), [v, x])
  return (
    <Tap scale={0.98} className="row issue" onClick={() => go(`/issue/${x.id}`)} style={{ ['--i' as string]: i }}>
      <span className="body">
        <span className="ttl">{glue(x.h)}</span>
        <Strip items={d} names={(o) => v.feed.outlets[o]?.name ?? o} />
        <span className="meta">{x.n}곳 보도<i />{ago(x.d)}{x.hi - x.lo >= 30 && <><i /><b>{x.hi - x.lo}%p 갈림</b></>}</span>
      </span>
      <Pct p={x.md} />
    </Tap>
  )
}

export function ArticleRow({ v, a, showOutlet = true }: { v: View; a: Article; showOutlet?: boolean }) {
  return (
    <Tap scale={0.98} className="row art" onClick={() => go(`/a/${a.i}`, true)}>
      <span className="body">
        <span className="ttl"><Marked title={a.t} /></span>
        <span className="meta">{a.b && <b className="brk">속보</b>}{a.k && <b>의견 글</b>}{showOutlet && <>{v.feed.outlets[a.o]?.name}<i /></>}{ago(a.d)}</span>
      </span>
      <Pct p={a.p} />
    </Tap>
  )
}

export function Seg<T extends string>({ id, value, onChange, items }: { id: string; value: T; onChange: (v: T) => void; items: readonly (readonly [T, string])[] }) {
  return (
    <div className="seg" role="tablist">
      {items.map(([k, n]) => (
        <button key={k} type="button" role="tab" aria-selected={k === value} onClick={() => { haptic(); onChange(k) }}>
          {k === value && <motion.span layoutId={`seg-${id}`} className="thumb" transition={SPRING} />}
          <span>{n}</span>
        </button>
      ))}
    </div>
  )
}
export function Chips<T extends string>({ id, value, onChange, items }: { id: string; value: T; onChange: (v: T) => void; items: readonly (readonly [T, string])[] }) {
  return (
    <div className="chips" role="tablist">
      {items.map(([k, n]) => (
        <motion.button key={k || 'all'} type="button" role="tab" aria-selected={k === value} whileTap={{ scale: 0.94 }} transition={SPRING} onClick={() => { haptic(); onChange(k) }}>
          {k === value && <motion.span layoutId={`chip-${id}`} className="thumb" transition={SPRING} />}
          <span>{n}</span>
        </motion.button>
      ))}
    </div>
  )
}

/** 점수와 이유. 기사 창과 재보기 화면이 함께 쓴다 */
export function Breakdown({ title, children }: { title: string; children?: ReactNode }) {
  const r = useMemo(() => score(title), [title])
  const L = LEVELS[r.level], max = Math.max(12, ...r.reasons.map((x) => Math.abs(x.points)))
  return (
    <>
      <div className="hero-pct"><div className="n"><Count to={r.pct} /><small>%</small></div><div><b>{L.name}</b><p>{L.desc}</p></div></div>
      <div className="gauge" aria-hidden><motion.i className={`l${r.level}`} initial={false} animate={{ width: `${r.pct}%` }} transition={{ type: 'spring', stiffness: 120, damping: 20 }} />{[25, 45, 65].map((x) => <em key={x} style={{ left: `${x}%` }} />)}</div>
      <p className="quoted"><Marked title={title} /></p>
      {children}
      <h3>왜 {r.pct}%인가요?</h3>
      {r.reasons.length ? <ul className="why">{r.reasons.map((x) => (
        <li key={x.key}>
          <div><b>{x.name}</b><span>{x.points > 0 ? '+' : '−'}{Math.abs(x.points)}</span></div>
          <div className="bar"><motion.i className={x.points > 0 ? 'up' : 'dn'} initial={{ width: 0 }} animate={{ width: `${(Math.abs(x.points) / max) * 100}%` }} transition={{ type: 'spring', stiffness: 140, damping: 22 }} /></div>
          <p>{x.words.length > 0 && x.key !== 'quote' && <>{x.words.slice(0, 4).map((w) => <mark key={w} className="m1">{w}</mark>)} </>}{x.desc}</p>
        </li>))}</ul> : <p className="dim">점수를 크게 움직인 표현이 없어요.</p>}
    </>
  )
}

export function useTick(ms = 30e3) { const [, f] = useState(0); useEffect(() => { const t = setInterval(() => f((x) => x + 1), ms); return () => clearInterval(t) }, [ms]) }

const I = (d: ReactNode, f?: boolean) => <svg viewBox="0 0 24 24" width="24" height="24" fill={f ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{d}</svg>
export const Icon = {
  home: (on: boolean) => I(<path d="M4 10.6 12 4l8 6.6V19a1.4 1.4 0 0 1-1.4 1.4H5.4A1.4 1.4 0 0 1 4 19z" />, on),
  news: (on: boolean) => I(on ? <path d="M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zm3 4.6h8M8 12h8m-8 3.4h5" style={{ stroke: 'var(--card)', fill: 'currentColor' }} /> : <path d="M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zm3 4.6h8M8 12h8m-8 3.4h5" />),
  check: (on: boolean) => I(<><path d="M3.5 15.6a8.5 8.5 0 0 1 17 0" fill="none" strokeWidth={on ? 2.8 : 1.9} /><path d="m12 15.4 3.6-5" strokeWidth={on ? 2.8 : 1.9} /><circle cx="12" cy="15.8" r="1.5" fill="currentColor" /></>),
  outlet: (on: boolean) => I(<><rect x="4" y="12" width="3.6" height="8" rx="1" /><rect x="10.2" y="4" width="3.6" height="16" rx="1" /><rect x="16.4" y="8.4" width="3.6" height="11.6" rx="1" /></>, on),
  phone: I(<><rect x="7" y="3" width="10" height="18" rx="2.6" /><path d="M11 18h2" /></>), back: I(<path d="M15 5 8 12l7 7" />), info: I(<><circle cx="12" cy="12" r="8.6" /><path d="M12 11.2v4.9M12 7.9v.1" /></>), share: I(<path d="M12 15V4m0 0L8 7.8M12 4l4 3.8M5.5 12.5V19a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1v-6.5" />), x: I(<path d="m6.5 6.5 11 11m0-11-11 11" />), out: I(<path d="M8 16 16.5 7.5M9.5 7.5h7v7" />),
}
