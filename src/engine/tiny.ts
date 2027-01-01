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
  const conv = (['a', 'b', 'c'] as const).map((k, i) => ({ w: mat(`${k}.weight`), b: f.w[`${k}.bias`] as number[], dil: 2 ** i, res: i > 0 }))
  const D = mat('d.weight'), db = f.w['d.bias'] as number[], O = mat('o.weight'), ob = f.w['o.bias'] as number[]
  return (text) => {
    const ids = [...text].slice(0, MAX).map((c) => id.get(c) ?? 1), n = ids.length
    if (!n) return 0
    let z = new Float32Array(n * dim), w = dim
    ids.forEach((x, t) => z.set(E.d.subarray(x * dim, (x + 1) * dim), t * dim))
    for (const c of conv) {
      const [h, inp, k] = c.w.shape, y = new Float32Array(n * h)
      for (let t = 0; t < n; t++) for (let o = 0; o < h; o++) {
        let v = c.b[o]
        for (let j = 0; j < k; j++) { const s = t + (j - 1) * c.dil; if (s < 0 || s >= n) continue; for (let i = 0, p = (o * inp) * k + j, r = s * w; i < inp; i++, p += k, r++) v += c.w.d[p] * z[r] }
        y[t * h + o] = Math.max(0, v) + (c.res ? z[t * w + o] : 0)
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
