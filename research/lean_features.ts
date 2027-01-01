/** 좌우 기울기 학습용 특징 뽑기. node research/lean_features.ts in.jsonl out.jsonl */
import { readFileSync, writeFileSync } from 'node:fs'
import { leanFeatures, mask } from '../src/engine/lean.ts'
const [, , a, b] = process.argv
writeFileSync(b, readFileSync(a, 'utf8').trim().split('\n').map((l) => { const r = JSON.parse(l), x = leanFeatures(r.title); return JSON.stringify({ title: r.title, clean: x.clean, lean: r.lean, n: x.m.length, a: mask(r.title), b: mask(r.title, true), f: x.f }) }).join('\n'))
