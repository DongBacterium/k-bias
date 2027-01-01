/** 수집 대상. 언론사 이름은 화면 표시에만 쓰고 점수 계산에는 넘기지 않는다. */
export type Section = 'politics' | 'economy' | 'society' | 'world' | 'all'
export interface Outlet { id: string; name: string; type: string; home: string; feeds: [Section, string][] }
const P = 'politics', E = 'economy', S = 'society', W = 'world', A = 'all'
export const OUTLETS: Outlet[] = [
  { id: 'yna', name: '연합뉴스', type: '통신사', home: 'https://www.yna.co.kr', feeds: [[P, 'https://www.yna.co.kr/rss/politics.xml'], [E, 'https://www.yna.co.kr/rss/economy.xml'], [S, 'https://www.yna.co.kr/rss/society.xml'], [W, 'https://www.yna.co.kr/rss/international.xml'], [A, 'https://www.yna.co.kr/rss/news.xml']] },
  { id: 'newsis', name: '뉴시스', type: '통신사', home: 'https://www.newsis.com', feeds: [[A, 'https://www.newsis.com/RSS/sokbo.xml'], [P, 'https://www.newsis.com/RSS/politics.xml'], [E, 'https://www.newsis.com/RSS/economy.xml'], [S, 'https://www.newsis.com/RSS/society.xml'], [W, 'https://www.newsis.com/RSS/international.xml']] },
  // 공개 RSS를 찾지 못함: 뉴스1
  { id: 'chosun', name: '조선일보', type: '종합일간지', home: 'https://www.chosun.com', feeds: [[P, 'https://www.chosun.com/arc/outboundfeeds/rss/category/politics/?outputType=xml'], [E, 'https://www.chosun.com/arc/outboundfeeds/rss/category/economy/?outputType=xml'], [S, 'https://www.chosun.com/arc/outboundfeeds/rss/category/national/?outputType=xml'], [W, 'https://www.chosun.com/arc/outboundfeeds/rss/category/international/?outputType=xml']] },
  // 공개 RSS를 찾지 못함: 중앙일보
  { id: 'donga', name: '동아일보', type: '종합일간지', home: 'https://www.donga.com', feeds: [[P, 'https://rss.donga.com/politics.xml'], [E, 'https://rss.donga.com/economy.xml'], [S, 'https://rss.donga.com/national.xml'], [W, 'https://rss.donga.com/international.xml']] },
  { id: 'hani', name: '한겨레', type: '종합일간지', home: 'https://www.hani.co.kr', feeds: [[P, 'https://www.hani.co.kr/rss/politics/'], [E, 'https://www.hani.co.kr/rss/economy/'], [S, 'https://www.hani.co.kr/rss/society/'], [W, 'https://www.hani.co.kr/rss/international/']] },
  { id: 'khan', name: '경향신문', type: '종합일간지', home: 'https://www.khan.co.kr', feeds: [[P, 'https://www.khan.co.kr/rss/rssdata/politic_news.xml'], [E, 'https://www.khan.co.kr/rss/rssdata/economy_news.xml'], [W, 'https://www.khan.co.kr/rss/rssdata/kh_world.xml']] },
  // 공개 RSS를 찾지 못함: 한국일보
  { id: 'seoul', name: '서울신문', type: '종합일간지', home: 'https://www.seoul.co.kr', feeds: [[P, 'https://www.seoul.co.kr/xml/rss/rss_politics.xml'], [E, 'https://www.seoul.co.kr/xml/rss/rss_economy.xml'], [S, 'https://www.seoul.co.kr/xml/rss/rss_society.xml'], [W, 'https://www.seoul.co.kr/xml/rss/rss_international.xml']] },
  { id: 'segye', name: '세계일보', type: '종합일간지', home: 'https://www.segye.com', feeds: [[P, 'https://www.segye.com/Articles/RSSList/segye_politic.xml'], [E, 'https://www.segye.com/Articles/RSSList/segye_economy.xml'], [S, 'https://www.segye.com/Articles/RSSList/segye_society.xml'], [W, 'https://www.segye.com/Articles/RSSList/segye_international.xml']] },
  // 공개 RSS를 찾지 못함: 국민일보
  // 공개 RSS를 찾지 못함: 문화일보
  // 공개 RSS를 찾지 못함: KBS
  // 공개 RSS를 찾지 못함: MBC
  { id: 'sbs', name: 'SBS', type: '방송', home: 'https://news.sbs.co.kr', feeds: [[P, 'https://news.sbs.co.kr/news/SectionRssFeed.do?sectionId=01&plink=RSSREADER'], [E, 'https://news.sbs.co.kr/news/SectionRssFeed.do?sectionId=02&plink=RSSREADER'], [S, 'https://news.sbs.co.kr/news/SectionRssFeed.do?sectionId=03&plink=RSSREADER'], [W, 'https://news.sbs.co.kr/news/SectionRssFeed.do?sectionId=07&plink=RSSREADER']] },
  { id: 'jtbc', name: 'JTBC', type: '방송', home: 'https://news.jtbc.co.kr', feeds: [[P, 'https://news-ex.jtbc.co.kr/v1/get/rss/section/politics'], [E, 'https://news-ex.jtbc.co.kr/v1/get/rss/section/economy'], [S, 'https://news-ex.jtbc.co.kr/v1/get/rss/section/society'], [W, 'https://news-ex.jtbc.co.kr/v1/get/rss/section/international'], [A, 'https://fs.jtbc.co.kr/RSS/newsflash.xml']] },
  // 공개 RSS를 찾지 못함: YTN
  { id: 'yonhaptv', name: '연합뉴스TV', type: '방송', home: 'https://www.yonhapnewstv.co.kr', feeds: [[A, 'https://www.yonhapnewstv.co.kr/browse/feed/'], [P, 'https://www.yonhapnewstv.co.kr/category/news/politics/feed/'], [E, 'https://www.yonhapnewstv.co.kr/category/news/economy/feed/'], [S, 'https://www.yonhapnewstv.co.kr/category/news/society/feed/'], [W, 'https://www.yonhapnewstv.co.kr/category/news/international/feed/']] },
  { id: 'tvchosun', name: 'TV조선', type: '방송', home: 'https://news.tvchosun.com', feeds: [[A, 'https://news.tvchosun.com/site/data/rss/rss.xml'], [P, 'https://news.tvchosun.com/site/data/rss/politics.xml']] },
  { id: 'mbn', name: 'MBN', type: '방송', home: 'https://www.mbn.co.kr', feeds: [[A, 'https://www.mbn.co.kr/rss/']] },
  { id: 'nocut', name: '노컷뉴스', type: '방송', home: 'https://www.nocutnews.co.kr', feeds: [[P, 'https://rss.nocutnews.co.kr/category/politics.xml'], [E, 'https://rss.nocutnews.co.kr/category/economy.xml'], [S, 'https://rss.nocutnews.co.kr/category/society.xml'], [W, 'https://rss.nocutnews.co.kr/category/world.xml'], [A, 'https://rss.nocutnews.co.kr/nocutnews.xml']] },
  { id: 'mk', name: '매일경제', type: '경제지', home: 'https://www.mk.co.kr', feeds: [[P, 'https://www.mk.co.kr/rss/30200030/'], [E, 'https://www.mk.co.kr/rss/30100041/'], [S, 'https://www.mk.co.kr/rss/50400012/'], [W, 'https://www.mk.co.kr/rss/30300018/']] },
  { id: 'hankyung', name: '한국경제', type: '경제지', home: 'https://www.hankyung.com', feeds: [[P, 'https://www.hankyung.com/feed/politics'], [E, 'https://www.hankyung.com/feed/economy'], [S, 'https://www.hankyung.com/feed/society'], [W, 'https://www.hankyung.com/feed/international']] },
  { id: 'sedaily', name: '서울경제', type: '경제지', home: 'https://www.sedaily.com', feeds: [[P, 'https://www.sedaily.com/rss/politics'], [E, 'https://www.sedaily.com/rss/economy'], [S, 'https://www.sedaily.com/rss/society'], [W, 'https://www.sedaily.com/rss/international']] },
  { id: 'mt', name: '머니투데이', type: '경제지', home: 'https://www.mt.co.kr', feeds: [[A, 'https://rss.mt.co.kr/mt_news.xml']] },
  { id: 'edaily', name: '이데일리', type: '경제지', home: 'https://www.edaily.co.kr', feeds: [[E, 'http://rss.edaily.co.kr/economy_news.xml'], [A, 'http://rss.edaily.co.kr/edaily_news.xml']] },
  // 공개 RSS를 찾지 못함: 아시아경제
  { id: 'fnnews', name: '파이낸셜뉴스', type: '경제지', home: 'https://www.fnnews.com', feeds: [[P, 'https://www.fnnews.com/rss/r20/fn_realnews_politics.xml'], [E, 'https://www.fnnews.com/rss/r20/fn_realnews_economy.xml'], [S, 'https://www.fnnews.com/rss/r20/fn_realnews_society.xml'], [W, 'https://www.fnnews.com/rss/r20/fn_realnews_international.xml']] },
  { id: 'herald', name: '헤럴드경제', type: '경제지', home: 'https://biz.heraldcorp.com', feeds: [[A, 'https://biz.heraldcorp.com/rss/google/newsAll'], [P, 'https://biz.heraldcorp.com/rss/google/politics'], [E, 'https://biz.heraldcorp.com/rss/google/economy'], [S, 'https://biz.heraldcorp.com/rss/google/society']] },
  { id: 'ohmynews', name: '오마이뉴스', type: '인터넷', home: 'https://www.ohmynews.com', feeds: [[P, 'http://rss.ohmynews.com/rss/politics.xml'], [E, 'http://rss.ohmynews.com/rss/economy.xml'], [S, 'http://rss.ohmynews.com/rss/society.xml'], [W, 'http://rss.ohmynews.com/rss/international.xml']] },
  { id: 'pressian', name: '프레시안', type: '인터넷', home: 'https://www.pressian.com', feeds: [[P, 'https://www.pressian.com/api/v3/site/rss/section/66'], [E, 'https://www.pressian.com/api/v3/site/rss/section/67'], [S, 'https://www.pressian.com/api/v3/site/rss/section/68'], [W, 'https://www.pressian.com/api/v3/site/rss/section/65']] },
  // 공개 RSS를 찾지 못함: 데일리안
  // 공개 RSS를 찾지 못함: 뉴데일리
  // 공개 RSS를 찾지 못함: 쿠키뉴스
  { id: 'mediatoday', name: '미디어오늘', type: '인터넷', home: 'https://www.mediatoday.co.kr', feeds: [[S, 'https://www.mediatoday.co.kr/rss/allArticle.xml']] },
  { id: 'sisajournal', name: '시사저널', type: '주간지', home: 'https://www.sisajournal.com', feeds: [[P, 'https://www.sisajournal.com/rss/S1N58.xml'], [E, 'https://www.sisajournal.com/rss/S1N54.xml'], [S, 'https://www.sisajournal.com/rss/S1N47.xml'], [W, 'https://www.sisajournal.com/rss/S1N59.xml']] },
]
