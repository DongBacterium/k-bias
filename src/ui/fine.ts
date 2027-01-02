import { useEffect, useMemo, useState } from 'react'
import { cut, spans, wordsOf } from '../engine/explain.ts'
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
export function measure(title: string, m: Model): Scored | undefined {
  const c = parseTitle(title).clean
  if (!m.lean || !c) return undefined
  const both = (t: string) => { const a = mask(t), b = mask(t, true); return { a, b, pol: a !== b } }
  const frame = (t: string) => { const { a, b, pol } = both(t); return m.frame ? 100 * (pol ? (sig(m.frame(a)) + sig(m.frame(b))) / 2 : sig(m.frame(t))) : score(t).pct }
  const lean = (t: string) => { const { a, b, pol } = both(t); return pol ? Math.tanh((m.lean!(a) - m.lean!(b)) / 2) : 0 }
  const f = frame(c), v = lean(c), pol = both(c).pol, out: Scored = { p: Math.min(97, Math.max(1, Math.round(f))) }
  if (pol) out.l = leanPct(2 * v)
  const W = wordsOf(c), M = mentions(c), name = ([a, b]: [number, number]) => M.some((x) => x.start < b && x.end > a && x.end - x.start >= (b - a) * 0.5)
  if (m.frame && out.p >= 25 && W.length > 2) out.w = spans(c, W, W.map((w) => (name(w) ? 0 : f - frame(cut(c, w)))), 4)
  if (out.l !== undefined && Math.abs(out.l) >= EVEN && W.length > 2) { const s = Math.sign(v), y = spans(c, W, W.map((w) => (name(w) ? 0 : 80 * s * (v - lean(cut(c, w))))), 6); if (y.length) out.y = y }
  return out
}

/** 사용자가 직접 넣은 제목을 잰다. 큰 언어 모델을 본떠 만든 작은 모델을 재보기 화면에서만 받고, 받지 못하면 낱말 엔진으로 잰다 */
export function useFine(title: string): { ready: boolean; fine?: Scored } {
  const [m, setM] = useState<Model | null>(now), [late, setLate] = useState(false)
  useEffect(() => { if (m) return; const t = setTimeout(() => setLate(true), 1500); load().then(setM, () => setLate(true)); return () => clearTimeout(t) }, [m])
  const fine = useMemo(() => (m && title ? measure(title, m) : undefined), [m, title])
  return m ? { ready: true, fine } : { ready: late }
}
