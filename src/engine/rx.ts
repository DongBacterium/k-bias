/**
 * 정규식을 만든다. 아이폰 iOS 16.3까지는 뒤돌아보기 (?<!…) (?<=…) 를 몰라서, 코드에 그대로 적으면 화면 전체가 열리지 않는다.
 * 그런 기기에서는 뒤돌아보기만 빼고 쓴다. 기기에서 어림으로 재는 값이 조금 달라질 뿐이고, 모은 기사의 점수는 수집기가 잰 것이라 같다.
 */
export function rx(source: string, flags = ''): RegExp {
  try { return new RegExp(source, flags) } catch { return new RegExp(plain(source), flags) }
}
export function plain(s: string): string {
  let out = '', i = 0
  while (i < s.length) {
    if (s[i] === '\\') { out += s.slice(i, i + 2); i += 2; continue }
    if (s[i] === '[') { const j = shut(s, i); out += s.slice(i, j); i = j; continue }
    if (/^\(\?<[!=]/.test(s.slice(i, i + 4))) { let d = 0; do { if (s[i] === '\\') i++; else if (s[i] === '[') i = shut(s, i) - 1; else if (s[i] === '(') d++; else if (s[i] === ')') d--; i++ } while (d > 0 && i < s.length); continue }
    out += s[i++]
  }
  return out
}
/** [ 로 연 글자 묶음이 끝난 다음 자리 */
function shut(s: string, i: number) { for (i++; i < s.length && s[i] !== ']'; i++) if (s[i] === '\\') i++; return i + 1 }
/** 배열의 at(-1)도 오래된 기기에 없다 */
export const last = <T>(a: T[]): T | undefined => a[a.length - 1]
