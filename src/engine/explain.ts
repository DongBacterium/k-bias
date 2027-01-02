/**
 * 어느 말이 점수를 만들었는지 찾는다. 말을 하나씩 뺀 제목을 다시 재서, 빼면 점수가 많이 내려가는 말을 고른다.
 * 수집기는 큰 언어 모델로, 재보기 화면은 작은 모델로 같은 방법을 쓴다.
 */
/** [시작, 끝, %p] 정리된 제목(parseTitle().clean) 기준 */
export type Span = [number, number, number]
const EDGE = /^["'(\[<·,.]+|["')\]>·,.]+$/g
export function wordsOf(c: string): [number, number][] {
  return [...c.matchAll(/[^\s…]+/g)].flatMap((m): [number, number][] => {
    const s = m[0].match(/^["'(\[<·,.]+/)?.[0].length ?? 0, t = m[0].replace(EDGE, '')
    return t ? [[m.index + s, m.index + s + t.length]] : []
  })
}
/** 뜻을 싣지 않는 말은 이유로 보여 주지 않는다 */
const PLAIN = /^(\d+\S{0,3}|만에|뒤에|앞에|예고에|언급에|소식에|위해|대해|두고|앞두고|향해|대신|이번엔?|오늘|하루|첫날|새해|새해부터|신년|때|것|글|뒤|중|안|다시|까지)$/
export const cut = (c: string, [a, b]: readonly [number, number]) => (c.slice(0, a) + c.slice(b)).replace(/\s+/g, ' ').trim()
/** drop[k]는 k번째 말을 뺐을 때 내려간 %p. 큰 것 네 개까지 고르고 붙어 있는 말은 합친다 */
export function spans(c: string, words: [number, number][], drop: number[], min: number): Span[] {
  const max = Math.max(...drop), keep = drop.map((x, k) => ({ x: PLAIN.test(c.slice(...words[k])) ? 0 : x, k })).filter((z) => z.x >= Math.max(min, max * 0.3)).sort((a, b) => b.x - a.x).slice(0, 4).sort((a, b) => a.k - b.k), out: Span[] = []
  let last = -9
  for (const { x, k } of keep) { const [a, b] = words[k], z = out.at(-1); if (z && k === last + 1 && !/…/.test(c.slice(z[1], a))) { z[1] = b; z[2] = Math.round(z[2] + x) } else out.push([a, b, Math.round(x)]); last = k }
  return out
}
