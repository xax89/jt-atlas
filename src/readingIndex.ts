import entries from './reading.json'
import tables from './tables.json'
import annual from './annual.json'
import { chartFor, isValidPlot } from './chartModel'
import { normalize, num, chapter, topics } from './model'

export { tables, annual }
export const groups = ['全部', '圖解與旁欄', '圖表集', '比較表', '校註'] as const
export type PageFilter = {
  topic: number
  bookPlace: string
  section: string
  needle: string
  group: string
}
export const clearPages: PageFilter = { topic: 0, bookPlace: '', section: '', needle: '', group: '全部' }
export function pageKind(p: number) {
  return p < 26 ? '卷首' : p < 184 ? '政治' : p < 306 ? '經濟' : '社會'
}
export const reading = entries.map((r) => {
  const table = tables.find((x) => x.page === r.page)
  const candidate = table && chartFor(table)
  const plot = candidate && isValidPlot(candidate) ? candidate : undefined
  const months = annual.filter((x) => x.page === r.page)
  const section = pageKind(r.page)
  const label = r.n
    ? chapter(r.n) + '篇 ' + num(r.n) + ' · ' + topics[r.n - 1]
    : months.length
      ? '卷首 · 世界大事'
      : section === '卷首'
        ? '卷首 · 閱讀導引'
        : section + '篇 · 專題導讀'
  const text = normalize(
    [
      label,
      r.title,
      r.body,
      r.fig,
      ...r.places,
      r.check?.[0],
      r.check?.[1],
      plot?.kind,
      plot?.kind === '圓環圖' ? '圓餅圖' : '',
      plot ? '圖表集' : '',
      table?.caption,
      table?.columns.join(' '),
      table?.rows.flat().join(' '),
      table?.foot,
      ...months.map((e) => e.month + ' ' + e.kind + ' ' + e.summary),
    ].join(' '),
  )
  return { ...r, table, plot, months, label, section, text }
})
export const pageIndex = new Map(reading.map((p) => [p.page, p]))
export type BookPage = (typeof reading)[number]
export function matchesSection(r: BookPage, section: string) {
  return !section || section === '全部' || r.section === section || r.months.some((e) => e.kind === section)
}
export function findPages(filter: Partial<PageFilter> = {}) {
  const { group, bookPlace, topic, section, needle } = { ...clearPages, ...filter }
  const q = normalize(needle)
  const jump = /^(pdf|書頁|第)?(\d{1,3})頁?$/.exec(q)
  const number = jump && Number(jump[2]) - (jump[1] === 'pdf' ? 4 : 0)
  return reading.filter(
    (r) =>
      (!topic || r.n === topic) &&
      (!bookPlace || r.places.includes(bookPlace)) &&
      matchesSection(r, section) &&
      (group === '全部' ||
        (group === '圖解與旁欄' && r.fig) ||
        (group === '圖表集' && r.plot) ||
        (group === '比較表' && r.table) ||
        (group === '校註' && r.check)) &&
      (!q || (jump ? r.page === number : r.text.includes(q))),
  )
}
