import { useEffect, useMemo, useState } from 'react'
import { cut, parts, spans } from '../engine/explain.ts'
import { EVEN, leanPct, mask, mentions } from '../engine/lean.ts'
import { parseTitle } from '../engine/normalize.ts'
import { score } from '../engine/score.ts'
import { tiny, type Tiny, type TinyFile } from '../engine/tiny.ts'
import url from '../engine/tiny.json?url'
import type { Scored } from './parts.tsx'

type Model = { frame?: Tiny; lean?: Tiny }
let got: Promise<Model> | null = null, now: Model | null = null
const load = () => (got ??= fetch(url).then((r) => r.json() as Promise<{ frame?: TinyFile; lean?: TinyFile }>).then((f) => (now = { frame: f.frame && tiny(f.frame), lean: f.lean && tiny(f.lean) })).catch((e) => { got = null; throw e }))
const sig = (x: number) => 1 / (1 + Math.exp(-x))

/** 수집기의 큰 모델과 같은 방법으로 잰다: 프레이밍은 두 진영을 맞바꾼 제목과 평균을 내고, 좌우는 그 차이를 쓴다 */
function meter(m: Model) {
  const both = (t: string) => { const a = mask(t), b = mask(t, true); return { a, b, pol: a !== b } }
  return {
    pol: (t: string) => both(t).pol,
    frame: (t: string) => { const { a, b, pol } = both(t); return m.frame ? 100 * (pol ? (sig(m.frame(a)) + sig(m.frame(b))) / 2 : sig(m.frame(t))) : score(t).pct },
    lean: (t: string) => { const { a, b, pol } = both(t); return pol ? Math.tanh((m.lean!(a) - m.lean!(b)) / 2) : 0 },
  }
}
/** 점수만 먼저 잰다. 글자를 넣을 때마다 바로 바뀌어야 하므로 이유는 찾지 않고 wait로 알린다 */
export function quick(title: string, m: Model): Scored | undefined {
  const c = parseTitle(title).clean
  if (!m.lean || !c) return undefined
  const M = meter(m), out: Scored = { p: Math.min(97, Math.max(1, Math.round(M.frame(c)))), w: [] }
  if (M.pol(c)) out.l = leanPct(2 * M.lean(c))
  if (out.p >= 25 || Math.abs(out.l ?? 0) >= EVEN) out.wait = true
  return out
}
/** 낱말을 하나씩 빼고 다시 재어 이유를 찾는다. 화면이 멈추지 않게 한 낱말마다 쉬어 갈 수 있다 */
export function* reasons(title: string, m: Model, q: Scored): Generator<void, Scored> {
  const c = parseTitle(title).clean, M = meter(m), K = parts(c, mentions(c)), out: Scored = { p: q.p, l: q.l }, f: number[] = [], y: number[] = []
  const withF = !!m.frame && q.p >= 25, withL = q.l !== undefined && Math.abs(q.l) >= EVEN
  const f0 = withF ? M.frame(c) : 0, v0 = withL ? M.lean(c) : 0
  for (const w of K) { const t = cut(c, w); if (withF) f.push(f0 - M.frame(t)); if (withL) y.push(80 * Math.sign(v0) * (v0 - M.lean(t))); yield }
  if (withF) out.w = spans(c, K, f, 4)
  if (withL) { const v = spans(c, K, y, 6); if (v.length) out.y = v }
  return out
}

/** 사용자가 직접 넣은 제목을 잰다. 큰 언어 모델을 본떠 만든 작은 모델을 재보기 화면에서만 받고, 받지 못하면 낱말 엔진으로 잰다 */
export function useFine(title: string): { ready: boolean; fine?: Scored } {
  const [m, setM] = useState<Model | null>(now), [late, setLate] = useState(false), [why, setWhy] = useState<{ title: string; s: Scored } | null>(null)
  useEffect(() => { if (m) return; const t = setTimeout(() => setLate(true), 1500); load().then(setM, () => setLate(true)); return () => clearTimeout(t) }, [m])
  const fast = useMemo(() => (m && title ? quick(title, m) : undefined), [m, title])
  useEffect(() => {
    if (!m || !fast?.wait) return
    const g = reasons(title, m, fast); let t = 0
    const step = () => { const t0 = performance.now(); for (;;) { const r = g.next(); if (r.done) return setWhy({ title, s: r.value }); if (performance.now() - t0 > 10) break } t = window.setTimeout(step, 4) }
    t = window.setTimeout(step, 180)
    return () => clearTimeout(t)
  }, [m, title, fast])
  return m ? { ready: true, fine: why?.title === title ? why.s : fast } : { ready: late }
}
