/** 한 이슈의 제목들이 함께 쓴 말을 고른다. 화면에 그대로 보이고, 누르면 그 말로 기사를 찾는다 */
import { full, STOP } from './cluster.ts'
import { parseTitle } from './normalize.ts'

const split = (t: string) => full(parseTitle(t).clean).split(/[^가-힣A-Za-z0-9.%]+/).map((w) => w.replace(/^\.+|\.+$/g, '')).filter((w) => w.length >= 2)
/** 이름이 아니라 움직임이나 모양을 나타내는 말, 숫자, 어디에나 나오는 말 */
const VERB = /(?:하|되|하며|하고|하는|되는|해야|됐다|했다|한다|하다|아냐|없다|없어|있어|져|혀|힘든|찾기|지길|알고|보니|어쩌나|[가-힣]{2}[할될한된]|[가-힣][킬릴낼])$/, NOUN = /(?:북한|제한|권한|시한|기한|무한|주한|대한|구치소|브라질|나이키)$/
const DULL = /^(?:\d.*|모든|우리|지금|함께|가능성|없어|막대한|때문|이후|직후|하루|만에|사이|다시|또|곳곳|잇따라|누구|무엇|어디|여러|사람들?|사실상|결국|도대체|진짜|정말|성장하|매우|일이|바로|하면|그런|거의|아직|나의|삶의|속도보다)$/

/** 모은 제목 전체에서 조사 없이 홀로 쓰인 낱말. '하메네이'의 '이'처럼 이름의 끝 글자를 조사로 잘라내지 않으려고 본다 */
export const bare = (titles: string[]) => { const s = new Set<string>(); for (const t of titles) for (const w of split(t)) s.add(w); return s }
function stem(w: string, known: Set<string>) {
  const sure = w.replace(/(?:에서|으로|까지|부터|에게|를|에)$/, ''); if (sure !== w && sure.length >= 2) return sure
  const u = w.replace(/(?:은|는|이|가|을|의|도|로|와|과)$/, '')
  return u !== w && u.length >= 2 && known.has(u) ? u : w
}
export function common(list: { o: string; t: string }[], known: Set<string>, max = 6): string[] {
  const by = new Map<string, Set<string>>(), outs = new Set(list.map((a) => a.o)).size
  for (const a of list) for (const w of split(a.t)) { const u = stem(w, known); if (STOP.has(u) || DULL.test(u) || (VERB.test(u) && !NOUN.test(u))) continue; let z = by.get(u); if (!z) by.set(u, z = new Set()); z.add(a.o) }
  return [...by].filter(([, z]) => z.size >= Math.max(2, outs * 0.5)).sort((a, b) => b[1].size - a[1].size).slice(0, max).map(([w]) => w)
}
