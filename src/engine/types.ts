import type { Section } from '../../collector/feeds.ts'
/** 사이트가 내려받는 데이터 모양. 이름을 짧게 해서 용량을 줄인다. */
export interface Article { i: string; o: string; t: string; u: string; d: number; p: number; s: Section; b?: 1; x?: 1; k?: 'opinion'; f?: number; /** 분야를 짐작으로 붙였다 */ g?: 1 }
export interface Issue { id: string; h: string; ho: string; s: Section; a: string[]; n: number; lo: number; md: number; hi: number; d: number; w: string[] }
export interface Feed { v: 1; at: number; outlets: Record<string, { name: string; type: string; home: string }>; articles: Article[]; issues: Issue[] }
/** 날짜별·언론사별 누적: [기사 수, 점수 합, 담백, 살짝, 꽤, 많이] */
export interface Daily { v: 1; m?: string; days: Record<string, Record<string, number[]>> }
export interface Status { at: number; feeds: { o: string; u: string; ok: boolean; n: number; ms: number; e?: string }[] }
