import model from './model.json' with { type: 'json' }
import { CAT_LABEL, type Cat } from './lexicon.ts'
import { extract, grams, type Hit } from './features.ts'
import type { Kind } from './normalize.ts'

const M = model as unknown as { b: number; f: Record<string, number>; g: Record<string, number>; eval: Record<string, number> }
export const MODEL_EVAL = M.eval
/** 모델이 바뀌었는지 알아보는 값 */
export const MODEL_ID = `${M.b}/${Object.keys(M.g).length}/${Object.values(M.f).reduce((a, b) => a + b, 0).toFixed(2)}/${Object.values(M.g).reduce((a, b) => a + Math.abs(b), 0).toFixed(1)}`

export type ReasonKey = Cat | 'quote' | 'punct' | 'ngram' | 'plain'
export interface Reason { key: ReasonKey; points: number; name: string; desc: string; words: string[] }
export interface Result { pct: number; kind: Kind; breaking: boolean; exclusive: boolean; clean: string; hits: Hit[]; reasons: Reason[]; level: Level }
export type Level = 0 | 1 | 2 | 3
export const LEVELS = [
  { min: 0, name: '담백해요', short: '담백', desc: '사실 전달에 가까운 제목이에요.' },
  { min: 25, name: '살짝 얹었어요', short: '살짝', desc: '해석이나 강조가 조금 들어간 제목이에요.' },
  { min: 45, name: '꽤 얹었어요', short: '꽤', desc: '사실보다 해석이 먼저 읽히는 제목이에요.' },
  { min: 65, name: '많이 얹었어요', short: '많이', desc: '특정한 시선을 강하게 권하는 제목이에요.' },
] as const
export const levelOf = (p: number): Level => (p >= 65 ? 3 : p >= 45 ? 2 : p >= 25 ? 1 : 0)

const QK = new Set(['q', 'qStance', 'qBare', 'qStanceBare', 'qLoud', 'qShare', 'scare', 'q_weak', 'q_strong'])
const PK = new Set(['ask', 'askEnd', 'bang', 'trail', 'ellipsis'])

/** 표현이 여러 개 겹쳐도 99%로 몰리지 않게 높은 점수를 완만하게 누른다. research/train.py와 같은 식 */
const CAP = 60
export const squash = (x: number) => Math.min(97, Math.max(1, x > CAP ? CAP + (97 - CAP) * (1 - Math.exp(-(x - CAP) / (97 - CAP))) : x))

export function score(title: string): Result {
  const { parsed, hits, f } = extract(title)
  const part: Partial<Record<ReasonKey, number>> = {}
  let sum = M.b
  for (const [k, v] of Object.entries(f)) {
    const w = (M.f[k] ?? 0) * v
    if (!w) continue
    sum += w
    const key: ReasonKey = QK.has(k) ? 'quote' : PK.has(k) ? 'punct' : /_(strong|weak)$/.test(k) ? (k.split('_')[0] as Cat) : w < 0 ? 'plain' : 'ngram'
    part[key] = (part[key] ?? 0) + w
  }
  const gs = grams(parsed.clean)
  let g = 0
  for (const x of gs) g += M.g[x] ?? 0
  g /= Math.sqrt(Math.max(1, gs.length))
  sum += g
  part.ngram = (part.ngram ?? 0) + g
  const pct = Math.round(squash(sum))
  const reasons: Reason[] = []
  for (const [k, v] of Object.entries(part) as [ReasonKey, number][]) {
    if (Math.abs(v) < 1.5) continue
    const words = [...new Set(hits.filter((h) => h.cat === k).map((h) => h.text))]
    const L = k === 'plain' ? { name: '사실을 전하는 말', desc: '숫자나 발표처럼 확인할 수 있는 내용이 점수를 낮췄어요.' } : k === 'ngram' && v < 0 ? { name: '차분한 말투', desc: '비슷한 말투의 제목들이 대체로 담백했어요.' } : CAT_LABEL[k]
    reasons.push({ key: k, points: Math.round(v), name: L.name, desc: L.desc, words })
  }
  reasons.sort((a, b) => b.points - a.points)
  return { pct, kind: parsed.kind, breaking: parsed.breaking, exclusive: parsed.exclusive, clean: parsed.clean, hits, reasons, level: levelOf(pct) }
}
