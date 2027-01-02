import { motion } from 'motion/react'
import { useMemo, type ReactNode } from 'react'
import { lean, leanWhy } from '../engine/lean.ts'
import { CAT_LABEL, type Cat } from '../engine/lexicon.ts'
import { EVEN, levelOf, LEVELS, SIDE, sideOf } from '../engine/scale.ts'
import { score } from '../engine/score.ts'
import { Count, Marked, Tilt, type Scored } from './parts.tsx'

/** 점수와 이유. 기사 창과 재보기 화면이 함께 쓴다 */
export function Breakdown({ title, a, children }: { title: string; /** 언어 모델이 이미 낸 값. 없으면 낱말 엔진으로 잰다 */ a?: Scored; children?: ReactNode }) {
  const r = useMemo(() => {
    const q = score(title), t = q.clean, pct = a?.p ?? q.pct
    // 모델이 짚은 말이 사전에도 있으면 어떤 종류의 표현인지 함께 알린다
    const kind = (s: number, e: number) => { const h = q.hits.find((x) => x.cat !== 'quote' && x.cat !== 'punct' && x.start < e && x.end > s); return h && CAT_LABEL[h.cat as Cat]?.name }
    const why = a?.w ? a.w.map(([s, e, n]) => ({ key: `${s}`, name: t.slice(s, e), points: n, desc: kind(s, e) ?? '', words: [] as string[], own: true }))
      : a && a.p < 25 ? [] : q.reasons.filter((x) => x.points > 0).map((x) => ({ ...x, own: false }))
    return { pct, level: levelOf(pct), why: why.sort((x, y) => y.points - x.points), clean: t }
  }, [title, a]), l = useMemo(() => (a ? a.l ?? null : lean(title)), [a, title])
  const side = useMemo(() => {
    if (l === null) return []
    const y = (a?.y ?? []).map(([s, e]) => r.clean.slice(s, e)), hit = (k: string, x: string) => x.includes(k) || k.includes(x)
    // 모델이 짚은 말이 있으면, 낱말 사전이 찾은 말은 모델도 짚은 것만 남긴다
    const w = leanWhy(title, l).map((x) => (y.length && x.kind === 'word' ? { ...x, words: x.words.filter((k) => y.some((z) => hit(k, z))) } : x)).filter((x) => x.words.length > 0 || (x.kind === 'tone' && !y.length))
    const rest = y.filter((z) => !w.some((x) => x.words.some((k) => hit(k, z))))
    return rest.length ? [...w, { text: w.length ? '이 말에서도 방향이 느껴져요' : '이 말에서 방향이 느껴져요', words: rest }] : w
  }, [title, l, a, r])
  const L = LEVELS[r.level], max = Math.max(12, ...r.why.map((x) => x.points))
  return (
    <>
      <div className="hero-pct"><div className="n"><Count to={r.pct} /><small>%</small></div><div><b>{L.name}</b><p>{L.desc}</p></div></div>
      <div className="gauge" aria-hidden><motion.i className={`l${r.level}`} initial={false} animate={{ width: `${r.pct}%` }} transition={{ type: 'spring', stiffness: 120, damping: 20 }} />{[25, 45, 65].map((x) => <em key={x} style={{ left: `${x}%` }} />)}</div>
      {l !== null ? <div className="side"><div><b>{SIDE[sideOf(l)]}{Math.abs(l) >= EVEN && <> <Count to={Math.abs(l)} />%</>}</b><p>{l <= -EVEN ? '진보 진영에 유리하게 읽혀요' : l >= EVEN ? '보수 진영에 유리하게 읽혀요' : '어느 진영 편으로도 읽히지 않아요'}</p></div><Tilt l={l} big /></div>
        : <p className="side none">국내 정치 제목이 아니라서 좌우는 재지 않았어요.</p>}
      <p className="quoted"><Marked title={title} a={a} /></p>
      {children}
      {a?.wait ? <div className="sk why-wait" role="status" aria-label="이유를 찾는 중" /> : <>
      {side.length > 0 && <><h3>왜 {SIDE[sideOf(l!)]}인가요?</h3><ul className="why side-why">{side.map((x) => <li key={x.text}><b>{x.text}</b>{x.words.length > 0 && <p>{x.words.map((w) => <mark key={w} className="m1">{w}</mark>)}</p>}</li>)}</ul></>}
      <h3>왜 프레이밍이 {r.pct}%인가요?</h3>
      {r.why.length ? <>
        {r.why[0].own && <p className="lead">이 말을 빼고 다시 재면 점수가 이만큼 내려가요.</p>}
        <ul className="why">{r.why.map((x) => (
          <li key={x.key}>
            <div><b>{x.name}</b><span>{x.own ? '−' : '+'}{x.points}{x.own && '%p'}</span></div>
            <div className="bar"><motion.i className="up" initial={{ width: 0 }} animate={{ width: `${(x.points / max) * 100}%` }} transition={{ type: 'spring', stiffness: 140, damping: 22 }} /></div>
            {(x.desc || x.words.length > 0) && <p>{x.words.length > 0 && x.key !== 'quote' && <>{x.words.slice(0, 4).map((w) => <mark key={w} className="m1">{w}</mark>)} </>}{x.desc}</p>}
          </li>))}</ul></> : <p className="lead">{r.pct < 25 ? '사실 위에 얹은 표현이 거의 없어요.' : '한두 낱말이 아니라 제목 전체의 흐름에서 해석이 느껴져요.'}</p>}
      </>}
    </>
  )
}
export default Breakdown
