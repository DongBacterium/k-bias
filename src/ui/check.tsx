import { AnimatePresence, motion } from 'motion/react'
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { grams2 } from '../engine/front.ts'
import { parseTitle } from '../engine/normalize.ts'
import type { Article } from '../engine/types.ts'
import { Breakdown } from './breakdown.tsx'
import type { View } from './data.ts'
import { useFine } from './fine.ts'
import { ArticleRow, Icon, SPRING, Tap } from './parts.tsx'

/** 넣은 글과 겹치는 낱말이 많은 기사. 짧게 넣으면 검색처럼 쓸 수 있다 */
const gramsOf = new WeakMap<Article, Set<string>>()
const grams3 = (a: Article) => { let g = gramsOf.get(a); if (!g) gramsOf.set(a, g = grams2(a.t)); return g }
function similar(v: View, text: string, known?: Article | null): Article[] {
  const q = grams2(text); if (q.size < 1) return []
  return v.feed.articles.flatMap((a) => { if (a.t === text || a === known) return []; const g = grams3(a); let k = 0; for (const x of q) if (g.has(x)) k++; const s = k / q.size; return s >= (q.size <= 4 ? 1 : 0.42) ? [{ a, s }] : [] }).sort((x, y) => y.s - x.s || y.a.d - x.a.d).slice(0, 8).map((x) => x.a)
}
/** 따옴표 모양이나 띄어쓰기만 다른 제목은 같은 기사로 보고, 수집할 때 큰 모델이 잰 점수를 그대로 보여 준다 */
const keyOf = (t: string) => parseTitle(t).clean.replace(/[^가-힣A-Za-z0-9\u4e00-\u9fff]/g, '')
const SAMPLES = ['시의회, 버스요금 200원 인상안 의결', '결국 터졌다…버스요금 폭탄에 서민만 피눈물', '국민의힘 "민주당, 민생 외면한 폭주"', '민주당 "국민의힘, 민생 외면한 폭주"']
export default function Check({ v, init }: { v: View; init: string }) {
  const [t, setT] = useState(init), ta = useRef<HTMLTextAreaElement>(null)
  useEffect(() => { if (init) setT(init) }, [init])
  useEffect(() => { const e = ta.current; if (e) { e.style.height = 'auto'; e.style.height = `${e.scrollHeight}px` } }, [t])
  // 글자가 먼저 찍히고, 점수와 비슷한 기사는 바로 뒤따른다
  const late = useDeferredValue(t), url = /^https?:\/\/\S+$/.test(late.trim()) ? late.trim() : ''
  const hit = url ? v.feed.articles.find((a) => a.u.replace(/^https?:\/\/(www\.|m\.)?/, '').split(/[?#]/)[0] === url.replace(/^https?:\/\/(www\.|m\.)?/, '').split(/[?#]/)[0]) : null
  const text = (hit ? hit.t : url ? '' : late).trim(), ready = text.replace(/\s/g, '').length >= 6
  const keys = useMemo(() => new Map(v.feed.articles.map((a) => [keyOf(a.t), a])), [v]), known = hit ?? (ready ? v.feed.articles.find((x) => x.t === text) ?? keys.get(keyOf(text)) : undefined)
  const near = useMemo(() => similar(v, text, known), [v, text, known]), own = useFine(ready && !known ? text : '')
  return (
    <div className="page">
      <h1 className="solo">제목을 넣으면<br />바로 재 드려요</h1>
      <div className="card inp">
        <textarea id="headline" ref={ta} rows={2} maxLength={200} value={t} placeholder="기사 제목이나 찾을 말을 넣어 주세요" aria-label="기사 제목이나 찾을 말" onChange={(e) => setT(e.target.value.replace(/\n/g, ' '))} />
        {t && <Tap scale={0.85} className="ib clr" aria-label="지우기" onClick={() => { setT(''); ta.current?.focus() }}>{Icon.x}</Tap>}
      </div>
      {!t && <div className="samples"><p className="note">예시로 먼저 볼까요?</p>{SAMPLES.map((s) => <Tap key={s} className="card smp" onClick={() => setT(s)}>{s}</Tap>)}</div>}
      <AnimatePresence mode="popLayout">
        {ready && (known || own.ready) && <motion.div key="res" className="card res" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }} transition={SPRING}><Breakdown title={known?.t ?? text} a={known ?? own.fine} /></motion.div>}
      </AnimatePresence>
      {near.length > 0 && <><h2>{ready ? '비슷한 기사' : '찾은 기사'}</h2><div className="list">{near.map((a) => <ArticleRow key={a.i} v={v} a={a} />)}</div></>}
      {url && !hit && <div className="empty"><b>이 주소의 기사는 아직 없어요</b><p>기사 제목을 복사해 넣으면 바로 잴 수 있어요.</p></div>}
      <p className="note foot">넣은 글은 이 기기에서만 계산하고 어디에도 보내지 않아요.</p>
    </div>
  )
}
