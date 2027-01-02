import { ACCIDENT, ACCIDENT_WORD, LEX, LITERAL, PLAIN, type Cat } from './lexicon.ts'
import { parseTitle, type Parsed } from './normalize.ts'
import { rx } from './rx.ts'

export interface Hit { cat: Cat | 'quote' | 'punct'; level: 'strong' | 'weak'; start: number; end: number; text: string }
export interface Extracted { parsed: Parsed; hits: Hit[]; f: Record<string, number> }

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const B = `(?<![가-힣A-Za-z0-9一-龥])`, RQ = rx(String.raw`(?<!그러)(?<!하)(나|까|냐)(…|\s*$| vs)`)
type Rule = { re: RegExp; cat: Cat; level: 'strong' | 'weak' }
const RULES: Rule[] = []
for (const cat of Object.keys(LEX) as Cat[]) for (const level of ['strong', 'weak'] as const) {
  const inner = LEX[cat][level].filter((w) => w.startsWith('~')).map((w) => esc(w.slice(1)))
  const head = LEX[cat][level].filter((w) => !w.startsWith('~')).map(esc).sort((a, b) => b.length - a.length)
  if (head.length) RULES.push({ re: rx(`${B}(?:${head.join('|')})[가-힣]*`, 'g'), cat, level })
  if (inner.length) RULES.push({ re: new RegExp(`(?:${inner.join('|')})[가-힣]*`, 'g'), cat, level })
}
const PLAIN_RE = new RegExp(`(?:${PLAIN.map(esc).join('|')})`, 'g')

const QUOTE = /"([^"]{2,80})"?|'([^']{2,60})'/g
/** 말한 사람이 따옴표 앞뒤에 붙어 있는지 */
const SPEAK = /[가-힣A-Za-z一-龥)]\s*,?\s*$/
const STANCE = /(말라|마라|하라|해야|돼야|되야|안 된다|안된다|안돼|망치|막겠|막아|끝까지|책임|심판|파면|철회|사퇴|물러나|부끄|놈들|거짓|가짜|독재|극우|극좌|좌파|우파|내란|매국|간첩|불법|탄압|보복|무능|폭주|쇼|배신|학살|전쟁|포기|굴복|무릎|지쳐|없다|아니다|아냐|아니냐|뭐냐|거냐|냐$|싸우|싸움|위선|오만|참담|비정상|정치보복|자화자찬|자기모순|감옥|재판부터|받으시라|받아라|지쳐|박탈|정당화|파괴|붕괴|공격|위협|망국|처벌|규탄|실패|중독|버리고|못 받|황당|부끄|비극|재앙|망한|망했|시간끌|자격|몰락|기획|꼴|이라니|라니|호구|입맛)/

export function extract(raw: string): Extracted {
  const parsed = parseTitle(raw)
  const t = parsed.clean
  const hits: Hit[] = []
  const f: Record<string, number> = {}
  const add = (k: string, v = 1) => { f[k] = (f[k] ?? 0) + v }

  const accident = ACCIDENT.test(t)
  const taken: [number, number][] = []
  for (const { re, cat, level } of [...RULES].sort((a, b) => (a.level === b.level ? 0 : a.level === 'strong' ? -1 : 1))) {
    for (const m of t.matchAll(re)) {
      const s = m.index, e = s + m[0].trimEnd().length
      if (LITERAL.test(t.slice(s, s + 12)) || (accident && ACCIDENT_WORD.test(m[0]))) continue
      if (taken.some(([a, b]) => s < b && e > a)) continue
      taken.push([s, e])
      hits.push({ cat, level, start: s, end: e, text: t.slice(s, e) })
    }
  }
  let qChars = 0
  for (const m of t.matchAll(QUOTE)) {
    const body = m[1] ?? m[2], dbl = m[1] !== undefined
    const s = m.index, e = s + m[0].length
    const sentence = dbl || body.length >= 9
    if (!sentence) { add('scare'); hits.push({ cat: 'quote', level: 'weak', start: s, end: e, text: m[0] }); continue }
    qChars += body.length
    const attributed = SPEAK.test(t.slice(0, s)) || /^\s*(라고|라며|고 |며 |는 |란 |던 |했)/.test(t.slice(e))
    const stance = STANCE.test(body) || hits.some((h) => h.start >= s && h.end <= e && h.cat !== 'quote')
    add('q')
    if (!attributed) add('qBare')
    if (stance) { add('qStance'); if (!attributed) add('qStanceBare') }
    if (/[?!]|…/.test(body)) add('qLoud')
    hits.push({ cat: 'quote', level: stance ? 'strong' : 'weak', start: s, end: e, text: m[0] })
  }
  const outside = t.replace(QUOTE, ' ')
  for (const m of t.matchAll(/[?!]/g)) hits.push({ cat: 'punct', level: 'weak', start: m.index, end: m.index + 1, text: m[0] })

  for (const h of hits) if (h.cat !== 'quote' && h.cat !== 'punct') {
    const inQ = hits.some((q) => q.cat === 'quote' && q.end - q.start > 11 && h.start >= q.start && h.end <= q.end)
    add(inQ ? `q_${h.level}` : `${h.cat}_${h.level}`)
  }
  for (const k of Object.keys(f)) if (/_(strong|weak)/.test(k)) f[k] = Math.min(f[k], 3)
  f.qShare = t.length ? qChars / t.length : 0
  f.ask = /\?/.test(outside) ? 1 : 0
  f.askEnd = /(까|나|냐|까요|을까|는가|는지)\??$/.test(outside.trim()) ? 1 : 0
  f.rq = RQ.test(outside) || /(했|됐|되|하)나(…|\s*$)/.test(outside) ? 1 : 0
  f.irony = /(더니|다던|라던|다면서|라면서|놓고|주제에|건만)(?![가-힣])/.test(outside) ? 1 : 0
  f.bang = /!/.test(outside) ? 1 : 0
  f.ellipsis = Math.min(2, (t.match(/…/g) ?? []).length)
  f.trail = /…$/.test(t) ? 1 : 0
  f.num = Math.min(3, (t.match(/\d[\d,.]*/g) ?? []).length)
  f.plain = Math.min(3, (outside.match(PLAIN_RE) ?? []).length)
  f.len = Math.min(1.5, t.length / 40)
  f.contrast = /(지만|는데|면서도|vs|에도)([\s…,]|$)/.test(outside) ? 1 : 0
  f.topic = /(은|는|던|한|린|친|낸|른|된) [가-힣一-龥]{2,6}…/.test(outside) ? 1 : 0
  f.nounEnd = /[가-힣]$/.test(t) && !/(다|까|나|요|라|듯|자)$/.test(t) ? 1 : 0
  f.declare = /(다|했다|됐다|렸다|났다|졌다)$/.test(outside.trim()) ? 1 : 0
  f.breaking = parsed.breaking ? 1 : 0
  f.speech = /신년사|취임사|기자회견|브리핑/.test(raw) ? 1 : 0
  hits.sort((a, b) => a.start - b.start)
  return { parsed, hits, f }
}

/** 말투 모델용 글자 조각(어절 안 2~4글자) */
export function grams(clean: string): string[] {
  const out = new Set<string>()
  const s = clean.replace(/\d+/g, '0').replace(/"/g, ' " ')
  for (const w of s.split(/\s+/)) {
    const x = `_${w}_`
    for (let n = 2; n <= 4; n++) for (let i = 0; i + n <= x.length; i++) out.add(x.slice(i, i + n))
  }
  return [...out]
}
