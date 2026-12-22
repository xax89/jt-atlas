import { protectedNameBreaks } from './countryParts'
import labels from './originals.json'
import { glossaryAliases } from './glossaryAliases'

// Keep source spellings intact, including the Dutch name used in the book.
export const originals: Readonly<Record<string, string>> = {
  ...labels,
  荷蘭東印度公司: 'Dutch East India Company / ' + labels.荷蘭東印度公司,
  WIC: labels.荷蘭西印度公司,
  GMT: labels.格林威治標準時間,
}
const groups = new Map<string, readonly string[]>()
for (const [key, aliases] of Object.entries(glossaryAliases)) {
  const names = [key, ...aliases]
  for (const name of names) groups.set(name, names)
}
export const canonicalTerm = (name: string) => groups.get(name)?.[0] ?? name
export const termNames = (name: string): readonly string[] => groups.get(name) ?? [name]
export const glossaryKeys = Object.keys(originals).filter((key) => canonicalTerm(key) === key)
export const hasOriginal = (key: string) => Object.hasOwn(originals, key)
export const originalOf = (key: string) => (hasOriginal(key) ? originals[key] : '')
export function termSuffix(key: string) {
  const original = originalOf(key)
  return original && original !== key ? '（' + original + '）' : ''
}
export const bilingual = (key: string) => key + termSuffix(key)

const fold = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s/g, '').replaceAll('臺', '台')
const searchLabels = new Map(
  glossaryKeys.map((key) => [key, termNames(key).map((name) => fold(name + ' ' + originalOf(name))).join('\n')]),
)
export const matchesGloss = (key: string, query: string) =>
  searchLabels.get(canonicalTerm(key))?.includes(fold(query)) ?? false

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
// Prefer a whole term and keep acronym matches out of longer Latin words.
// Keep matching the exact spelling in prose even when the index presents a single entry.
const terms = Object.keys(originals)
  .sort((a, b) => b.length - a.length)
  .map((key) => {
    const before = /^[A-Za-z0-9]/.test(key) ? '(?<![A-Za-z0-9_])' : ''
    const after = /[A-Za-z0-9]$/.test(key) ? '(?![A-Za-z0-9_])' : ''
    return before + escape(key) + after
  })
const matcher = new RegExp(terms.join('|'), 'gu')
const segmenter =
  typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('zh-Hant', { granularity: 'word' }) : undefined

// Avoid turning everyday verbs or economic metaphors into physics definitions.
const scientificContext = new Map<string, RegExp>([
  ['速度', /速率|位移|距離|運動|物體|重力|加速|公尺|公里|秒|波速|光速|流速|風速|板塊|移動/],
  ['密度', /物質|體積|質量|水溫|液體|固體|氣體|岩石|浮力|空氣|海水|大氣/],
  ['動能', /動量|位能|機械能|運動|能量|動力|速度|質量|發電機/],
  ['合力', /作用力|加速度|牛頓|平衡力|受力|摩擦力/],
  ['擴散', /細胞|濃度|分子|粒子|滲透|氣體|溶液|半透膜/],
  ['頻率', /波長|振動|頻譜|赫茲|音調|電磁波|聲波/],
  ['振幅', /波長|振動|頻率|聲波|地震波/],
])

export type GlossPart = { text: string; term?: string; suffix?: string; supplied?: boolean }
export function glossParts(text: string, seen = new Set<string>()): GlossPart[] {
  const result: GlossPart[] = []
  let end = 0
  let breaks: Set<number> | undefined
  let wordBounds: Map<number, string> | undefined
  // Do not split a work title into unrelated concepts, e.g. gold and empire.
  const titles = text.includes('《') ? Array.from(text.matchAll(/《[^《》]+》/gu)) : []
  for (const match of text.matchAll(matcher)) {
    const key = match[0],
      at = match.index
    if (at < end) continue
    if (titles.some((t) => t.index < at && at < t.index + t[0].length && key.length < t[0].length - 2))
      continue
    if (key === '年金' && /[0-9]\s*$/u.test(text.slice(0, at)) && text[at + 2] === '融') continue
    if (key === '海嘯' && text.slice(0, at).endsWith('金融')) continue
    if (key === '雨影' && text[at + 2] === '響') continue
    if (key === '功率' && text[at - 1] === '成') continue
    if (key === '動能' && /成長|發展|經濟|復甦|出口|增長|活動$/.test(text.slice(Math.max(0, at - 2), at))) continue
    if (key === '動量' && text[at + 2] === '產') continue
    if (key === '相變' && text[at - 1] === '互') continue
    const context = scientificContext.get(key)
    if (text !== key && context && !context.test(text)) continue
    if (key === '新政' && text[at + 2] === '府') continue
    if ((key === '外資' || key === '外債') && text[at - 1] === '海') continue
    breaks ??= protectedNameBreaks(text)
    if (breaks.has(at) || breaks.has(at + key.length)) continue
    if (key === '大都' && !/大都與紐約|大都能經通惠河|元代大都|經營大都|元大都/.test(text)) continue
    if (key === '福特' && text.slice(at, at + 4) === '福特汽車') continue
    if (key === '瓊斯' && text.slice(Math.max(0, at - 1), at) === '道') continue
    if (key === '瓦特' && /[千百兆億萬0-9]/.test(text[at - 1] || '')) continue
    // A metal or crop written with one character can also be part of an unrelated word.
    if (key.length === 1) {
      if (!segmenter && text.length !== 1) continue
      wordBounds ??= new Map(Array.from(segmenter?.segment(text) || [], (s) => [s.index, s.segment]))
      if (segmenter && wordBounds.get(at) !== key) continue
    }
    if (key === '里拉' && text.slice(Math.max(0, at - 2), at) === '香格') continue
    if (key === '蘋果' && !/蘋果與高通|蘋果公司|蘋果手機/.test(text.slice(at, at + 8))) continue
    const original = originalOf(key)
    const rest = text.slice(at + key.length)
    const supplied = /^\s*[（(]([^（）()]+)[）)]/u.exec(rest)
    // Include an author's existing spelling and punctuation in the same interactive label.
    const suppliedName = supplied && fold(supplied[1])
    const same = suppliedName && original.split(' / ').some((variant) =>
      fold(variant) === suppliedName || fold(variant.replace(/, [A-Z0-9&+.-]{2,10}$/, '')) === suppliedName,
    )
    const abbreviation =
      supplied && original.endsWith(', ' + supplied[1]) && /^[A-Za-z0-9&+.-]{2,10}$/.test(supplied[1])
    const expand = original !== key && !seen.has(original)
    const keepSupplied = Boolean(same || (abbreviation && !expand))
    let suffix: string | undefined
    if (supplied && keepSupplied) suffix = supplied[0]
    else if (expand) suffix = '（' + original + '）'
    if (at > end) result.push({ text: text.slice(end, at) })
    result.push({ text: key, term: key, suffix, supplied: keepSupplied })
    seen.add(original)
    end = at + key.length + (supplied && (same || abbreviation) ? supplied[0].length : 0)
  }
  if (end < text.length) result.push({ text: text.slice(end) })
  return result
}

// Reuse the text matcher's word boundaries for backlinks (OPEC is not OPEC+).
export function mentionsTerm(text: string | undefined, key: string) {
  if (!text || !termNames(key).some((name) => text.includes(name))) return false
  return glossParts(text).some((part) => part.term && canonicalTerm(part.term) === canonicalTerm(key))
}
