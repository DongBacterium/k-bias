/**
 * 뉴스를 모아 점수를 매기고 사이트용 JSON을 만든다. 의존성이 없어 설치 없이 node로 바로 실행한다.
 * node collector/run.ts <출력 폴더> [--fixture pool.jsonl]
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { OUTLETS, type Section } from './feeds.ts'
import { loadBig } from './big.ts'
import { getFeed, parseFeed, robotsAllows, type RawItem } from './fetch.ts'
import { hint, learn, leisure } from './section.ts'
import { levelOf, MODEL_EVAL, MODEL_ID, score } from '../src/engine/score.ts'
import { EVEN, lean, LEAN_EVAL, LEAN_ID, political, sideOf } from '../src/engine/lean.ts'
import { cluster } from '../src/engine/cluster.ts'
import { parseTitle, decode } from '../src/engine/normalize.ts'
import { alerts, first } from '../src/engine/front.ts'
import type { Article, Daily, Feed, Issue, Status } from '../src/engine/types.ts'

const out = process.argv[2] ?? 'public/data'
const fx = process.argv.indexOf('--fixture'), WHY_MS = 60e3
mkdirSync(out, { recursive: true })
/** 한국 시각에 GMT라고 적어 보내는 피드 */
const KST_AS_GMT = new Set(['https://rss.nocutnews.co.kr/nocutnews.xml'])
const KEEP_H = 48, MAX_PER_OUTLET = 220
const read = <T>(f: string): T | null => { try { return existsSync(`${out}/${f}`) ? JSON.parse(readFileSync(`${out}/${f}`, 'utf8')) as T : null } catch { return null } }
const hash = (s: string) => createHash('sha1').update(s).digest('hex').slice(0, 9)
let now = Date.now()

type Item = RawItem & { outlet: string }
const items: Item[] = []
const status: Status = { at: now, feeds: [] }

if (fx > 0) {
  const MAP: Record<string, Section> = { politics: 'politics', economy: 'economy', society: 'society', international: 'world' }
  for (const l of readFileSync(process.argv[fx + 1], 'utf8').trim().split('\n')) {
    const r = JSON.parse(l); const c = r.cats.map((x: string) => MAP[x]).find(Boolean)
    if (c) items.push({ outlet: r.pub, title: decode(r.title), url: r.url, date: Date.parse(r.date), body: decode(r.body), section: c, raw: r.date })
  }
  now = Math.max(...items.map((i) => i.date).filter((d) => d < Date.now()))
} else {
  const jobs = OUTLETS.flatMap((o) => [...o.feeds.map(([s, u]) => ({ o: o.id, s, u, map: false })), ...(o.sitemap ?? []).map((u) => ({ o: o.id, s: 'all' as Section, u, map: true }))])
  let k = 0
  await Promise.all(Array.from({ length: 16 }, async () => {
    while (k < jobs.length) {
      const j = jobs[k++], t0 = Date.now()
      try {
        if (j.map) {
          const rules = await getFeed(new URL('/robots.txt', j.u).href)
          if (!robotsAllows(rules, new URL(j.u).pathname)) throw new Error('robots.txt가 수집을 허용하지 않음')
          const wait = Number(/user-agent:\s*\*\s*\n\s*crawl-delay:\s*(\d+)/i.exec(rules)?.[1] ?? 0)
          if (wait) await new Promise((r) => setTimeout(r, Math.min(wait, 30) * 1000))
        }
        let got = parseFeed(await getFeed(j.u), j.s)
        if (j.map) got = got.filter((g) => !(g.date < now - KEEP_H * 3600e3)).sort((a, b) => b.date - a.date).slice(0, 400)
        // 한국 시각을 GMT로 잘못 적은 피드는 기사들이 미래로 나온다. 피드 전체를 9시간 당긴다
        const last = Math.max(...got.map((g) => g.date).filter(Number.isFinite))
        if (KST_AS_GMT.has(j.u) || (last > now + 20 * 60e3 && last - 9 * 3600e3 < now + 20 * 60e3)) for (const g of got) g.date -= 9 * 3600e3
        for (const g of got) items.push({ ...g, outlet: j.o })
        status.feeds.push({ o: j.o, u: j.u, ok: got.length > 0, n: got.length, ms: Date.now() - t0, ...(Number.isFinite(last) ? { d: Math.max(...got.map((g) => g.date).filter(Number.isFinite)) } : {}), ...(got.length ? {} : { e: '기사 없음' }), ...(got.length && !got.some((g) => Number.isFinite(g.date)) ? { e: `날짜를 읽지 못함: ${got[0].raw.slice(0, 60)}` } : {}) })
      } catch (e) {
        const er = e as Error & { cause?: { code?: string } }
        status.feeds.push({ o: j.o, u: j.u, ok: false, n: 0, ms: Date.now() - t0, e: String(er.cause?.code ?? er.message).slice(0, 80) })
      }
    }
  }))
}

// 요약문은 묶기에만 쓰고 공개 파일에는 싣지 않는다. 다음 실행을 위해 낱말 지문만 남긴다.
const prev = read<Feed>('feed.json')
/** 광고, 편성 안내, 사진만 있는 글은 싣지 않는다 */
const SKIP = new Set(['ad', 'notice', 'photo'])
const was = new Map((prev?.articles ?? []).map((a) => [a.i, a.t]))   // 제목이 바뀐 기사만 다시 재려고 적어 둔다
const bodies = new Map<string, string>()
const byId = new Map<string, Article>()
const seenTitle = new Map<string, string>()
const keyT = (o: string, t: string) => `${o}|${parseTitle(t).clean.replace(/[^가-힣A-Za-z0-9]/g, '')}`
const cut = now - KEEP_H * 3600e3
for (const a of prev?.articles ?? []) if (a.d > cut && !(a.o === 'nocut' && a.d >= (a.f ?? 0)) && !SKIP.has(parseTitle(a.t).kind)) { if (a.g) { a.s = 'all'; delete a.g } byId.set(a.i, a); seenTitle.set(keyT(a.o, a.t), a.i) }

const SEC_RANK: Record<Section, number> = { politics: 3, world: 3, economy: 2, society: 2, all: 0 }
const fresh: string[] = []
// 날짜가 없는 기사가 한꺼번에 많이 들어오면 지난 기사일 수 있으니 '방금'으로 보여 주지 않는다
const undated = new Map<string, number>()
for (const it of items) if (!Number.isFinite(it.date) && !seenTitle.has(keyT(it.outlet, it.title))) undated.set(it.outlet, (undated.get(it.outlet) ?? 0) + 1)
for (const it of items) {
  let d = it.date
  if (!Number.isFinite(d)) { if (!prev || (undated.get(it.outlet) ?? 0) > 3) continue; d = now }
  if (d > now + 10 * 60e3) d = now           // 미래 시각으로 내려오는 기사(예약 발행·시간대 오류)
  if (d < cut || !/[가-힣]/.test(it.title)) continue   // 외국어판 기사는 뺀다
  const i = hash(it.outlet + it.url.replace(/[?&](utm_[^&]+|ref=[^&]+|plink=[^&]+|cooper=[^&]+)/g, ''))
  const kt = keyT(it.outlet, it.title)
  const same = byId.get(i) ?? byId.get(seenTitle.get(kt) ?? '')
  if (same) {
    if (it.body) bodies.set(same.i, it.body)
    if (SEC_RANK[it.section] > SEC_RANK[same.s]) same.s = it.section
    if (Number.isFinite(d) && d < same.d) same.d = d
    if (same.i === i && same.t !== it.title) { const r = score(it.title); same.t = it.title; same.p = r.pct; if (r.breaking) same.b = 1 }
    continue
  }
  const r = score(it.title)
  if (SKIP.has(r.kind)) continue
  const a: Article = { i, o: it.outlet, t: it.title, u: it.url, d, p: r.pct, s: it.section, f: now }
  if (r.breaking) a.b = 1
  if (r.exclusive) a.x = 1
  if (r.kind === 'opinion') a.k = 'opinion'
  byId.set(i, a); seenTitle.set(kt, i); if (it.body) bodies.set(i, it.body); fresh.push(i)
}
// 언론사마다 최근 기사만 남긴다. 버릴 기사를 매번 다시 재지 않게 점수를 매기기 전에 줄인다
const per = new Map<string, number>(), stay = [...byId.values()].sort((a, b) => b.d - a.d).filter((a) => { const n = (per.get(a.o) ?? 0) + 1; per.set(a.o, n); return n <= MAX_PER_OUTLET })
byId.clear(); for (const a of stay) byId.set(a.i, a)
// 점수 모델이 바뀌었을 수 있으니 남아 있는 기사도 다시 매긴다
const big = await loadBig(process.env.BIG_DIR)
// 큰 모델을 잠깐 못 쓰면 이미 잰 점수는 지키고, 새 제목만 가벼운 엔진으로 재 두었다가 다음번에 다시 잰다
const hold = !big && !!prev?.m?.startsWith('big/'), engine = big ? `big/${big.id}` : hold ? prev!.m! : `${MODEL_ID}/${LEAN_ID}`
/** 점수가 조금만 달라졌으면 찾아 둔 이유는 그대로 쓴다. 모델을 바꿨을 때 이유가 한꺼번에 사라지지 않는다 */
const moved = (a: Article, p: number, l: number | null) => was.get(a.i) !== a.t || Math.abs(a.p - p) > 8 || (a.l === undefined) !== (l === null) || Math.abs((a.l ?? 0) - (l ?? 0)) > 10 || (p < 25 && Math.abs(l ?? 0) < EVEN)
const set = (a: Article, p: number, l: number | null) => { if (moved(a, p, l)) { delete a.w; delete a.y } a.p = p; if (l === null) delete a.l; else a.l = l }
// 제목 다듬는 규칙을 고치면 모두, 진영 이름표를 고치면 정치 제목만 다시 잰다
const print = (...f: string[]) => hash(f.map((x) => readFileSync(new URL(`../src/engine/${x}.ts`, import.meta.url), 'utf8')).join()).slice(0, 4)
const rules = hold ? prev!.r : `${print('normalize')}.${print('actors', 'lean')}`, [r0, r1] = (rules ?? '').split('.'), [q0, q1] = (prev?.r ?? r0).split('.')
const stale = (a: Article) => prev?.m !== engine || q0 !== r0 || (q1 !== r1 && (a.l !== undefined || political(parseTitle(a.t).clean).length > 0))
if (big) {
  // 이미 잰 제목은 다시 재지 않는다
  const todo = [...byId.values()].filter((a) => a.z || stale(a) || was.get(a.i) !== a.t), t0 = Date.now()
  const r = await big.score(todo.map((a) => a.t)); todo.forEach((a, k) => { set(a, r[k].p, r[k].l); delete a.z }); console.log(`큰 모델로 ${todo.length}개 채점, ${Date.now() - t0}ms`)
  // 점수를 만든 말 찾기는 오래 걸리므로, 새 기사부터 정해진 시간만큼만 하고 나머지는 다음번에 잇는다. 속보가 늦어지지 않게 한다
  const ask = [...byId.values()].filter((a) => !a.w && (a.p >= 25 || Math.abs(a.l ?? 0) >= EVEN)).sort((a, b) => b.d - a.d), t1 = Date.now(); let done = 0
  while (done < ask.length && Date.now() - t1 < WHY_MS) {
    const part = ask.slice(done, done + 24), e = await big.explain(part.map((a) => a.t), part.map((a) => ({ p: a.p, l: a.l ?? null })))
    part.forEach((a, k) => { a.w = e[k].w; if (e[k].v.length) a.y = e[k].v }); done += part.length
  }
  console.log(`이유 찾기 ${done}/${ask.length}개, ${Date.now() - t1}ms`)
} else for (const a of byId.values()) if (!hold || a.z || was.get(a.i) !== a.t) { set(a, score(a.t).pct, lean(a.t)); if (hold) a.z = 1 }
const known = [...byId.values()].flatMap((a) => { const h = hint(a.u), c = h === 'etc' ? h : a.s !== 'all' ? a.s : h ?? (leisure(a.t) ? 'etc' as const : null); return c ? [{ t: a.t, c }] : [] })
const guess = learn(known)
for (const a of byId.values()) if (a.s === 'all') { const c = hint(a.u) ?? (leisure(a.t) ? 'etc' : guess(a.t)); if (c && c !== 'etc') { a.s = c; a.g = 1 } }

const articles = [...byId.values()]

const docs = articles.filter((a) => a.k !== 'opinion').map((a) => ({ id: a.i, outlet: a.o, title: parseTitle(a.t).clean, body: bodies.get(a.i), date: a.d }))
const median = (x: number[]) => { const s = [...x].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2) }
const art = new Map(articles.map((a) => [a.i, a]))
const grams = (t: string) => { const k = parseTitle(t).clean.replace(/[^가-힣A-Za-z0-9]/g, ''); return new Set(Array.from({ length: Math.max(0, k.length - 1) }, (_, i) => k.slice(i, i + 2))) }
const share = (a: Set<string>, b: Set<string>) => { let n = 0; for (const x of a) if (b.has(x)) n++; return n / Math.max(1, Math.min(a.size, b.size)) }
const issues: Issue[] = []
for (const c of cluster(docs)) {
  const A = c.map((d) => art.get(d.id)!)
  const outs = new Set(A.map((a) => a.o))
  if (outs.size < 2) continue
  // 언론사마다 한 표: 여러 번 쓴 곳이 전체를 끌고 가지 않게 한다
  const one = [...outs].map((o) => median(A.filter((a) => a.o === o).map((a) => a.p)))
  // 대표 제목: 담백하고 좌우로 기울지 않으면서, 다른 제목들과 내용이 많이 겹치고 나중에 나온 것
  const G = A.map((a) => grams(a.t)), near = G.map((g, i) => G.reduce((n, h, j) => n + (i === j ? 0 : share(g, h)), 0)), top = Math.max(...near) || 1, last = Math.max(...A.map((a) => a.d)), first = Math.min(...A.map((a) => a.d))
  const cost = (a: Article, i: number) => a.p + Math.abs(a.l ?? 0) * 0.4 + Math.abs(a.t.length - 34) * 0.25 + (a.t.length < 16 ? 12 : 0) + (A.length > 2 ? 30 * (1 - near[i] / top) + 8 * (last - a.d) / (last - first || 1) : 0)
  const pick = A.map((a, i) => ({ a, c: cost(a, i) })).sort((x, y) => x.c - y.c)[0].a
  const sec = new Map<Section, number>(); for (const a of A) if (a.s !== 'all') sec.set(a.s, (sec.get(a.s) ?? 0) + 1)
  const s = [...sec].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'all'
  const words = new Map<string, Set<string>>()
  for (const a of A) for (const w of parseTitle(a.t).clean.split(/[^가-힣A-Za-z0-9.%]+/)) { const u = w.replace(/(에서|으로|까지|부터|은|는|이|가|을|를|의|에|도|로|와|과)$/, ''); if (u.length >= 2) { let z = words.get(u); if (!z) words.set(u, (z = new Set())); z.add(a.o) } }
  const w = [...words].filter(([, z]) => z.size >= Math.max(2, outs.size * 0.5)).sort((a, b) => b[1].size - a[1].size).slice(0, 6).map(([k]) => k)
  issues.push({ id: hash(A.map((a) => a.i).sort()[0]), h: parseTitle(pick.t).clean, ho: pick.o, s, a: A.map((a) => a.i), n: outs.size, lo: Math.min(...one), md: median(one), hi: Math.max(...one), d: Math.max(...A.map((a) => a.d)), w })
}
issues.sort((a, b) => b.d - a.d)
// 이슈 주소가 실행할 때마다 바뀌지 않도록, 기사 절반 이상이 겹치면 예전 번호를 이어 쓴다
const old = new Map<string, string>(); for (const x of prev?.issues ?? []) for (const a of x.a) old.set(a, x.id)
const used = new Set<string>()
for (const x of [...issues].sort((a, b) => b.a.length - a.a.length)) {
  const v = new Map<string, number>(); for (const a of x.a) { const o = old.get(a); if (o) v.set(o, (v.get(o) ?? 0) + 1) }
  const b = [...v].sort((p, q) => q[1] - p[1]).find(([id]) => !used.has(id)); if (b) x.id = b[0]
  used.add(x.id)
}

const outlets: Feed['outlets'] = {}
for (const o of OUTLETS) if (articles.some((a) => a.o === o.id)) outlets[o.id] = { name: o.name, type: o.type, home: o.home }
const feed: Feed = { v: 1, at: now, m: engine, r: rules, e: big?.eval ?? (hold ? prev!.e : undefined) ?? { frame: MODEL_EVAL, lean: LEAN_EVAL }, outlets, articles, issues }

let daily: Daily = read<Daily>('daily.json') ?? { v: 1, days: {} }
const count = (a: Article) => {
  if (a.k === 'opinion') return
  const day = new Date(a.d + 9 * 3600e3).toISOString().slice(0, 10)
  const r = ((daily.days[day] ??= {})[a.o] ??= [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
  r[0]++; r[1] += a.p; r[2 + levelOf(a.p)]++
  if (a.l !== undefined) { r[6]++; r[7] += a.l; r[8 + 'LMR'.indexOf(sideOf(a.l))]++ }
}
// 점수 모델이 바뀌면 예전 점수와 섞이지 않게, 남아 있는 기사로 다시 센다
if (daily.m !== engine) { daily = { v: 1, m: engine, days: {} }; articles.forEach(count) }
else for (const i of fresh) { const a = art.get(i); if (a) count(a) }
for (const d of Object.keys(daily.days).sort().slice(0, -30)) delete daily.days[d]

writeFileSync(`${out}/feed.json`, JSON.stringify(feed))
writeFileSync(`${out}/first.json`, JSON.stringify(first(feed)))
writeFileSync(`${out}/alert.json`, JSON.stringify(alerts(feed)))
writeFileSync(`${out}/daily.json`, JSON.stringify(daily))
if (fx < 0) writeFileSync(`${out}/status.json`, JSON.stringify(status))
const ok = status.feeds.filter((f) => f.ok).length
console.log(`기사 ${articles.length} (새로 ${fresh.filter((i) => art.has(i)).length}), 이슈 ${issues.length}, 언론사 ${Object.keys(outlets).length}, 피드 ${ok}/${status.feeds.length}`)
if (fx < 0 && ok === 0) { console.error('모든 피드가 실패했어요'); process.exit(1) }
