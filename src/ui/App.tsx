import { AnimatePresence, motion, MotionConfig, useDragControls, useMotionValue, useTransform } from 'motion/react'
import { useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { LEVELS, MODEL_EVAL } from '../engine/score.ts'
import { EVEN, LEAN_EVAL, sideOf } from '../engine/lean.ts'
import type { Article, Issue } from '../engine/types.ts'
import { parseTitle } from '../engine/normalize.ts'
import { ago, applyNext, dots, isNative, refresh, SECTIONS, shareBase, tilts, usePolling, useStore, useView, type View } from './data.ts'
import { useFine } from './fine.ts'
import { mine, others, type Mine } from './balance.ts'
import { forget, MIN_SEEN, saw, useSeen } from './mine.ts'
import { ArticleRow, Breakdown, Chips, glue, haptic, Icon, IssueRow, Marked, Pct, PUSH, Seg, SPRING, Strip, Tap, Tilt, tiltText, useTick } from './parts.tsx'
import { back, go, replace, usePath } from './router.ts'

const TABS = [['/', '홈', Icon.home], ['/news', '새 기사', Icon.news], ['/check', '재보기', Icon.check], ['/outlets', '언론사', Icon.outlet]] as const
const isTab = (p: string) => TABS.some(([t]) => t === p.split('?')[0])
const useWide = () => { const q = matchMedia('(min-width: 1080px)'); const [w, s] = useState(q.matches); useEffect(() => { const f = () => s(q.matches); q.addEventListener('change', f); return () => q.removeEventListener('change', f) }); return w }

export function App() {
  usePolling(); useTick()
  const p = usePath(), v = useView(), wide = useWide()
  const { next, err } = useStore()
  const tab = useRef('/'), under = useRef('/'), scroll = useRef<Record<string, number>>({})
  const sheetId = p.startsWith('/a/') ? p.slice(3) : null
  if (!sheetId) under.current = p
  const page = under.current, cur = page.split('?')[0]
  if (isTab(cur)) tab.current = cur
  const pushed = !isTab(cur)
  const prevTab = useRef(tab.current)
  useEffect(() => {
    if (prevTab.current !== tab.current) { scroll.current[prevTab.current] = scrollY; prevTab.current = tab.current; scrollTo(0, scroll.current[tab.current] ?? 0) }
  })
  const pick = (t: string) => { haptic(); if (t === tab.current && !pushed) scrollTo({ top: 0, behavior: 'smooth' }); else go(t) }
  const detail = v && pushed ? <Pushed v={v} path={cur} wide={wide} /> : null
  const fresh = next && v ? next.articles.filter((a) => !v.art.has(a.i)).length : 0
  const a = sheetId && v ? v.art.get(sheetId) : null

  return (
    <MotionConfig reducedMotion="user">
      <div className={`shell ${wide ? 'wide' : ''}`}>
        <nav className="tabs" aria-label="메뉴">
          {wide && <Logo />}
          {TABS.map(([t, n, ic]) => (
            <motion.button key={t} type="button" aria-current={tab.current === t ? 'page' : undefined} whileTap={{ scale: 0.9 }} transition={SPRING} onClick={() => pick(t)}>
              {tab.current === t && <motion.span layoutId="tab" className="thumb" transition={SPRING} />}
              {ic(tab.current === t)}<span>{n}</span>
            </motion.button>
          ))}
          {wide && <button type="button" className="how" onClick={() => go('/about')}>{Icon.info}<span>어떻게 재나요</span></button>}
          {wide && !installed && <button type="button" className="how two" onClick={() => go('/install')}>{Icon.phone}<span>앱으로 쓰기</span></button>}
        </nav>
        <motion.main animate={wide ? { x: 0, opacity: 1 } : { x: pushed ? '-22%' : 0, opacity: pushed ? 0.6 : 1 }} transition={PUSH} inert={pushed && !wide}>
          {!v ? <Loading err={err} /> : (
            <motion.div key={tab.current} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}>
              {tab.current === '/' ? <Home v={v} wide={wide} /> : tab.current === '/news' ? <News v={v} /> : tab.current === '/check' ? <Check v={v} init={new URLSearchParams(page.split('?')[1]).get('t') ?? ''} /> : <Outlets v={v} />}
            </motion.div>
          )}
        </motion.main>
        {wide && v && <aside>{detail ?? <IssuePage v={v} x={sides(v)[0]?.x ?? hot(v)[0]} wide />}</aside>}
      </div>
      <AnimatePresence>{!wide && detail && <PushPage key="push">{detail}</PushPage>}</AnimatePresence>
      <AnimatePresence>
        {fresh > 0 && !pushed && !sheetId && (tab.current === '/' || tab.current === '/news') && (
          <motion.button key="fresh" type="button" className="fresh" initial={{ y: -60, x: '-50%' }} animate={{ y: 0, x: '-50%' }} exit={{ y: -60, x: '-50%' }} whileTap={{ scale: 0.95 }} transition={SPRING} onClick={() => { haptic('medium'); applyNext(); scrollTo({ top: 0, behavior: 'smooth' }) }}>새 기사 {fresh}개 보기</motion.button>
        )}
      </AnimatePresence>
      <AnimatePresence>{a && v && <Sheet key="sheet" onClose={() => back(under.current)}><ArticleSheet v={v} a={a} /></Sheet>}</AnimatePresence>
      <Toast />
    </MotionConfig>
  )
}

const Logo = () => <span className="logo"><svg viewBox="0 0 512 512" aria-hidden><rect width="512" height="512" rx="130" fill="var(--ink)" /><g transform="rotate(-14 256 256)"><rect x="90" y="236" width="332" height="40" rx="20" fill="var(--card)" /><circle cx="338" cy="176" r="54" fill="var(--v2)" /></g></svg>K-BIAS</span>

function Loading({ err }: { err: boolean }) {
  return <div className="page">{err ? <div className="empty"><b>뉴스를 불러오지 못했어요</b><p>연결을 확인하고 다시 시도해 주세요.</p><Tap className="btn" onClick={() => refresh(true)}>다시 불러오기</Tap></div>
    : <div aria-label="불러오는 중" aria-busy>{[...Array(5)].map((_, i) => <div key={i} className="sk" style={{ height: i ? 112 : 260 }} />)}</div>}</div>
}

function Pushed({ v, path, wide }: { v: View; path: string; wide: boolean }) {
  const [, kind, id] = path.split('/')
  if (kind === 'issue') { const x = v.issue.get(id); return x ? <IssuePage v={v} x={x} wide={wide} /> : <Gone wide={wide} /> }
  if (kind === 'outlet' && v.feed.outlets[id]) return <OutletPage v={v} id={id} wide={wide} />
  if (kind === 'install') return <Install wide={wide} />
  if (kind === 'about') return <About wide={wide} v={v} />
  if (kind === 'mine') return <MinePage wide={wide} v={v} />
  return <Gone wide={wide} />
}
const Gone = ({ wide }: { wide: boolean }) => <><Bar wide={wide} /><div className="empty"><b>지난 이슈예요</b><p>기사는 이틀 동안만 보여 드려요.</p><Tap className="btn" onClick={() => replace('/')}>홈으로</Tap></div></>

function Bar({ wide, title, right }: { wide: boolean; title?: string; right?: ReactNode }) {
  return <header className="bar">{wide ? <span /> : <Tap scale={0.88} className="ib" aria-label="뒤로" onClick={() => back('/')}>{Icon.back}</Tap>}<b>{title}</b>{right ?? <span className="ib" />}</header>
}

/** 오른쪽에서 밀려 들어오고, 왼쪽 가장자리를 끌면 돌아간다 */
function PushPage({ children }: { children: ReactNode }) {
  const c = useDragControls()
  return (
    <motion.section className="push" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={PUSH} drag="x" dragControls={c} dragListener={false} dragConstraints={{ left: 0, right: 0 }} dragElastic={{ left: 0, right: 1 }}
      onDragEnd={(_, i) => { if (i.offset.x > 110 || i.velocity.x > 500) back('/') }}>
      <div className="edge" onPointerDown={(e) => c.start(e)} />
      <div className="scroll">{children}</div>
    </motion.section>
  )
}

/** 아래에서 올라오는 창. 손잡이를 내리거나 배경을 누르면 닫힌다 */
function Sheet({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  const c = useDragControls(), y = useMotionValue(0), dim = useTransform(y, [0, 420], [1, 0]), body = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    addEventListener('keydown', k); document.documentElement.classList.add('lock')
    return () => { removeEventListener('keydown', k); document.documentElement.classList.remove('lock') }
  }, [onClose])
  return (
    <motion.div className="layer" initial="off" animate="on" exit="off">
      <motion.div className="dim" style={{ opacity: dim }} variants={{ off: { opacity: 0 }, on: { opacity: 1 } }} onClick={onClose} />
      <motion.div className="sheet" role="dialog" aria-modal aria-label="기사 제목 분석" style={{ y }} variants={{ off: { y: '100%' }, on: { y: 0 } }} transition={PUSH} drag="y" dragControls={c} dragListener={false} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0.04, bottom: 1 }}
        onDragEnd={(_, i) => { if (i.offset.y > 120 || i.velocity.y > 600) onClose() }}>
        <div className="grab" onPointerDown={(e) => c.start(e)}><i /></div>
        <div className="inner" ref={body} onPointerDown={(e) => { if (body.current && body.current.scrollTop <= 0 && e.pointerType !== 'mouse' && (e.target as HTMLElement).closest('.hero-pct,.quoted')) c.start(e) }}>{children}</div>
      </motion.div>
    </motion.div>
  )
}

let say: (s: string) => void = () => {}
function Toast() {
  const [m, s] = useState('')
  useEffect(() => { let t = 0; say = (x) => { s(x); clearTimeout(t); t = window.setTimeout(() => s(''), 2000) } }, [])
  return <AnimatePresence>{m && <motion.div className="toast" role="status" initial={{ y: 40, x: '-50%', opacity: 0 }} animate={{ y: 0, x: '-50%', opacity: 1 }} exit={{ y: 20, x: '-50%', opacity: 0 }} transition={SPRING}>{m}</motion.div>}</AnimatePresence>
}
async function share(text: string, hash: string) {
  const url = `${shareBase}#${hash}`
  try { if (navigator.share) await navigator.share({ text, url }); else { await navigator.clipboard.writeText(`${text}\n${url}`); say('링크를 복사했어요') } } catch { /* 사용자가 취소 */ }
}

const H = 3600e3
/** 많이 보도됐고, 새롭고, 언론사마다 많이 갈린 순서 */
const hot = (v: View) => [...v.feed.issues].filter((x) => x.n >= 3).sort((a, b) => heat(v, b) - heat(v, a))
const heat = (v: View, x: Issue) => (Math.min(x.n, 12) * 2.2 + (x.hi - x.lo) * 0.7) * Math.exp(-(v.feed.at - x.d) / (14 * H))

function Home({ v, wide }: { v: View; wide: boolean }) {
  const [sec, setSec] = useState(''), [by, setBy] = useState<'n' | 'lr' | 'gap' | 'new'>('n'), [more, setMore] = useState(20)
  const brk = useMemo(() => {
    // 세 시간 안에 속보가 넉넉하면 속보만, 새벽처럼 뜸하면 여러 곳이 다룬 새 기사도 함께 보여 준다
    const l = v.feed.articles.filter((a) => !a.k && a.d > v.feed.at - 12 * H), b = l.filter((a) => a.b && a.d > v.feed.at - 3 * H), only = b.length >= 4
    // 같은 사건이 줄지어 나오지 않게, 사건마다 가장 담백한 제목 하나만 보여 준다
    const best = new Map<string, Article>()
    for (const a of only ? b : l.filter((x) => x.b || v.issueOf.has(x.i))) { const k = v.issueOf.get(a.i)?.id ?? a.i, o = best.get(k); if (!o || a.p < o.p) best.set(k, a) }
    const pick: { a: Article; g: Set<string> }[] = []
    for (const a of [...best.values()].sort((x, y) => y.d - x.d)) { const g = grams2(a.t); if (!pick.some((x) => overlap(x.g, g) > 0.4)) pick.push({ a, g }); if (pick.length === 12) break }
    return { only, list: pick.map((x) => x.a) }
  }, [v])
  const split = useMemo(() => sides(v)[0], [v]), top = useMemo(() => hot(v).find((x) => x.id !== split?.x.id), [v, split])
  const list = useMemo(() => by === 'lr' ? sides(v).map((s) => s.x).filter((x) => !sec || x.s === sec) : v.feed.issues.filter((x) => (!sec || x.s === sec) && (by !== 'gap' || x.n >= 3)).sort((a, b) => by === 'new' ? b.d - a.d : by === 'gap' ? (b.hi - b.lo) - (a.hi - a.lo) : b.n * Math.exp(-(v.feed.at - b.d) / (16 * H)) - a.n * Math.exp(-(v.feed.at - a.d) / (16 * H))), [v, sec, by])
  const outs = Object.keys(v.feed.outlets).length
  return (
    <div className="page">
      <header className="top">{wide ? <span /> : <Logo />}{!wide && <Tap scale={0.88} className="ib" aria-label="어떻게 재나요" onClick={() => go('/about')}>{Icon.info}</Tap>}</header>
      <h1>이 뉴스, 어느 쪽으로<br />얼마나 기울었을까요?</h1>
      <p className="lead">{outs}개 언론사 기사 {v.feed.articles.length.toLocaleString()}개를 재고 있어요 · {ago(v.feed.at)} 갱신</p>

      <h2>방금 들어온 {brk.only ? '속보' : '소식'}</h2>
      <div className="snap">{brk.list.map((a) => (
        <Tap key={a.i} className="card brkc" onClick={() => go(`/a/${a.i}`)}>
          <span className="both"><Pct p={a.p} />{a.l !== undefined && <Tilt l={a.l} />}</span><span className="ttl"><Marked title={a.t} a={a} /></span><span className="meta">{v.feed.outlets[a.o]?.name}{(v.issueOf.get(a.i)?.n ?? 1) > 1 && ` 외 ${v.issueOf.get(a.i)!.n - 1}곳`}<i />{ago(a.d)}</span>
        </Tap>))}
      </div>

      {split && <SplitHero v={v} s={split} />}
      {top && <Hero v={v} x={top} />}
      <MineCard />
      <InstallCard />

      <h2>같은 사건, 다르게 쓴 제목</h2>
      <div className="filters"><Chips id="sec" value={sec} onChange={(s) => { setSec(s); setMore(20) }} items={SECTIONS} /><Seg id="by" value={by} onChange={setBy} items={[['n', '많이 보도'], ['lr', '좌우 갈림'], ['gap', '표현 갈림'], ['new', '최신']]} /></div>
      <p className="note">{by === 'lr' ? '왼쪽과 오른쪽으로 읽히는 제목이 함께 나온 정치 이슈예요.' : '숫자는 프레이밍의 가운데 값, 점 하나는 언론사 한 곳이에요.'}</p>
      <div className="list">{list.slice(0, more).map((x, i) => <IssueRow key={x.id} v={v} x={x} i={i} />)}</div>
      {!list.length && <div className="empty"><p>{by === 'lr' ? '지금은 좌우로 갈린 이슈가 없어요.' : '지금은 여러 곳이 함께 다룬 이슈가 없어요.'}</p></div>}
      {list.length > more && <Tap className="btn sub" onClick={() => setMore(more + 20)}>더 보기</Tap>}
    </div>
  )
}

const ua = navigator.userAgent, APK = 'https://github.com/DongBacterium/k-bias/releases/download/app/k-bias.apk'
const device = /Android/i.test(ua) ? 'android' : /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'ios' : 'desktop'
const installed = isNative || matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
/** 아직 브라우저로 보고 있는 휴대폰에만 한 번 권한다. 닫으면 다시 나오지 않는다 */
function InstallCard() {
  const [off, setOff] = useState(() => { try { return !!localStorage.getItem('kb-inst') } catch { return false } })
  if (installed || device === 'desktop' || off) return null
  return <div className="card inst"><Tap scale={0.98} className="go" onClick={() => go('/install')}><AppMark /><span><b>앱으로 쓰기</b><em>{device === 'ios' ? '홈 화면에 추가하면 앱처럼 열려요' : '안드로이드 앱을 바로 설치해요'}</em></span></Tap><Tap scale={0.85} className="ib" aria-label="닫기" onClick={() => { try { localStorage.setItem('kb-inst', '1') } catch { /* 저장 못 해도 닫는다 */ } setOff(true) }}>{Icon.x}</Tap></div>
}
const AppMark = () => <svg className="mark" viewBox="0 0 512 512" aria-hidden><rect width="512" height="512" rx="130" fill="var(--ink)" /><g transform="rotate(-14 256 256)"><rect x="90" y="236" width="332" height="40" rx="20" fill="var(--card)" /><circle cx="338" cy="176" r="54" fill="var(--v2)" /></g></svg>
function Install({ wide }: { wide: boolean }) {
  const [by, setBy] = useState<'ios' | 'android'>(device === 'android' ? 'android' : 'ios')
  const steps = by === 'ios' ? ['사파리에서 이 페이지를 열어 주세요', '화면 아래 공유 버튼을 눌러 주세요', "'홈 화면에 추가'를 눌러 주세요"] : ['아래 버튼으로 앱 파일을 내려받아 주세요', "'출처를 알 수 없는 앱' 안내가 나오면 이번만 허용해 주세요", '설치가 끝나면 K-BIAS를 열어 주세요']
  return (
    <><Bar wide={wide} title="앱으로 쓰기" />
      <div className="page prose">
        <h1 className="iss">휴대폰에 두고<br />바로 열어 보세요</h1>
        <div className="filters"><Seg id="inst" value={by} onChange={setBy} items={[['ios', '아이폰'], ['android', '안드로이드']]} /></div>
        <ol className="steps">{steps.map((s, i) => <li key={s}><i>{i + 1}</i><span>{s}</span></li>)}</ol>
        {by === 'android' && <><a className="btn tap" href={APK} onClick={() => haptic('medium')}>안드로이드 앱 내려받기</a><p className="note foot">약 1MB예요. 플레이 스토어에 올리기 전이라 파일로 설치해요. 다른 앱에서 기사를 공유할 때 K-BIAS를 고르면 바로 재 드려요.</p></>}
        {by === 'ios' && <p className="note foot">앱 스토어에 올리기 전이라 홈 화면에 추가하는 방식으로 써요. 화면과 기능은 앱과 같아요.</p>}
      </div></>
  )
}

/** 한 사건에서 왼쪽으로 읽히는 제목과 오른쪽으로 읽히는 제목이 함께 나온 이슈 */
interface Side { x: Issue; l: Article; r: Article }
const sides = (v: View): Side[] => v.feed.issues.flatMap((x) => {
  const A = x.a.map((i) => v.art.get(i)).filter((a): a is Article => a?.l !== undefined).sort((a, b) => a.l! - b.l!), l = A[0], r = A[A.length - 1]
  return l && r && l.o !== r.o && l.l! <= -EVEN && r.l! >= EVEN ? [{ x, l, r }] : []
}).sort((a, b) => gap(v, b) - gap(v, a))
const gap = (v: View, s: Side) => (s.r.l! - s.l.l! + Math.min(s.x.n, 10) * 3) * Math.exp(-(v.feed.at - s.x.d) / (18 * H))
function SplitHero({ v, s }: { v: View; s: Side }) {
  const d = useMemo(() => tilts(v, s.x), [v, s]), name = (o: string) => v.feed.outlets[o]?.name ?? o
  return (
    <Tap scale={0.985} className="card heroc" onClick={() => go(`/issue/${s.x.id}`)}>
      <span className="k">같은 일, 좌우로 갈린 제목</span>
      <span className="vs">{[s.l, s.r].map((a) => <span key={a.i}><b className="sidet">{tiltText(a.l!)}</b><em>{name(a.o)}</em><span className="ttl">{glue(parseTitle(a.t).clean)}</span></span>)}</span>
      <Strip items={d} names={name} tilt />
      <span className="meta">{s.x.n}곳 보도<i />{ago(s.x.d)}</span>
    </Tap>
  )
}

function Hero({ v, x }: { v: View; x: Issue }) {
  const d = useMemo(() => dots(v, x), [v, x]), A = x.a.map((i) => v.art.get(i)!).filter(Boolean).sort((a, b) => a.p - b.p)
  const lo = A[0], hi = A[A.length - 1], name = (o: string) => v.feed.outlets[o]?.name ?? o
  if (!lo || !hi) return null
  return (
    <Tap scale={0.985} className="card heroc" onClick={() => go(`/issue/${x.id}`)}>
      <span className="k">많이 보도되고 표현이 갈린 이슈</span>
      <span className="vs"><span><Pct p={lo.p} size="s" /><em>{name(lo.o)}</em><span className="ttl"><Marked title={lo.t} a={lo} /></span></span><span><Pct p={hi.p} size="s" /><em>{name(hi.o)}</em><span className="ttl"><Marked title={hi.t} a={hi} /></span></span></span>
      <Strip items={d} names={name} />
      <span className="meta">{x.n}곳 보도<i />{ago(x.d)}</span>
    </Tap>
  )
}

const MINE: Record<Mine['side'], string> = { L: '왼쪽으로 읽히는 제목을 더 많이 봤어요', R: '오른쪽으로 읽히는 제목을 더 많이 봤어요', M: '좌우 제목을 고르게 봤어요' }
const count3 = (n: Mine['n']) => `좌\u00a0${n.L} · 중간\u00a0${n.M} · 우\u00a0${n.R}`
/** 정치 제목을 몇 개 보고 나면, 한쪽만 보고 있지 않은지 알려 준다 */
function MineCard() {
  const m = mine(useSeen())
  if (m.pol.length < MIN_SEEN) return null
  return (
    <Tap scale={0.985} className="card heroc" onClick={() => go('/mine')}>
      <span className="k">이번 주 내가 본 정치 제목 {m.pol.length}개</span>
      <span className="say">{MINE[m.side]}</span>
      <Strip items={m.pol.map((x) => ({ o: x.i, p: x.l }))} names={() => '제목'} tilt />
      <span className="meta">{count3(m.n)}{m.side !== 'M' && <><i /><b>반대쪽 제목 보기</b></>}</span>
    </Tap>
  )
}
function MinePage({ v, wide }: { v: View; wide: boolean }) {
  const s = useSeen(), m = useMemo(() => mine(s), [s]), [sel, setSel] = useState<string | null>(null), enough = m.pol.length >= MIN_SEEN
  // 권한 제목을 눌러 봐도 목록이 바로 바뀌지 않게, 들어올 때 한 번만 고른다
  const [pick] = useState(() => others(v.feed.articles, s, enough ? m.side : 'M', (i) => v.issueOf.get(i)?.id, v.feed.at))
  const D = m.pol.map((x) => ({ o: x.i, p: x.l })), of = new Map(s.map((x) => [x.i, x.o])), past = s.map((x) => v.art.get(x.i)).filter((a): a is Article => !!a).slice(0, 20)
  const avg = s.length ? Math.round(s.reduce((a, x) => a + x.p, 0) / s.length) : 0, all = Math.round(v.feed.articles.reduce((a, x) => a + x.p, 0) / Math.max(1, v.feed.articles.length))
  return (
    <><Bar wide={wide} title="내가 본 제목" />
      <div className="page detail">
        <h1 className="iss">{enough ? MINE[m.side] : '아직 본 정치 제목이 적어요'}</h1>
        <p className="lead">{enough ? `최근 7일 동안 눌러 본 정치 제목 ${m.pol.length}개예요 · ${count3(m.n)}` : `정치 제목을 ${MIN_SEEN}개 넘게 눌러 보면 어느 쪽이 많았는지 알려 드려요.`}</p>
        {enough && <div className="card pad"><Strip big tilt items={D} names={(i) => v.feed.outlets[of.get(i) ?? '']?.name ?? '제목'} sel={sel ?? D[0].o} onSel={setSel} /></div>}
        {pick.length > 0 && <><h2>{!enough || m.side === 'M' ? '가운데에서 담백하게 쓴 제목' : `${m.side === 'L' ? '오른쪽' : '왼쪽'}으로 읽히는 제목도 있어요`}</h2><div className="list">{pick.map((a) => <ArticleRow key={a.i} v={v} a={a} />)}</div></>}
        {past.length > 0 && <><h2>내가 본 기사</h2><p className="note">평균 프레이밍 {avg}% · 전체 기사 평균은 {all}%예요.</p><div className="list">{past.map((a) => <ArticleRow key={a.i} v={v} a={a} />)}</div></>}
        {s.length > 0 && <Tap className="btn sub full" onClick={() => { haptic(); forget(); say('본 기록을 지웠어요') }}>본 기록 지우기</Tap>}
        <p className="note foot">본 기록은 이 기기에만 7일 동안 남고 어디에도 보내지 않아요.</p>
      </div></>
  )
}

function News({ v }: { v: View }) {
  const [sec, setSec] = useState(''), [by, setBy] = useState<'new' | 'plain' | 'much'>('new'), [lr, setLr] = useState<'' | 'L' | 'M' | 'R'>(''), [n, setN] = useState(40), end = useRef<HTMLDivElement>(null)
  const list = useMemo(() => v.feed.articles.filter((a) => (!sec || a.s === sec) && (sec !== 'politics' || !lr || (a.l !== undefined && sideOf(a.l) === lr)) && (by === 'new' || (!a.k && a.d > v.feed.at - 12 * H))).sort((a, b) => by === 'new' ? b.d - a.d : by === 'plain' ? a.p - b.p : b.p - a.p), [v, sec, by, lr])
  useEffect(() => { const o = new IntersectionObserver((e) => { if (e[0].isIntersecting) setN((x) => x + 40) }, { rootMargin: '800px' }); if (end.current) o.observe(end.current); return () => o.disconnect() }, [list])
  return (
    <div className="page">
      <h1 className="solo">새 기사</h1>
      <div className="filters stick"><Chips id="nsec" value={sec} onChange={(s) => { setSec(s); setN(40) }} items={SECTIONS} /><Seg id="nby" value={by} onChange={(s) => { setBy(s); setN(40) }} items={[['new', '최신'], ['plain', '담백한'], ['much', '많이 얹은']]} />{sec === 'politics' && <Seg id="nlr" value={lr} onChange={(s) => { setLr(s); setN(40) }} items={[['', '좌우 모두'], ['L', '좌편향'], ['M', '중간'], ['R', '우편향']]} />}</div>
      {by !== 'new' && <p className="note">최근 12시간 기사 가운데 골랐어요.</p>}
      <div className="list">{list.slice(0, n).map((a) => <ArticleRow key={a.i} v={v} a={a} />)}</div>
      {list.length > n && <div ref={end} className="sk" style={{ height: 90 }} />}
    </div>
  )
}

/** 넣은 글과 겹치는 낱말이 많은 기사. 짧게 넣으면 검색처럼 쓸 수 있다 */
const grams2 = (s: string) => { const t = s.replace(/[^가-힣A-Za-z0-9一-龥]/g, ''), o = new Set<string>(); for (let i = 0; i + 2 <= t.length; i++) o.add(t.slice(i, i + 2)); return o }
const overlap = (a: Set<string>, b: Set<string>) => { let n = 0; for (const x of a) if (b.has(x)) n++; return n / Math.max(1, Math.min(a.size, b.size)) }
const gramsOf = new WeakMap<Article, Set<string>>()
const grams3 = (a: Article) => { let g = gramsOf.get(a); if (!g) gramsOf.set(a, g = grams2(a.t)); return g }
function similar(v: View, text: string): Article[] {
  const q = grams2(text); if (q.size < 1) return []
  return v.feed.articles.flatMap((a) => { if (a.t === text) return []; const g = grams3(a); let k = 0; for (const x of q) if (g.has(x)) k++; const s = k / q.size; return s >= (q.size <= 4 ? 1 : 0.42) ? [{ a, s }] : [] }).sort((x, y) => y.s - x.s || y.a.d - x.a.d).slice(0, 8).map((x) => x.a)
}
const SAMPLES = ['시의회, 버스요금 200원 인상안 의결', '결국 터졌다…버스요금 폭탄에 서민만 피눈물', '국민의힘 "민주당, 민생 외면한 폭주"', '민주당 "국민의힘, 민생 외면한 폭주"']
function Check({ v, init }: { v: View; init: string }) {
  const [t, setT] = useState(init), ta = useRef<HTMLTextAreaElement>(null)
  useEffect(() => { if (init) setT(init) }, [init])
  useEffect(() => { const e = ta.current; if (e) { e.style.height = 'auto'; e.style.height = `${e.scrollHeight}px` } }, [t])
  // 글자가 먼저 찍히고, 점수와 비슷한 기사는 바로 뒤따른다
  const late = useDeferredValue(t), url = /^https?:\/\/\S+$/.test(late.trim()) ? late.trim() : ''
  const hit = url ? v.feed.articles.find((a) => a.u.replace(/^https?:\/\/(www\.|m\.)?/, '').split(/[?#]/)[0] === url.replace(/^https?:\/\/(www\.|m\.)?/, '').split(/[?#]/)[0]) : null
  const text = (hit ? hit.t : url ? '' : late).trim(), ready = text.replace(/\s/g, '').length >= 6
  const near = useMemo(() => similar(v, text), [v, text]), known = hit ?? v.feed.articles.find((x) => x.t === text), own = useFine(ready && !known ? text : '')
  return (
    <div className="page">
      <h1 className="solo">제목을 넣으면<br />바로 재 드려요</h1>
      <div className="card inp">
        <textarea id="headline" ref={ta} rows={2} maxLength={200} value={t} placeholder="기사 제목이나 찾을 말을 넣어 주세요" aria-label="기사 제목이나 찾을 말" onChange={(e) => setT(e.target.value.replace(/\n/g, ' '))} />
        {t && <Tap scale={0.85} className="ib clr" aria-label="지우기" onClick={() => { setT(''); ta.current?.focus() }}>{Icon.x}</Tap>}
      </div>
      {!t && <div className="samples"><p className="note">예시로 먼저 볼까요?</p>{SAMPLES.map((s) => <Tap key={s} className="card smp" onClick={() => setT(s)}>{s}</Tap>)}</div>}
      <AnimatePresence mode="popLayout">
        {ready && (known || own.ready) && <motion.div key="res" className="card res" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }} transition={SPRING}><Breakdown title={text} a={known ?? own.fine} /></motion.div>}
      </AnimatePresence>
      {near.length > 0 && <><h2>{ready ? '비슷한 기사' : '찾은 기사'}</h2><div className="list">{near.map((a) => <ArticleRow key={a.i} v={v} a={a} />)}</div></>}
      {url && !hit && <div className="empty"><b>이 주소의 기사는 아직 없어요</b><p>기사 제목을 복사해 넣으면 바로 잴 수 있어요.</p></div>}
      <p className="note foot">넣은 글은 이 기기에서만 계산하고 어디에도 보내지 않아요.</p>
    </div>
  )
}

interface OS { id: string; n: number; m: number; lv: number[]; pn: number; t: number; lr: number[] }
function useOutletStats(days = 7): OS[] {
  const { daily } = useStore()
  return useMemo(() => {
    const by = new Map<string, number[]>()
    if (daily) for (const d of Object.keys(daily.days).sort().slice(-days)) for (const [o, r] of Object.entries(daily.days[d])) { const c = by.get(o) ?? [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; r.forEach((x, i) => { c[i] += x }); by.set(o, c) }
    return [...by].map(([id, r]) => ({ id, n: r[0], m: Math.round(r[1] / r[0]), lv: r.slice(2, 6), pn: r[6], t: r[6] ? r[7] / r[6] : 0, lr: r.slice(8) }))
  }, [daily, days])
}
const Levels = ({ s }: { s: OS }) => <span className="lv" role="img" aria-label={LEVELS.map((L, i) => `${L.short} ${Math.round((s.lv[i] / s.n) * 100)}%`).join(', ')}>{s.lv.map((x, i) => x > 0 && <i key={i} className={`l${i}`} style={{ flexGrow: x }} title={`${LEVELS[i].short} ${Math.round((x / s.n) * 100)}%`} />)}</span>
/** 언론사 평균 기울기. 평균은 가운데에 몰리므로 ±40%까지만 펼쳐 그린다. 세로줄은 전체 평균 */
const SPAN = 40, MIN_POL = 15
const meanTilt = (st: OS[]) => { const l = st.filter((s) => s.pn >= MIN_POL); return l.length ? l.reduce((a, s) => a + s.t, 0) / l.length : 0 }
const Lean = ({ s, mean }: { s: OS; mean: number }) => { const at = (x: number) => `${50 + Math.max(-SPAN, Math.min(SPAN, x)) / SPAN * 48}%`; return <span className="leanline" role="img" aria-label={`정치 제목 평균 ${side1(s.t)}`}><em className="c" /><em className="avg" style={{ left: at(mean) }} /><motion.i initial={{ left: '50%' }} animate={{ left: at(s.t) }} transition={{ type: 'spring', stiffness: 120, damping: 20 }} /></span> }
const side1 = (t: number) => { const r = Math.round(t); return r === 0 ? '0%' : `${r < 0 ? '좌' : '우'} ${Math.abs(r)}%` }
const share3 = (s: OS) => `좌 ${Math.round((s.lr[0] / s.pn) * 100)}% · 중간 ${Math.round((s.lr[1] / s.pn) * 100)}% · 우 ${Math.round((s.lr[2] / s.pn) * 100)}%`
function Outlets({ v }: { v: View }) {
  const st = useOutletStats(), [what, setWhat] = useState<'lean' | 'frame'>('lean'), [by, setBy] = useState<'name' | 'plain' | 'much'>('name')
  const mean = meanTilt(st), tl = st.filter((s) => s.pn >= MIN_POL && v.feed.outlets[s.id]).sort((a, b) => a.t - b.t)
  const list = st.filter((s) => s.n >= 30 && v.feed.outlets[s.id]).sort((a, b) => by === 'name' ? v.feed.outlets[a.id].name.localeCompare(v.feed.outlets[b.id].name, 'ko') : by === 'plain' ? a.m - b.m : b.m - a.m)
  return (
    <div className="page">
      <h1 className="solo">언론사별 제목 습관</h1>
      <p className="lead">{what === 'lean' ? '정치 기사 제목이 평균적으로 어느 진영에 유리하게 읽혔는지예요. 왼쪽부터 놓았어요.' : '최근 7일 기사 제목에 해석이 얼마나 얹혔는지 평균을 냈어요. 기사 품질을 뜻하지 않아요.'}</p>
      <div className="filters"><Seg id="owhat" value={what} onChange={setWhat} items={[['lean', '좌우 기울기'], ['frame', '프레이밍']]} /></div>
      {what === 'lean' ? <>
        <div className="legend"><span><i className="sw dotk" />언론사 평균</span><span><i className="sw linek" />전체 평균 {side1(mean)}</span></div>
        <div className="list">{tl.map((s) => (
          <Tap key={s.id} scale={0.98} className="row" onClick={() => go(`/outlet/${s.id}`)}>
            <span className="body"><span className="ttl one">{v.feed.outlets[s.id].name}</span><Lean s={s} mean={mean} /><span className="meta">{share3(s)}</span></span><span className="pct t">{side1(s.t)}</span>
          </Tap>))}
        </div>
        {!tl.length && <div className="empty"><p>정치 기사를 모으는 중이에요.</p></div>}
        <p className="note foot">최근 7일 정치 제목이 {MIN_POL}개를 넘은 곳만 보여 드려요. 언론사가 밝힌 입장이 아니라 제목에서 잰 값이고, 그 주에 어떤 일이 있었는지에 따라 전체가 한쪽으로 움직일 수 있어요. 그래서 전체 평균과 함께 보는 게 좋아요.</p>
      </> : <>
      <div className="filters"><Seg id="oby" value={by} onChange={setBy} items={[['name', '가나다순'], ['plain', '담백한 순'], ['much', '많이 얹은 순']]} /></div>
      <div className="legend">{LEVELS.map((L, i) => <span key={i}><i className={`sw l${i}`} />{L.short}</span>)}</div>
      <div className="list">{list.map((s) => (
        <Tap key={s.id} scale={0.98} className="row" onClick={() => go(`/outlet/${s.id}`)}>
          <span className="body"><span className="ttl one">{v.feed.outlets[s.id].name}</span><Levels s={s} /><span className="meta">기사 {s.n.toLocaleString()}개</span></span><span className="pct m">{s.m}<small>%</small></span>
        </Tap>))}
      </div>
      <p className="note foot">기사가 30개를 넘은 곳만 보여 드려요.</p>
      </>}
    </div>
  )
}

function OutletPage({ v, id, wide }: { v: View; id: string; wide: boolean }) {
  const o = v.feed.outlets[id], st = useOutletStats(), s = st.find((x) => x.id === id), mean = meanTilt(st), [n, setN] = useState(30)
  const list = v.feed.articles.filter((a) => a.o === id)
  return (
    <><Bar wide={wide} title={o.name} />
      <div className="page">
        {s && <div className="card pad"><div className="hero-pct"><div className="n">{s.m}<small>%</small></div><div><b>최근 7일 평균</b><p>{o.type} · 기사 {s.n.toLocaleString()}개</p></div></div><Levels s={s} />
          <div className="legend">{LEVELS.map((L, i) => <span key={i}><i className={`sw l${i}`} />{L.short} {Math.round((s.lv[i] / s.n) * 100)}%</span>)}</div></div>}
        {s && s.pn >= MIN_POL && <div className="card pad leancard"><div className="hero-pct"><div className="n sm">{side1(s.t)}</div><div><b>정치 제목의 좌우 평균</b><p>전체 평균은 {side1(mean)}예요</p></div></div><Lean s={s} mean={mean} /><div className="ends3"><span>좌편향</span><span>가운데</span><span>우편향</span></div><p className="note">정치 제목 {s.pn.toLocaleString()}개 · {share3(s)}</p></div>}
        <h2>최근 기사</h2>
        <div className="list">{list.slice(0, n).map((a) => <ArticleRow key={a.i} v={v} a={a} showOutlet={false} />)}</div>
        {list.length > n && <Tap className="btn sub" onClick={() => setN(n + 30)}>더 보기</Tap>}
      </div></>
  )
}

function IssuePage({ v, x, wide }: { v: View; x?: Issue; wide: boolean }) {
  const [sel, setSel] = useState<string | null>(null), [pick, setPick] = useState<'t' | 'p'>('t'), name = (o: string) => v.feed.outlets[o]?.name ?? o
  const t = useMemo(() => (x ? tilts(v, x) : []), [v, x]), hasT = t.length >= 2, m = hasT ? pick : 'p'
  const d = useMemo(() => (!x ? [] : m === 't' ? t : dots(v, x)), [v, x, t, m])
  useEffect(() => setSel(null), [x?.id, m])
  if (!x) return null
  const A = x.a.map((i) => v.art.get(i)).filter((a): a is Article => !!a).sort((a, b) => m === 't' ? (a.l ?? 999) - (b.l ?? 999) : a.p - b.p)
  const P = A.filter((a) => a.l !== undefined).sort((a, b) => a.l! - b.l!), L = P[0], R = P[P.length - 1], M = P.filter((a) => sideOf(a.l!) === 'M').sort((a, b) => a.p - b.p)[0]
  const three = ([['좌', L && sideOf(L.l!) === 'L' ? L : null], ['중간', M], ['우', R && sideOf(R.l!) === 'R' ? R : null]] as const).filter((z): z is readonly [typeof z[0], Article] => !!z[1])
  return (
    <><Bar wide={wide} right={<Tap scale={0.88} className="ib" aria-label="공유" onClick={() => share(`${x.h}\n${x.n}개 언론사 제목의 프레이밍 ${x.lo}~${x.hi}%`, `/issue/${x.id}`)}>{Icon.share}</Tap>} />
      <div className="page detail">
        <h1 className="iss">{glue(x.h)}</h1>
        <p className="lead">{x.n}곳이 보도했어요 · {ago(x.d)} · 가장 담백한 편인 {name(x.ho)} 제목이에요</p>
        <div className="card pad">{hasT && <Seg id={`is-${wide}`} value={m} onChange={setPick} items={[['t', '좌우 기울기'], ['p', '프레이밍']]} />}<Strip key={m} big tilt={m === 't'} items={d} names={name} sel={sel ?? d[d.length - 1]?.o} onSel={setSel} /></div>
        {three.length >= 2 && <><h2>좌·중·우 제목 비교</h2><div className="three">{three.map(([k, a]) => <Tap key={k} scale={0.98} className="card" onClick={() => go(`/a/${a.i}`)}><b className="sidet">{tiltText(a.l!)}</b><span className="ttl"><Marked title={a.t} a={a} /></span><span className="meta">{name(a.o)}<i />프레이밍 {a.p}%</span></Tap>)}</div></>}
        {x.w.length > 1 && <><h2>여러 곳이 함께 쓴 말</h2><div className="words">{x.w.map((w) => <span key={w}>{w}</span>)}</div></>}
        <h2>제목 {A.length}개 나란히 보기</h2>
        <div className="list">{A.map((a) => <ArticleRow key={a.i} v={v} a={a} />)}</div>
      </div></>
  )
}

function ArticleSheet({ v, a }: { v: View; a: Article }) {
  const x = v.issueOf.get(a.i), name = v.feed.outlets[a.o]?.name ?? a.o
  useEffect(() => saw(a), [a.i])
  const alt = x ? x.a.map((i) => v.art.get(i)!).filter((b) => b && b.i !== a.i && b.o !== a.o && b.p <= a.p - 10).sort((p, q) => p.p - q.p)[0] : undefined
  return (
    <>
      <p className="src">{name}<i />{ago(a.d)}{a.k && <><i />의견 글</>}</p>
      <Breakdown title={a.t} a={a}>
        <div className="acts"><a className="btn tap" href={a.u} target="_blank" rel="noopener noreferrer" onClick={() => haptic('medium')}>원문 읽기</a><Tap className="btn sub" onClick={() => share(`${a.t}\n${name} · 프레이밍 ${a.p}%${a.l !== undefined ? ` · 좌우 ${tiltText(a.l)}` : ''}`, `/a/${a.i}`)}>공유하기</Tap></div>
        {alt && <><h3>같은 사건을 더 담백하게 쓴 제목</h3><div className="list in"><ArticleRow v={v} a={alt} /></div></>}
      </Breakdown>
      {x && <Tap className="btn sub full" onClick={() => go(`/issue/${x.id}`)}>{x.n}곳 제목 나란히 보기</Tap>}
      <p className="note foot">제목의 표현만 잰 값이에요. 기사 내용이 맞는지 틀린지를 뜻하지 않아요.</p>
    </>
  )
}

function About({ wide, v }: { wide: boolean; v: View }) {
  const { frame: e, lean: le } = v.feed.e ?? { frame: MODEL_EVAL as Record<string, number>, lean: LEAN_EVAL }
  return (
    <><Bar wide={wide} title="어떻게 재나요" />
      <div className="page prose">
        <h1 className="iss">누가 썼는지는 보지 않고<br />어떻게 썼는지만 봐요</h1>
        <p>프레이밍 %는 제목이 사실 위에 해석을 얼마나 얹었는지를 나타내요. 0%에 가까우면 누가, 무엇을, 언제만 전한 제목이고, 100%에 가까우면 읽는 사람의 판단을 대신 정해 주는 제목이에요.</p>
        <h2>좌편향·우편향은 이렇게 재요</h2>
        <p>국내 정치 제목만 재요. 민주당·조국혁신당·진보당 등 진보 진영에 유리하게 읽히면 좌편향, 국민의힘·개혁신당 등 보수 진영에 유리하게 읽히면 우편향이에요. 어느 진영의 주장을 실었는지, 어느 쪽에 부정적이거나 좋은 말을 붙였는지를 봐요.</p>
        <p>한쪽 정치인의 말을 그대로 전한 제목도 반론이 없으면 살짝 기운 것으로 봐요. 기자나 언론사의 생각을 뜻하지 않아요.</p>
        <h2>이런 표현이 프레이밍을 움직여요</h2>
        <ul className="plainlist">{[['평가하는 말', '꼼수, 강행, 볼모처럼 잘잘못을 먼저 정하는 말'], ['감정을 건드리는 말', '충격, 공포, 피눈물처럼 느낌을 앞세우는 말'], ['싸움으로 그리는 말', '맹공, 내홍처럼 의견 차이를 전투로 바꾸는 말'], ['부풀리는 비유', '폭탄, 늪처럼 크기를 키우는 말'], ['따옴표에 실은 주장', '한쪽 주장만 그대로 옮긴 제목'], ['궁금증을 낚는 말', '핵심을 숨기고 누르게 하는 말']].map(([a, b]) => <li key={a}><b>{a}</b><span>{b}</span></li>)}</ul>
        <h2>중립을 지키려고 이렇게 해요</h2>
        <ul className="plainlist"><li><b>언론사 이름을 가리고 재요</b><span>점수 계산에는 제목만 들어가요.</span></li><li><b>좌우에 같은 자를 대요</b><span>두 진영의 이름을 맞바꿔도 프레이밍 %는 그대로이고, 좌우는 크기가 같고 방향만 바뀌어요.</span></li><li><b>정당 색을 피했어요</b><span>화면 색이 어느 쪽으로도 읽히지 않게 했어요.</span></li><li><b>한 언론사에 한 표만 줘요</b><span>이슈 점수는 언론사별 가운데 값으로 내요.</span></li></ul>
        <h2>얼마나 정확한가요?</h2>
        <p>실제 기사 제목 {((e.train ?? 0) + (e.n ?? 0)).toLocaleString()}개를 언론사를 가린 채 AI가 6단계로 읽고 기준을 만들었어요. {e.n ? `그중 학습에 쓰지 않은 ${e.n}개로 확인했어요.` : '지금은 새로 들어온 기사로 시험지를 다시 만들고 있어요.'}</p>
        {e.n ? <div className="stats"><div><b>{Math.round((e.within1 ?? 0) * 100)}%</b><span>6단계 중 한 단계 안으로 맞힌 비율</span></div><div><b>{Math.round((e.auc2 ?? 0) * 100)}%</b><span>두 제목 중 해석을 얹은 쪽을 맞힌 비율</span></div><div><b>±{Math.round(e.mae ?? 0)}%p</b><span>평균 오차</span></div></div> : null}
        {le.n ? <><p>좌우는 정치 제목 {(le.train + le.n).toLocaleString()}개로 만들고, 그중 따로 떼어 둔 {le.n}개로 확인했어요.</p>
          <div className="stats"><div><b>{Math.round(le.pair * 100)}%</b><span>좌편향과 우편향 제목을 나란히 두고 방향을 맞힌 비율</span></div><div><b>{Math.round(le.ok * 100)}%</b><span>기울었다고 말했을 때 맞은 비율</span></div><div>{le.say ? <><b>{Math.round(le.wrong * le.say)}개</b><span>기울었다고 말한 {le.say}개 중 방향을 거꾸로 말한 제목</span></> : <><b>{Math.round(le.wrong * 100)}%</b><span>방향을 거꾸로 말한 비율</span></>}</div></div></> : null}
        <p>사람 전문가가 검증한 값은 아직 아니에요. 그래서 몇 %p 차이보다는 나란히 놓고 비교하는 데 쓰는 게 좋아요.</p>
        <h2>이런 건 못 재요</h2>
        <ul className="plainlist"><li><b>사실 여부</b><span>담백한 제목도 틀릴 수 있어요.</span></li><li><b>빠진 내용</b><span>무엇을 쓰지 않았는지는 제목만으로 알 수 없어요.</span></li><li><b>비꼬는 말</b><span>반어나 말장난은 자주 놓쳐요.</span></li></ul>
        <h2>어디서 가져오나요?</h2>
        <p>{Object.values(v.feed.outlets).map((o) => o.name).join(', ')}이 공개한 RSS와 뉴스 사이트맵에서 제목과 링크를 가져와요. 기사 본문은 싣지 않고 원문으로 연결해 드려요.</p>
        {!installed && <Tap className="btn sub" onClick={() => go('/install')}>앱으로 쓰기</Tap>}
      </div></>
  )
}
