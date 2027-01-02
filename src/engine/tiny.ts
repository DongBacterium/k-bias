/** research/tiny.py가 만든 아주 작은 글자 단위 신경망을 그대로 계산한다. 제목 하나에 몇 밀리초 걸린다 */
interface Q { shape: number[]; s: number[]; q: string }
export interface TinyFile { chars: string; w: Record<string, Q | number[]> }
type Mat = { d: Float32Array; shape: number[] }
const MAX = 72
export type Tiny = (text: string) => number
export function tiny(f: TinyFile): Tiny {
  const id = new Map([...f.chars].map((c, i) => [c, i + 2]))
  const mat = (k: string): Mat => {
    const { shape, s, q } = f.w[k] as Q, raw = atob(q), d = new Float32Array(raw.length), row = d.length / shape[0]
    for (let i = 0; i < d.length; i++) { const v = raw.charCodeAt(i); d[i] = (v > 127 ? v - 256 : v) * s[Math.floor(i / row)] }
    return { d, shape }
  }
  const E = mat('e.weight'), dim = E.shape[1]
  // 곱할 값이 나란히 놓이도록 [앞뒤 글자][나가는 값][들어오는 값] 차례로 바꿔 둔다. 휴대폰에서 두 배쯤 빨라진다
  const conv = (['a', 'b', 'c'] as const).map((key, n) => {
    const { d, shape: [h, inp, k] } = mat(`${key}.weight`), w = new Float32Array(d.length)
    for (let o = 0; o < h; o++) for (let i = 0; i < inp; i++) for (let j = 0; j < k; j++) w[(j * h + o) * inp + i] = d[(o * inp + i) * k + j]
    return { w, h, inp, k, b: f.w[`${key}.bias`] as number[], dil: 2 ** n, res: n > 0 }
  })
  const D = mat('d.weight'), db = f.w['d.bias'] as number[], O = mat('o.weight'), ob = f.w['o.bias'] as number[]
  return (text) => {
    const ids = [...text].slice(0, MAX).map((c) => id.get(c) ?? 1), n = ids.length
    if (!n) return 0
    let z = new Float32Array(n * dim), w = dim
    ids.forEach((x, t) => z.set(E.d.subarray(x * dim, (x + 1) * dim), t * dim))
    for (const c of conv) {
      const { w: W, h, inp, k } = c, y = new Float32Array(n * h)
      for (let t = 0; t < n; t++) {
        const at = t * h
        for (let o = 0; o < h; o++) y[at + o] = c.b[o]
        for (let j = 0; j < k; j++) {
          const s = t + (j - 1) * c.dil; if (s < 0 || s >= n) continue
          for (let o = 0, p = j * h * inp, r0 = s * w; o < h; o++) {
            let v0 = 0, v1 = 0, v2 = 0, v3 = 0, r = r0
            for (let i = 0; i < inp; i += 4, p += 4, r += 4) { v0 += W[p] * z[r]; v1 += W[p + 1] * z[r + 1]; v2 += W[p + 2] * z[r + 2]; v3 += W[p + 3] * z[r + 3] }
            y[at + o] += v0 + v1 + v2 + v3
          }
        }
        for (let o = 0; o < h; o++) y[at + o] = Math.max(0, y[at + o]) + (c.res ? z[t * w + o] : 0)
      }
      z = y; w = h
    }
    const v = new Float32Array(2 * w)
    for (let o = 0; o < w; o++) { let m = -Infinity, a = 0; for (let t = 0; t < n; t++) { const x = z[t * w + o]; if (x > m) m = x; a += x } v[o] = m; v[w + o] = a / n }
    let out = ob[0]
    for (let o = 0; o < D.shape[0]; o++) { let x = db[o]; for (let i = 0; i < v.length; i++) x += D.d[o * v.length + i] * v[i]; if (x > 0) out += O.d[o] * x }
    return out
  }
}
