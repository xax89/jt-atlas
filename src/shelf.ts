import { formatPeriod } from './chronology'
import catalog from './catalog.generated.json'
import paper from './reading.json'
import legacy from './book.json'
import type { Card, Story } from './model'
import { themesFor } from './themes'
export { layers } from './themes'
export type DebtCase = {
  id: string
  country: string
  group: string
  ref: [string, string]
  period: [string, string]
  annual: [number | null, number | null]
  caution?: string
}
export type Figure = {
  cases?: DebtCase[]
  observations?: string
  ref: string
  title: string
  note: string
  source?: string
  unit?: string
  values?: Record<string, number>
  period?: string
  kind?: string
  columns?: string[]
  data?: (string | number)[][]
}
export type Chapter = { key: string; path: string; chapter: string; bytes: number }
export type ReadingBody = {
  id: string
  detail: string
  view?: string
  caution?: string
  figures: Figure[]
  verification?: { source: string; url: string }[]
  guide?: {
    part: string
    illustrations: [afterParagraph: number, caption: string][]
    years?: number[]
    correctionUrl?: string
  }
}
export type Item = {
  id: string
  chapter: string
  ref: string
  title: string
  summary: string
  places: Record<string, string>
  topics: string[]
  terms: string[]
  years: number[]
  links?: [string, string, string][]
  goods?: Record<string, Record<string, string>>
  figures: Omit<Figure, 'data' | 'note'>[]
}
export type Volume = {
  originalTitle?: string
  title: string
  code: string
  author: string
  edition: string
  entries: Item[]
  packs: Chapter[]
}
export const volumes = catalog as unknown as Volume[]
export const titles: Record<string, string> = {
  w: '圖解簡明世界局勢',
  ...Object.fromEntries(volumes.map((b) => [b.code, b.title])),
}
export const items = volumes.flatMap((v) => v.entries)
export const entries = new Map(items.map((e) => [e.id, e]))
export const bookOf = (id: string) => (entries.has(id.split('@')[0]) ? id[0] : 'w')
export const owner = (id: string) => volumes.find((v) => v.code === bookOf(id))
export const edition = (id: string) => owner(id)?.edition || '2020 年版'
export const chapterOf = (id: string) => owner(id)?.packs.find((p) => p.chapter === entries.get(id)?.chapter)
export const shortName = (id: string) => titles[bookOf(id)]
export const displayDate = (e: Item) => formatPeriod(e.years)
export const goodsName = (s: string) =>
  s
    .trim()
    .replace(/大豆/g, '黃豆')
    .replace(/^(石油|原油（石油）)$/, '原油')
    .replace(/^煤炭$/, '煤')
export function labelFor(id: string): string {
  const [key, n] = id.split('@')
  const fig = entries.get(key)?.figures[Number(n)]
  if (fig) return labelFor(key) + ' · ' + fig.ref + ' ' + fig.title
  const entry = entries.get(id)
  if (entry) return '《' + shortName(id) + '》' + entry.ref
  const page = /^p\d+$/.test(id) ? +id.slice(1) : legacy.find((s) => s.id === id)?.page
  return page ? '《圖解簡明世界局勢》書頁 ' + page + ' · PDF ' + (page + 4) : ''
}
export function excerpt(id: string) {
  const entry = entries.get(id)
  const page = /^p\d+$/.test(id) ? paper.find((p) => p.page === +id.slice(1)) : undefined
  const event = legacy.find((s) => s.id === id)
  return entry?.summary || page?.fig || page?.body || event?.summary || ''
}
export const kindFor = (id: string) => entries.get(id)?.topics[0] || '閱讀'
export const goodsFor = (item: Item) => Object.keys(item.goods || {}).map(goodsName)
export const products = [...new Set(items.flatMap(goodsFor))]
export const relatedGoods = (id: string) => {
  const item = entries.get(id)
  if (!item) return []
  return [
    ...new Set([
      ...goodsFor(item),
      ...products.filter((x) => goodsName(item.title + item.terms.join(' ')).includes(x)),
    ]),
  ]
}
// A directed flow requires both a named product and a bilateral source.
const traded: Record<string, string[]> = {
  'a-10-3': ['管線供氣及替代壓力', '原油供應轉向亞洲', '2022年印度增購俄油'],
  'b-02': ['鐵礦砂供應', '原油供應', '天然氣供應'],
  'b-20': ['煤及液化天然氣出口'],
  'b-23': ['煤炭供應', '液化天然氣供應'],
  'b-26': ['銅礦供應'],
  'b-27': ['供應黃豆', '供應油菜籽'],
  'b-32': ['供應電子零件與設備', '供應液化天然氣'],
  'b-34': ['供應鐵礦石與煤'],
  'b-36': ['輸送原油', '供應石油產品'],
  'b-62': ['供應冬季南瓜', '跨季節供應南瓜', '反季節南瓜出口'],
  'b-63': ['小麥出口'],
  'b-67': ['小麥供應'],
  'b-68': ['稻米出口'],
  'b-71': ['輸出玫瑰', '供應切花'],
  'b-73': ['蝦類供應'],
  'b-74': ['供應碎米'],
  'b-75': ['稻米應急供應'],
  'c-03': ['鋁土礦供應與出口稅變動'],
  'c-11': ['輸出錫精礦供冶煉'],
  'c-12': ['精煉鋅供應美國進口需求'],
  'c-13': ['供應工業化時期進口需求'],
  'c-14': ['中亞管線供氣', '管線氣供應'],
  'c-20': ['美國供應墨西哥進口飼料玉米'],
  'c-21': ['供應香米', '稻穀出口'],
  'c-22': ['中國輪胎業用膠帶動泰國供應'],
}
export function productMap(s: Story, product: string): Story {
  if (!product) return s
  const e = entries.get(s.id)
  const fields = Object.entries(e?.goods || {}).filter(([g]) => goodsName(g) === product)
  if (!fields.length) return { ...s, links: s.links.filter((l) => l[2] === '比較') }
  const places = Object.assign({}, ...fields.map(([, p]) => p))
  return {
    ...s,
    places,
    links: s.links.filter(([a, b, t]) => places[a] && places[b] && (t === '供應' || t === '比較')),
  }
}
export function toStory(e: Item): Story {
  const links: Story['links'] = []
  for (const [a, b, rel] of e.links || []) {
    if (!e.places[a] || !e.places[b] || a === b) continue
    const type = /比較|對照|並列/.test(rel)
      ? '比較'
      : traded[e.id]?.includes(rel)
        ? '供應'
        : /會場|地點|舉辦地/.test(rel)
          ? '地點'
          : /導致|促使/.test(rel)
            ? '影響'
            : '互動'
    if (!links.some(([x, y]) => x === a && y === b)) links.push([a, b, type])
  }
  // Co-occurrence is indexed even without a line. Only the editor may assert a link.
  return {
    id: e.id,
    n: 0,
    page: 0,
    title: e.title,
    summary: e.summary,
    places: e.places,
    links,
    terms: e.terms,
    time: e.years.length ? [[displayDate(e), e.title, 0]] : [],
    detail: e.summary,
  }
}
export const additional = items.map(toStory)
export const topicOf = (s: Story) => {
  if (!s.n) return [...new Set([...(entries.get(s.id)?.topics || []), ...themesFor(s.id)])]
  const tags = [s.n < 29 ? '政治' : s.n < 48 ? '經濟' : '社會']
  const text = [s.title, ...s.terms, s.summary].join(' ')
  if (/油價|石油|油氣|原油|天然氣|能源|電廠|核能|發電|煤炭|頁岩油|產油/.test(text)) tags.push('能源')
  if (/人口|移民|移工|難民|壽命|少子|生育|高齡|出生率/.test(text)) tags.push('人口')
  if (/製造|企業|產業|供應|零件|市場|農業|商品|出口|生產|汽車|金融|科技|觀光|工廠|貿易/.test(text))
    tags.push('產業')
  if (s.time.some(([when]) => Number(when.slice(0, 4)) < 2000) || /殖民|帝國|戰後|獨立|二戰/.test(text))
    tags.push('歷史')
  return [...tags, ...themesFor(s.id)]
}
export const blankScope = {
  books: [] as string[],
  layers: [] as string[],
  product: '',
  lo: 0,
  hi: 0,
  undated: false,
  metric: '',
}
export type Scope = typeof blankScope
export function byScope(s: Story, q: Scope) {
  if (q.books.length && !q.books.includes(bookOf(s.id))) return false
  if (q.layers.length && !q.layers.some((layer) => topicOf(s).includes(layer))) return false
  if (q.product && !matchesProduct(s, q.product)) return false
  if (!q.lo && !q.hi) return true
  const ys = entries.get(s.id)?.years || s.time.map((t) => Number(t[0].slice(0, 4))).filter(Boolean)
  return ys.length ? Math.max(...ys) >= (q.lo || -Infinity) && Math.min(...ys) <= (q.hi || Infinity) : q.undated
}
export function matchesProduct(s: Story, product: string) {
  const item = entries.get(s.id)
  if (item?.goods && Object.keys(item.goods).length) return goodsFor(item).includes(goodsName(product))
  if (relatedGoods(s.id).includes(product)) return true
  const name = goodsName(product)
  const aliases: Record<string, string[]> = {
    原油: ['原油', '油價', '石油', '產油國', '頁岩油'],
    黃豆: ['黃豆', '大豆'],
    煤: ['煤炭', '燃煤', '煤礦'],
  }
  return (aliases[name] || [name]).some((k) =>
    (s.title + ' ' + s.terms.join(' ') + ' ' + s.summary).includes(k),
  )
}
export const toggle = (list: string[], key: string) =>
  list.includes(key) ? list.filter((k) => k !== key) : [...list, key]
export const crossIds = (c: Card) => c.refs || []
