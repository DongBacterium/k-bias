/**
 * 어느 말이 점수를 만들었는지 찾는다. 말을 하나씩 뺀 제목을 다시 재서, 빼면 점수가 많이 내려가는 말을 고른다.
 * 수집기는 큰 언어 모델로, 재보기 화면은 작은 모델로 같은 방법을 쓴다.
 */
/** [시작, 끝, %p] 정리된 제목(parseTitle().clean) 기준 */
export type Span = [number, number, number]
const EDGE = /^["'(\[<·,.]+|["')\]>·,.]+$/g
function wordsOf(c: string): [number, number][] {
  return [...c.matchAll(/[^\s…]+/g)].flatMap((m): [number, number][] => {
    const s = m[0].match(/^["'(\[<·,.]+/)?.[0].length ?? 0, t = m[0].replace(EDGE, '')
    return t ? [[m.index + s, m.index + s + t.length]] : []
  })
}
/** 뜻을 싣지 않는 말은 혼자서는 이유로 보여 주지 않는다 */
const PLAIN = /^(\d+\S{0,3}|만에|뒤에|앞에|이건|이어|이번엔?|예고에|언급에|소식에|신년사에|움직임에|위해|대해|두고|앞두고|향해|대신|오늘|하루|첫날|첫날부터|새해|새해부터|신년|때|것|글|뒤|중|안|더|또|왜|다시|까지|없는|있는|하는|된|한|與野|여야|AI에|일)$/
const LEADERS = /^(트럼프|바이든|시진핑|푸틴|김정은|젤렌스키|네타냐후|하메네이|다카이치|마두로|마차도|머스크)/
/** 빼 볼 후보: 낱말 하나하나와 나란한 두 낱말. 사람이나 정당 이름은 이유로 들지 않는다 */
export function parts(c: string, names: { start: number; end: number }[] = []): [number, number][] {
  const W = wordsOf(c), name = ([a, b]: [number, number]) => LEADERS.test(c.slice(a, b)) || names.some((m) => m.start < b && m.end > a && m.end - m.start >= (b - a) * 0.5)
  if (W.length < 3) return []
  const one = W.filter((w) => !name(w) && !PLAIN.test(c.slice(...w))), two = W.slice(1).flatMap((w, i): [number, number][] => (name(w) || name(W[i]) || /[^\s]/.test(c.slice(W[i][1], w[0])) ? [] : [[W[i][0], w[1]]]))
  return [...one, ...two]
}
export const cut = (c: string, [a, b]: readonly [number, number]) => (c.slice(0, a) + c.slice(b)).replace(/\s+/g, ' ').trim()
/** drop[k]는 k번째 후보를 뺐을 때 내려간 %p. 크게 내려가는 것부터 겹치지 않게 세 개까지 고른다 */
export function spans(c: string, parts: [number, number][], drop: number[], min: number): Span[] {
  // 두 낱말 묶음은 한 낱말보다 확실히 더 내려갈 때만 고른다
  const Q = parts.map(([a, b], k) => ({ a, b, x: drop[k], v: drop[k] * (/\s/.test(c.slice(a, b)) ? 0.8 : 1) })).sort((p, q) => q.v - p.v), out: Span[] = []
  for (const { a, b, x } of Q) if (out.length < 3 && x >= Math.max(min, (out[0]?.[2] ?? 0) * 0.3) && !out.some(([s, e]) => a < e && b > s)) out.push([a, b, Math.round(x)])
  return out.sort((p, q) => p[0] - q[0])
}
