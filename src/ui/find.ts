import { full } from '../engine/cluster.ts'
import { parseTitle } from '../engine/normalize.ts'
import type { Article } from '../engine/types.ts'

/** 제목은 한자 한 글자로 줄여 쓰는 일이 많아, 풀어 쓴 말로도 찾는다(李 → 이재명, 美 → 미국) */
const wide = (s: string) => full(s).replace(/尹/g, '윤석열 ').replace(/張/g, '장동혁 ').replace(/吳/g, '오세훈 ')
const low = (s: string) => s.normalize('NFC').toLowerCase().replace(/\s+/g, '')
const text = new WeakMap<Article, [string, string]>()
const read = (a: Article) => { let t = text.get(a); if (!t) { const c = parseTitle(a.t).clean; text.set(a, t = [low(c), low(wide(c))]) } return t }

/** 낱말이 모두 들어 있는 제목. 낱말 순서와 띄어쓰기는 보지 않는다 */
export function find(list: Article[], q: string): Article[] {
  const W = q.split(/\s+/).filter(Boolean).slice(0, 6).map((w) => [low(w), low(wide(w))])
  return W.length ? list.filter((a) => { const [t, f] = read(a); return W.every(([w, x]) => t.includes(w) || f.includes(x)) }) : list
}
