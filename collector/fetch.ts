import { decode } from '../src/engine/normalize.ts'
import type { Section } from './feeds.ts'
export interface RawItem { title: string; url: string; date: number; body: string; section: Section; raw: string }

// 어느 사이트에도 운영자 정보를 보내지 않는 일반적인 이름을 쓴다
const UA = 'Mozilla/5.0 (compatible; HeadlineReader/1.0)'

export async function getFeed(url: string, ms = 12000): Promise<string> {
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
  if (!/(GMT|UTC|Z|KST|[+-]\d{2}:?\d{2})\s*$/i.test(t)) { const d = Date.parse(t + ' +0900'); if (!Number.isNaN(d)) return d }
  return Date.parse(t.replace(/KST$/i, '+0900'))
}

export function parseFeed(xml: string, section: Section): RawItem[] {
  const out: RawItem[] = []
  for (const m of xml.matchAll(/<(item|entry)(?:\s[^>]*)?>([\s\S]*?)<\/\1>/gi)) {
    const x = m[2]
    const title = decode(tag(x, 'title'))
    let url = decode(tag(x, 'link')) || /<link[^>]*href=["']([^"']+)/i.exec(x)?.[1] || decode(tag(x, 'guid'))
    url = url.trim().replace(/&amp;/g, '&')
    const raw = tag(x, 'pubDate') || tag(x, 'dc:date') || tag(x, 'published') || tag(x, 'updated') || tag(x, 'date') || (/<([\w:]*date[\w:]*)[^>]*>([^<]+)/i.exec(x)?.[2] ?? '')
    const date = parseDate(raw)
    const body = decode(tag(x, 'description') || tag(x, 'content:encoded') || tag(x, 'summary')).slice(0, 300)
    if (title.length >= 6 && /^https?:\/\//.test(url)) out.push({ title, url, date, body, section, raw: raw || x.slice(0, 60) })
  }
  return out
}
