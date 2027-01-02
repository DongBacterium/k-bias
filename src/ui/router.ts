import { useSyncExternalStore } from 'react'
/** 주소는 #/… 로 둔다. 기사 창은 아래 화면을 그대로 둔 채 위에 겹쳐 연다 */
let depth = 0
export const path = () => location.hash.replace(/^#/, '') || '/'
export function go(p: string, _sheet = false) { if (path() !== p) { depth++; location.hash = p } }
export function replace(p: string) { history.replaceState(null, '', '#' + p); dispatchEvent(new HashChangeEvent('hashchange')) }
export function back(fallback = '/') { if (depth > 0) { depth--; history.back() } else replace(fallback) }
export const usePath = () => useSyncExternalStore((f) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, path)
/** 안드로이드 앱의 뒤로 가기 버튼이 부른다. 첫 화면이면 false를 돌려줘 앱을 나가게 한다 */
;(globalThis as { __back?: () => boolean }).__back = () => { if (path() === '/') return false; back(); return true }
