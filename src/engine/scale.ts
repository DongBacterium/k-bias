/** 점수를 읽는 눈금. 모델 없이도 쓸 수 있게 따로 둔다 */
export type Level = 0 | 1 | 2 | 3
export const LEVELS = [
  { min: 0, name: '담백해요', short: '담백', desc: '사실 전달에 가까운 제목이에요.' },
  { min: 25, name: '살짝 얹었어요', short: '살짝', desc: '해석이나 강조가 조금 들어간 제목이에요.' },
  { min: 45, name: '꽤 얹었어요', short: '꽤', desc: '사실보다 해석이 먼저 읽히는 제목이에요.' },
  { min: 65, name: '많이 얹었어요', short: '많이', desc: '특정한 시선을 강하게 권하는 제목이에요.' },
] as const
export const levelOf = (p: number): Level => (p >= 65 ? 3 : p >= 45 ? 2 : p >= 25 ? 1 : 0)

/** 모델이 낸 값(−2~2)을 화면의 −97~97로 바꾼다. 살짝 기울면 40, 뚜렷하면 80 */
export const leanPct = (v: number) => Math.sign(v) * Math.round(Math.min(97, 40 * Math.abs(v)))
/** 이 안쪽은 치우침이 거의 없다고 본다 */
export const EVEN = 20
export type Side = 'L' | 'M' | 'R'
export const sideOf = (p: number): Side => (p >= EVEN ? 'R' : p <= -EVEN ? 'L' : 'M')
export const SIDE = { L: '좌편향', M: '치우침 거의 없음', R: '우편향' } as const
