/** RSS를 찾지 못한 언론사의 홈페이지와 robots.txt에서 공개된 피드·사이트맵 주소를 찾아본다 */
import { getFeed, parseFeed } from './fetch.ts'
const SITES: Record<string, string[]> = {
  kbs: ['https://news.kbs.co.kr', 'https://news.kbs.co.kr/news/pc/main/main.html'], mbc: ['https://imnews.imbc.com', 'https://imnews.imbc.com/rss'], ytn: ['https://www.ytn.co.kr', 'https://www.ytn.co.kr/rss'],
  joongang: ['https://www.joongang.co.kr', 'https://www.joongang.co.kr/rss'], hankookilbo: ['https://www.hankookilbo.com', 'https://www.hankookilbo.com/rss'], news1: ['https://www.news1.kr', 'https://www.news1.kr/rss'],
  kmib: ['https://www.kmib.co.kr', 'https://www.kmib.co.kr/rss'], munhwa: ['https://www.munhwa.com', 'https://www.munhwa.com/rss'], asiae: ['https://www.asiae.co.kr', 'https://view.asiae.co.kr'],
  ichannela: ['https://www.ichannela.com', 'https://www.ichannela.com/news/main/news_main.do'], dailian: ['https://www.dailian.co.kr'], newdaily: ['https://www.newdaily.co.kr'], kukinews: ['https://www.kukinews.com'], etnews: ['https://www.etnews.com', 'https://rss.etnews.com'], newspim: ['https://www.newspim.com'], ajunews: ['https://www.ajunews.com'],
}
const TRY: Record<string, string[]> = {
  kmib: ['https://www.kmib.co.kr/rss/data/kmibRssAll.xml', 'http://rss.kmib.co.kr/data/kmibRssAll.xml', 'https://www.kmib.co.kr/rss/kmibRssAll.xml'], etnews: ['https://rss.etnews.com/Section901.xml', 'http://rss.etnews.com/Section901.xml'], ajunews: ['https://rss.ajunews.com/sokbo.xml'],
  newspim: ['http://rss.newspim.com/news/category/101', 'https://rss.newspim.com/news/category/1'], ichannela: ['http://rss.ichannela.com/news.xml', 'http://rss.ichannela.com/politics.xml'], news1: ['https://www.news1.kr/api/feeds/politics/', 'https://rss.news1.kr/all'], ytn: ['https://www.ytn.co.kr/_comm/rss.php', 'http://www.ytn.co.kr/rss/0101.xml'],
  mbc: ['https://imnews.imbc.com/rss/google_news/narrativeNews.rss', 'http://imnews.imbc.com/rss/news/news_00.xml'], dailian: ['https://www.dailian.co.kr/rss'], asiae: ['https://rss.asiae.co.kr/all.xml'],
}
await Promise.all(Object.entries(SITES).map(async ([o, pages]) => {
  const out: string[] = []
  for (const p of pages) try {
    const h = await getFeed(p, 15000)
    for (const m of h.matchAll(/<link[^>]+type=["']application\/(?:rss|atom)\+xml["'][^>]*>/gi)) out.push('alt ' + (/href=["']([^"']+)/.exec(m[0])?.[1] ?? ''))
    for (const m of h.matchAll(/["'(]((?:https?:)?\/?\/?[^"'()\s<>]*(?:rss|feed)[^"'()\s<>]*)["')]/gi)) out.push('ref ' + m[1])
  } catch (e) { out.push(`${p} ${(e as Error).message}`) }
  try { const r = await getFeed(new URL('/robots.txt', pages[0]).href); for (const l of r.split('\n')) if (/sitemap|^user-agent: \*|^disallow: \/\s*$/i.test(l)) out.push('robots ' + l.trim()) } catch (e) { out.push('robots ' + (e as Error).message) }
  for (const u of TRY[o] ?? []) try { const x = await getFeed(u); const f = parseFeed(x, 'all'); out.push(`TRY ${u} → ${f.length} ${f[0]?.title ?? x.slice(0, 60).replace(/\s+/g, ' ')}`) } catch (e) { const er = e as Error & { cause?: { code?: string } }; out.push(`TRY ${u} → ${er.cause?.code ?? er.message}`) }
  console.log(`\n## ${o}\n` + [...new Set(out)].slice(0, 45).join('\n'))
}))
