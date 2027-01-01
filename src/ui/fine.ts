import { useEffect, useState } from 'react'
import { leanPct, mask } from '../engine/lean.ts'
import { parseTitle } from '../engine/normalize.ts'
import { score } from '../engine/score.ts'
import { tiny, type Tiny, type TinyFile } from '../engine/tiny.ts'
import url from '../engine/tiny.json?url'

export interface Fine { p: number; l?: number }
type Model = { frame?: Tiny; lean?: Tiny }
let got: Promise<Model> | null = null, now: Model | null = null
const load = () => (got ??= fetch(url).then((r) => r.json() as Promise<{ frame?: TinyFile; lean?: TinyFile }>).then((f) => (now = { frame: f.frame && tiny(f.frame), lean: f.lean && tiny(f.lean) })).catch((e) => { got = null; throw e }))

/** 사용자가 직접 넣은 제목을 잰다. 큰 언어 모델을 본떠 만든 작은 모델을 재보기 화면에서만 받고, 받지 못하면 낱말 엔진으로 잰다 */
export function useFine(title: string): { ready: boolean; fine?: Fine } {
  const [m, setM] = useState<Model | null>(now), [late, setLate] = useState(false)
  useEffect(() => { if (m) return; const t = setTimeout(() => setLate(true), 1500); load().then(setM, () => setLate(true)); return () => clearTimeout(t) }, [m])
  if (!m) return { ready: late }
  if (!title) return { ready: true }
  const t = parseTitle(title).clean, p = m.frame ? Math.min(97, Math.max(1, Math.round(100 / (1 + Math.exp(-m.frame(t)))))) : score(title).pct
  if (!m.lean) return { ready: true }
  const a = mask(title), b = mask(title, true)
  return { ready: true, fine: a === b ? { p } : { p, l: leanPct(2 * Math.tanh((m.lean(a) - m.lean(b)) / 2)) } }
}
