/** 새 출처 후보를 살펴 작업 기록에 남긴다. 공개 데이터는 건드리지 않는다 */
import { getFeed, parseFeed, robotsAllows } from './fetch.ts'
const k = (t: number) => (Number.isFinite(t) ? new Date(t + 9 * 3600e3).toISOString().slice(5, 16) : '날짜 없음')
const SITES = ['https://www.edaily.co.kr', 'https://imnews.imbc.com', 'https://www.ichannela.com', 'https://news.ichannela.com', 'https://www.busan.com', 'https://www.imaeil.com', 'https://www.sisain.co.kr', 'https://www.mediatoday.co.kr', 'https://www.ohmynews.com', 'https://www.obsnews.co.kr']
const FEEDS = ['http://rss.edaily.co.kr/edaily_news.xml', 'http://rss.edaily.co.kr/politics_news.xml', 'http://rss.edaily.co.kr/society_news.xml', 'http://rss.edaily.co.kr/stock_news.xml', 'https://rss.edaily.co.kr/edaily_news.xml', 'https://imnews.imbc.com/rss/google_news/narrativeNews.rss', 'https://imnews.imbc.com/rss/news/news_00.xml', 'https://rss.ichannela.com/politics.xml', 'http://rss.ichannela.com/politics.xml', 'https://www.sisain.co.kr/rss/allArticle.xml', 'https://www.busan.com/rss/allArticle.xml', 'https://www.imaeil.com/rss']
const look = async (u: string) => { try { const t = await getFeed(u), r = parseFeed(t, 'all').sort((a, b) => b.date - a.date); console.log('  ', u, t.length, `${r.length}건`, r.length ? `${k(r.at(-1)!.date)} ~ ${k(r[0].date)} | ${r[0].title}` : t.slice(0, 160).replace(/\s+/g, ' ')); return t } catch (e) { console.log('  ', u, '실패', String((e as Error & { cause?: { code?: string } }).cause?.code ?? (e as Error).message).slice(0, 80)); return '' } }
for (const s of SITES) {
  console.log('##', s); let t = ''
  try { t = await getFeed(`${s}/robots.txt`) } catch (e) { console.log('  robots', String((e as Error).message)); continue }
  console.log(t.split(/\r?\n/).filter((l) => l.trim() && !/^#/.test(l)).slice(0, 40).map((l) => `    ${l.slice(0, 120)}`).join('\n'))
  for (const m of [...t.matchAll(/^\s*sitemap\s*:\s*(\S+)/gim)].slice(0, 6)) {
    const x = await look(m[1]); console.log('     허용', robotsAllows(t, new URL(m[1]).pathname))
    if (/<sitemapindex/i.test(x)) for (const n of [...x.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/gi)].slice(0, 8)) await look(n[1].replace(/^<!\[CDATA\[|\]\]>$/g, ''))
  }
}
console.log('## 피드'); for (const f of FEEDS) await look(f)
