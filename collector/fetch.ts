import { decode } from '../src/engine/normalize.ts'
import type { Section } from './feeds.ts'
export interface RawItem { title: string; url: string; date: number; body: string; section: Section; raw: string }

// 어느 사이트에도 운영자 정보를 보내지 않는 일반적인 이름을 쓴다
const UA = 'Mozilla/5.0 (compatible; HeadlineReader/1.0)'

/** 해외 서버에서 국내 사이트로 가는 길이 가끔 끊긴다. 연결하지 못했을 때만 한 번 더 시도한다 */
export async function getFeed(url: string): Promise<string> {
  try { return await once(url) } catch (e) {
    const c = (e as { cause?: { code?: string } }).cause?.code ?? ''
    if (!/CONNECT|RESET|SOCKET|EAI_AGAIN/.test(c)) throw e
    await new Promise((r) => setTimeout(r, 1500)); return once(url)
  }
}
async function once(url: string, ms = 12000): Promise<string> {
  const r = await fetch(url, { headers: { 'user-agent': UA, accept: 'application/rss+xml, application/xml, text/xml, */*;q=0.5', 'accept-language': 'ko' }, signal: AbortSignal.timeout(ms), redirect: 'follow' })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  const buf = new Uint8Array(await r.arrayBuffer())
  const head = new TextDecoder('latin1').decode(buf.slice(0, 300))
  const enc = /charset=["']?([\w-]+)/i.exec(r.headers.get('content-type') ?? '')?.[1] ?? /encoding=["']([\w-]+)["']/i.exec(head)?.[1] ?? 'utf-8'
  const declared = /encoding=["']([\w-]+)["']/i.exec(head)?.[1] ?? enc
  for (const e of [declared, enc, 'utf-8', 'euc-kr']) {
    try { const s = new TextDecoder(e, { fatal: true }).decode(buf); return s } catch { /* 다음 인코딩 */ }
  }
  return new TextDecoder('utf-8').decode(buf)
}

const tag = (x: string, n: string) => new RegExp(`<${n}(?:\\s[^>]*)?>([\\s\\S]*?)</${n}>`, 'i').exec(x)?.[1] ?? ''
const KST = 9 * 3600e3

export function parseDate(s: string): number {
  const t = decode(s).trim()
  if (!t) return NaN
  // 시간대 표시가 없으면 한국 시각으로 본다
  const m = /^(\d{4})[-./](\d{1,2})[-./](\d{1,2})[T\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?$/.exec(t)
  if (m) return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] ?? 0)) - KST
  if (/^\d{14}$/.test(t)) return Date.UTC(+t.slice(0, 4), +t.slice(4, 6) - 1, +t.slice(6, 8), +t.slice(8, 10), +t.slice(10, 12), +t.slice(12)) - KST
  // 달을 숫자로 적는 곳: Fri, 01 01 2027 22:34:18 +0900
  const n = /^(?:\w{3},\s*)?(\d{1,2}) (\d{1,2}) (\d{4}) (\d{1,2}):(\d{2}):(\d{2}) \+0900$/.exec(t)
  if (n) return Date.UTC(+n[3], +n[2] - 1, +n[1], +n[4], +n[5], +n[6]) - KST
  if (!/(GMT|UTC|Z|KST|[+-]\d{2}:?\d{2})\s*$/i.test(t)) { const d = Date.parse(t + ' +0900'); if (!Number.isNaN(d)) return d }
  return Date.parse(t.replace(/KST$/i, '+0900'))
}

/** robots.txt에서 일반 수집기(User-agent: *)에게 이 경로를 허용하는지 본다. 가장 길게 맞는 규칙이 이긴다 */
export function robotsAllows(txt: string, path: string): boolean {
  let mine = false, reading = false
  const rules: [boolean, string][] = []
  for (const line of txt.split(/\r?\n/)) {
    const m = /^\s*([\w-]+)\s*:\s*(.*?)\s*(?:#.*)?$/.exec(line); if (!m) continue
    const k = m[1].toLowerCase()
    if (k === 'user-agent') { if (reading) { mine = false; reading = false } if (m[2] === '*') mine = true }
    else if (k === 'allow' || k === 'disallow') { reading = true; if (mine && m[2]) rules.push([k === 'allow', m[2]]) }
  }
  let best = -1, ok = true
  for (const [allow, r] of rules) {
    const re = new RegExp('^' + r.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\$(?!$)/g, '\\$'))
    if (re.test(path) && (r.length > best || (r.length === best && allow))) { best = r.length; ok = allow }
  }
  return ok
}

/** 검색 엔진용으로 공개한 뉴스 사이트맵 */
export function parseSitemap(xml: string, section: Section): RawItem[] {
  const out: RawItem[] = []
  for (const m of xml.matchAll(/<url>([\s\S]*?)<\/url>/gi)) {
    const title = decode(tag(m[1], 'news:title')), url = decode(tag(m[1], 'loc')).trim(), raw = tag(m[1], 'news:publication_date') || tag(m[1], 'lastmod')
    if (title.length >= 6 && /^https?:\/\//.test(url)) out.push({ title, url, date: parseDate(raw), body: '', section, raw })
  }
  return out
}

export function parseFeed(xml: string, section: Section): RawItem[] {
  if (/<urlset[\s>]/i.test(xml.slice(0, 2000))) return parseSitemap(xml, section)
  const out: RawItem[] = []
  for (const m of xml.matchAll(/<(item|entry)(?:\s[^>]*)?>([\s\S]*?)<\/\1>/gi)) {
    const x = m[2]
    const title = decode(tag(x, 'title'))
    let url = decode(tag(x, 'link')) || /<link[^>]*href=["']([^"']+)/i.exec(x)?.[1] || decode(tag(x, 'guid'))
    url = url.trim().replace(/&amp;/g, '&')
    const raw = tag(x, 'pubDate') || tag(x, 'dc:date') || tag(x, 'published') || tag(x, 'updated') || tag(x, 'date') || (/<([\w:]*date[\w:]*)[^>]*>([^<]+)/i.exec(x)?.[2] ?? '')
    let date = parseDate(raw)
    // 날짜를 아예 싣지 않는 피드는 대표 사진이 올라간 시각(주소 속 13자리 숫자)으로 어림한다
    if (!raw) date = Number(/\/\d{4}\/\d{4}\/\d+_(1[789]\d{11})/.exec(x)?.[1] ?? NaN)
    const body = decode(tag(x, 'description') || tag(x, 'content:encoded') || tag(x, 'summary')).slice(0, 300)
    if (title.length >= 6 && /^https?:\/\//.test(url)) out.push({ title, url, date, body, section, raw: raw || x.slice(0, 60) })
  }
  return out
}
