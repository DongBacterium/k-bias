import type { Section } from '../../collector/feeds.ts'
import type { Span } from './explain.ts'
/** 사이트가 내려받는 데이터 모양. 이름을 짧게 해서 용량을 줄인다. */
export interface Article { i: string; o: string; t: string; u: string; d: number; p: number; s: Section; b?: 1; x?: 1; k?: 'opinion'; f?: number; /** 분야를 짐작으로 붙였다 */ g?: 1; /** 좌우 기울기 −97(좌)~97(우). 국내 정치 제목에만 있다 */ l?: number; /** 프레이밍 점수를 만든 말 */ w?: Span[]; /** 좌우 방향을 만든 말 */ y?: Span[]; /** 큰 모델을 쓰지 못해 가벼운 엔진으로 임시로 쟀다 */ z?: 1 }
export interface Issue { id: string; h: string; ho: string; s: Section; a: string[]; n: number; lo: number; md: number; hi: number; d: number; w: string[] }
/** 시험지로 잰 정확도 */
export interface Evals { frame: Record<string, number>; lean: Record<string, number> }
export interface Feed { v: 1; at: number; /** 점수를 매긴 엔진 */ m?: string; /** 이름표와 다듬기 규칙의 지문 */ r?: string; /** 그 엔진의 정확도 */ e?: Evals; outlets: Record<string, { name: string; type: string; home: string }>; articles: Article[]; issues: Issue[]; /** 첫 화면용 작은 피드(first.json)에만 있다: 전체 기사 수와 골라 둔 속보, 좌우로 갈린 이슈, 표현이 갈린 이슈 */ part?: { n: number; only: boolean; brk: string[]; split?: string; top?: string } }
/** 날짜별·언론사별 누적: [기사 수, 점수 합, 담백, 살짝, 꽤, 많이, 정치 기사 수, 좌우 합, 좌, 중간, 우] */
export interface Daily { v: 1; m?: string; days: Record<string, Record<string, number[]>> }
export interface Status { at: number; feeds: { o: string; u: string; ok: boolean; n: number; ms: number; /** 가장 새 기사의 시각. 오래 멈춘 피드를 찾을 때 본다 */ d?: number; e?: string }[] }
