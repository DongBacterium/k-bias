/**
 * 큰 언어 모델(KLUE-RoBERTa를 추가 학습해 8비트로 줄인 것)로 점수를 낸다. 수집기에서만 쓰고 브라우저에는 싣지 않는다.
 * 모델 폴더가 없거나 읽지 못하면 null을 돌려주고, 수집기는 가벼운 엔진의 점수를 그대로 쓴다.
 */
import { createRequire } from 'node:module'
import { existsSync, readFileSync } from 'node:fs'
import { cpus } from 'node:os'
import { leanPct, mask, mentions } from '../src/engine/lean.ts'
import { cut, parts, spans, type Span } from '../src/engine/explain.ts'
import { parseTitle } from '../src/engine/normalize.ts'
import { MODEL_EVAL, score } from '../src/engine/score.ts'
import type { Evals } from '../src/engine/types.ts'
import json from './big.json' with { type: 'json' }

/** frame이 비어 있으면 프레이밍은 가벼운 엔진이 잰다 */
const cfg = json as { id: string; /** 여러 개면 평균을 쓴다 */ frame: string[]; lean: string[]; pad: number; eval?: Partial<Evals>; /** 어느 기계에서나 같은 값이 나오는지 확인하는 제목. collector/check.ts가 적는다 */ check?: { t: string; p: number; l: number | null }[] }

/** BERT 방식 토큰 나누기. 파이썬 쪽과 같은 번호가 나오는지 tests/big.test.ts에서 확인한다 */
export function tokenizer(vocab: string) {
  const id = new Map(vocab.split('\n').map((w, i) => [w, i])), unk = id.get('[UNK]')!, cls = id.get('[CLS]')!, sep = id.get('[SEP]')!
  const PUNCT = /([!-/:-@[-`{-~]|\p{P})/u, HAN = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]|[\u{20000}-\u{2fa1f}]/u
  return (text: string, max = 64): number[] => {
    const words: string[] = []; let w = ''
    const flush = () => { if (w) words.push(w); w = '' }
    for (const c of text) {
      if (/\s/u.test(c)) flush()
      else if (c === '\ufffd' || (/\p{C}/u.test(c))) continue
      else if (PUNCT.test(c) || HAN.test(c)) { flush(); words.push(c) } else w += c
    }
    flush()
    const out = [cls]
    for (const x of words) {
      const ch = [...x], got: number[] = []; let s = 0
      if (ch.length > 100) { out.push(unk); continue }
      while (s < ch.length) {
        let e = ch.length, k: number | undefined
        for (; e > s; e--) { k = id.get((s ? '##' : '') + ch.slice(s, e).join('')); if (k !== undefined) break }
        if (k === undefined) { got.length = 0; got.push(unk); break }
        got.push(k); s = e
      }
      out.push(...got)
    }
    return [...out.slice(0, max - 1), sep]
  }
}

export interface Big { id: string; eval: Evals; score(titles: string[]): Promise<{ p: number; l: number | null }[]>; /** 어느 말이 점수를 만들었는지: 그 말을 뺐을 때 내려가는 만큼 */ explain(titles: string[], got: { p: number; l: number | null }[]): Promise<{ w: Span[]; v: Span[] }[]> }
export async function loadBig(dir: string | undefined, check = true): Promise<Big | null> {
  if (!dir || !cfg.lean.length || ![...cfg.frame, ...cfg.lean, 'vocab.txt'].every((f) => existsSync(`${dir}/${f}`))) return null
  try {
    const ort = createRequire(`${dir}/`)('onnxruntime-node')
    const got = new Map<string, unknown>(), load = async (f: string) => { let s = got.get(f); if (!s) got.set(f, s = await ort.InferenceSession.create(`${dir}/${f}`, { intraOpNumThreads: 4 })); return s }
    for (const f of [...cfg.frame, ...cfg.lean]) await load(f)
    const enc = tokenizer(readFileSync(`${dir}/vocab.txt`, 'utf8'))
    const run = async (s: unknown, texts: string[]): Promise<number[]> => {
      const ids = texts.map((t) => enc(t)), order = ids.map((_, i) => i).sort((a, b) => ids[a].length - ids[b].length), out = new Array<number>(texts.length)
      for (let k = 0; k < order.length; k += 16) {
        const j = order.slice(k, k + 16), n = Math.max(...j.map((i) => ids[i].length)), a = new BigInt64Array(j.length * n).fill(BigInt(cfg.pad)), m = new BigInt64Array(j.length * n)
        j.forEach((i, r) => ids[i].forEach((x, c) => { a[r * n + c] = BigInt(x); m[r * n + c] = 1n }))
        const y = (await (s as { run(x: object): Promise<{ y: { data: Float32Array } }> }).run({ input_ids: new ort.Tensor('int64', a, [j.length, n]), attention_mask: new ort.Tensor('int64', m, [j.length, n]) })).y.data
        j.forEach((i, r) => { out[i] = y[r] })
      }
      return out
    }
    const big: Big = {
      id: cfg.id, eval: { frame: cfg.eval?.frame ?? MODEL_EVAL, lean: cfg.eval?.lean ?? {} },
      async score(titles) {
        const mean = async (files: string[], f: (s: unknown) => Promise<number[]>, n: number) => { const o = new Array<number>(n).fill(0); for (const x of files) { const y = await f(await load(x)); y.forEach((v, i) => { o[i] += v / files.length }) } return o }
        const C = titles.map((t) => parseTitle(t).clean), A = titles.map((t) => mask(t)), B = titles.map((t) => mask(t, true)), pol = titles.flatMap((_, i) => (A[i] === B[i] ? [] : [i]))
        // 정치 제목은 두 진영을 맞바꾼 제목과 평균을 내서, 같은 표현이면 어느 쪽 이야기든 프레이밍 %가 같다
        const X = [...C.map((c, i) => (A[i] === B[i] ? c : A[i])), ...pol.map((i) => B[i])], sig = (x: number) => 1 / (1 + Math.exp(-x))
        const P = cfg.frame.length ? (await mean(cfg.frame, async (s) => { const y = (await run(s, X)).map(sig); pol.forEach((i, k) => { y[i] = (y[i] + y[C.length + k]) / 2 }); return y.slice(0, C.length) }, C.length)).map((x) => Math.min(97, Math.max(1, Math.round(100 * x)))) : titles.map((t) => score(t).pct)
        // 두 진영을 맞바꾼 제목과의 차이만 쓰므로 좌우가 정확히 대칭이다
        const V = await mean(cfg.lean, async (s) => { const a = await run(s, pol.map((i) => A[i])), b = await run(s, pol.map((i) => B[i])); return a.map((x, k) => Math.tanh((x - b[k]) / 2)) }, pol.length)
        const L = new Map(pol.map((i, k) => [i, leanPct(2 * V[k])]))
        return titles.map((_, i) => ({ p: P[i], l: L.get(i) ?? null }))
      },
      async explain(titles, got) {
        // 어절을 하나씩 뺀 제목을 다시 재서, 점수가 많이 내려가는 말을 찾는다. 빠르게 하려고 모델은 하나씩만 쓴다
        const C = titles.map((t) => parseTitle(t).clean), K = C.map((c) => parts(c, mentions(c))), sig = (x: number) => 1 / (1 + Math.exp(-x))
        const res = titles.map(() => ({ w: [] as Span[], v: [] as Span[] }))
        const fi = titles.flatMap((_, i) => (cfg.frame.length && got[i].p >= 25 && K[i].length ? [i] : [])), fs = fi.flatMap((i) => [C[i], ...K[i].map((w) => cut(C[i], w))])
        const fy = fs.length ? (await run(await load(cfg.frame.at(-1)!), fs)).map(sig) : []; let q = 0
        for (const i of fi) { const base = fy[q++]; res[i].w = spans(C[i], K[i], K[i].map(() => 100 * (base - fy[q++])), 4) }
        const li = titles.flatMap((_, i) => (Math.abs(got[i].l ?? 0) >= 20 && K[i].length ? [i] : [])), ls = li.flatMap((i) => [C[i], ...K[i].map((w) => cut(C[i], w))].flatMap((t) => [mask(t), mask(t, true)]))
        const ly = ls.length ? await run(await load(cfg.lean.at(-1)!), ls) : []; q = 0
        const val = () => { const x = Math.tanh((ly[q] - ly[q + 1]) / 2); q += 2; return 80 * x }
        for (const i of li) { const base = val(), s = Math.sign(got[i].l!); res[i].v = spans(C[i], K[i], K[i].map(() => s * (base - val())), 6) }
        return res
      },
    }
    // 8비트 계산은 CPU 기종에 따라 넘쳐서 잘릴 수 있다. 답을 아는 제목부터 재 보고, 값이 다르면 이 기계에서는 쓰지 않는다
    if (check && cfg.check?.length) {
      const y = await big.score(cfg.check.map((c) => c.t)), off = cfg.check.filter((c, i) => Math.abs(c.p - y[i].p) > 4 || Math.abs((c.l ?? 0) - (y[i].l ?? 0)) > 8)
      console.log(`CPU ${cpus()[0]?.model}: 확인 제목 ${cfg.check.length}개 중 ${off.length}개 어긋남`)
      if (off.length) { console.warn('이 기계에서는 큰 모델의 값이 달라서 쓰지 않아요'); return null }
    }
    return big
  } catch (e) { console.warn('큰 모델을 읽지 못해 가벼운 엔진을 써요:', String(e).slice(0, 200)); return null }
}
