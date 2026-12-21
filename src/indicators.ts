import { pageIndex } from './readingIndex'
import { items } from './shelf'
import { locations } from './model'

export type Indicator = {
  key: string
  title: string
  id: string
  figure: number
  unit: string
  values: Record<string, number>
}
export const indicators: Indicator[] = []
for (const page of [33, 123, 148, 164, 274, 300, 310]) {
  const p = pageIndex.get(page)!
  const plot = p.plot
  if (plot?.kind === '橫條圖') {
    for (const m of plot.metrics)
      indicators.push({
        key: 'p' + page + '-' + indicators.length,
        id: 'p' + page,
        figure: 0,
        title:
          (page === 148 ? '東非 · ' : page === 164 ? '中亞 · ' : page === 123 ? '巴爾幹 · ' : '') +
          m.title +
          ' · ' +
          plot.context,
        unit: m.unit,
        values: Object.fromEntries(
          m.bars.filter((b) => locations[b.label]?.[2]).map((b) => [b.label, b.value]),
        ),
      })
  }
}
for (const it of items)
  it.figures.forEach((f, i) => {
    if (f.values)
      indicators.push({
        key: it.id + '.' + i,
        id: it.id,
        figure: i,
        title: f.title + ' · ' + (f.period || '未列年份'),
        unit: f.unit || '',
        values: f.values,
      })
  })
export const metricChoices = Object.fromEntries(
  indicators.filter((m) => Object.keys(m.values).length > 1).map((m) => [m.key, m.title]),
)
export const metricFor = (key: string) => indicators.find((m) => m.key === key)
