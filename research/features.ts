/** 라벨 파일에서 특징을 뽑아 학습용 JSONL로 저장. node research/features.ts in.jsonl out.jsonl */
import { readFileSync, writeFileSync } from 'node:fs'
import { extract, grams } from '../src/engine/features.ts'
const [, , a, b] = process.argv
const rows = readFileSync(a, 'utf8').trim().split('\n').map((l) => JSON.parse(l))
writeFileSync(b, rows.map((r) => {
  const x = extract(r.title)
  return JSON.stringify({ id: r.id, title: r.title, clean: x.parsed.clean, kind: x.parsed.kind, level: r.level, f: x.f, g: grams(x.parsed.clean), hits: x.hits.map((h) => `${h.cat}:${h.text}`) })
}).join('\n'))
