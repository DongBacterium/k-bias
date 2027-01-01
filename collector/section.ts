/** 분야가 적혀 있지 않은 기사(사이트맵·전체 피드)의 분야를 주소와 제목으로 짐작한다 */
import { parseTitle } from '../src/engine/normalize.ts'
import type { Section } from './feeds.ts'
type Cls = Exclude<Section, 'all'> | 'etc'
const URL_HINT: [RegExp, Cls][] = [
  [/\/(sports?|entertain(ment)?|star|culture|life|lifestyle|travel|food|book|broadcast-tv|golf|baseball)[/_-]/i, 'etc'],
  [/\/(politics?|president|assembly|northkorea|north-korea|diplomacy|defense)[/_-]|_ln\/0101_/i, 'politics'],
  [/\/(economy|finance|industry|stock|realestate|real-estate|business|market|it|it-science|tech)[/_-]|_ln\/0102_/i, 'economy'],
  [/\/(society|national|local|labor|court|education)[/_-]|_ln\/0103_/i, 'society'],
  [/\/(world|international|global|inter|usa-canada|japan|china)[/_-]|_ln\/0104_/i, 'world'],
]
export const hint = (u: string): Cls | null => { const p = u.replace(/^https?:\/\/[^/]+/, ''); for (const [re, c] of URL_HINT) if (re.test(p)) return c; return null }
const ETC = /(감독|선수|홈런|리그|구단|투수|타자|득점|승점|결승|트레이드|선발|배우|가수|앨범|드라마|영화|예능|시청률|콘서트|컴백|아이돌|열애|걸그룹|보이그룹|방송인|개그|유튜버|MC|공연|뮤지컬|전시회|기획전|소설|수영복|다이어트|감량|\d세트|KBO|NBA|MLB|FA |트로트|OTT|박스오피스)/
/** 분야가 적히지 않은 제목에서 문화·스포츠를 먼저 걸러낸다 */
export const leisure = (t: string) => ETC.test(t)
const bits = (t: string) => { const s = new Set<string>(); for (const w of parseTitle(t).clean.split(/[^가-힣一-龥A-Za-z0-9]+/)) { if (w.length < 2) { if (/[一-龥]/.test(w)) s.add(w); continue } for (let i = 0; i + 2 <= w.length; i++) s.add(w.slice(i, i + 2)) } return [...s] }

/** 분야가 적힌 기사들로 배운 뒤, 확신이 설 때만 분야를 돌려준다 */
export function learn(rows: { t: string; c: Cls }[]) {
  const C: Cls[] = ['politics', 'economy', 'society', 'world', 'etc']
  const n = new Map<string, number[]>(), tot = [0, 0, 0, 0, 0], docs = [0, 0, 0, 0, 0]
  for (const r of rows) { const k = C.indexOf(r.c); docs[k]++; for (const b of bits(r.t)) { let v = n.get(b); if (!v) n.set(b, (v = [0, 0, 0, 0, 0])); v[k]++; tot[k]++ } }
  const V = n.size || 1
  return (t: string): Cls | null => {
    if (rows.length < 200) return null
    const s = C.map((_, k) => docs[k] ? Math.log(Math.sqrt(docs[k])) : -99)
    let seen = 0
    for (const b of bits(t)) { const v = n.get(b); if (!v) continue; seen++; for (let k = 0; k < 5; k++) s[k] += Math.log((v[k] + 0.3) / (tot[k] + 0.3 * V)) }
    const o = C.map((_, k) => k).sort((a, b) => s[b] - s[a])
    return seen >= 4 && s[o[0]] - s[o[1]] > 3.5 ? C[o[0]] : null
  }
}
