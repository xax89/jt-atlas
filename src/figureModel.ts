import type { Figure } from './shelf'
import { formatValue } from './chartModel'
import type { Plot } from './chartModel'
import { locations } from './model'
export const figureLabel: Record<string, string> = {
  bar: '橫條圖',
  line: '折線圖',
  pie: '圓環圖',
  text: '圖解',
  table: '比較表',
}
export const labelKind = (f: { kind?: string }) => figureLabel[f.kind || 'text'] || '圖解'
// Select the categories named in the question. The reader can change them.
const initialSelection: Record<string, number> = {
  '圖 2.1': 2,
  '圖 2.3': 2,
  '圖 2.12': 2,
  '圖 2.14': 1,
  '圖 2.16': 2,
  '表 2.27': 1,
  '圖 4.1': 2,
  '第 3 章／第 38 題／站內圖序 1d': 4,
}
export function makePlot(f: Figure): Plot | undefined {
  if (
    !f.data?.length ||
    f.data.some((row) => row.length !== 2 || typeof row[1] !== 'number' || !Number.isFinite(row[1]))
  )
    return
  const rows = f.data as [string, number][]
  const unit = f.unit || '',
    context = f.period || '資料年度未列'
  if (f.kind === 'bar')
    return {
      kind: '橫條圖',
      context,
      metrics: [
        {
          title: '數據節選',
          unit,
          bars: rows.map(([label, value]) => ({ label, value, shown: formatValue(value) })),
        },
      ],
    }
  if (f.kind === 'pie' && rows.length <= 12)
    return {
      kind: '圓環圖',
      context,
      total: 100,
      selectedCount: initialSelection[f.ref],
      slices: rows.map(([label, share]) => ({ label, share })),
    }
  if (f.kind === 'line') {
    const points = rows.map(([label, value]) => ({ year: Number(label), value }))
    const n = Math.max(...points.map((p) => p.value))
    const magnitude = 10 ** Math.floor(Math.log10(n || 1))
    const step = ([0.2, 0.25, 0.5, 1, 2, 2.5, 5, 10].find((x) => n <= x * magnitude * 5) || 1) * magnitude
    return { kind: '折線圖', step, unit, points }
  }
}
export function asMetric(f: Figure) {
  if (!['bar', 'pie'].includes(f.kind || '') || !f.data) return
  const cells = f.data.filter(
    ([p, n]) => locations[String(p)]?.[2] && typeof n === 'number' && Number.isFinite(n),
  )
  if (cells.length < 2 || new Set(cells.map((c) => c[0])).size !== cells.length) return
  return Object.fromEntries(cells) as Record<string, number>
}
export function matchesObservation(period: string, lo: number, hi: number, includeUndated: boolean) {
  if (!lo && !hi) return true
  const dates = [...period.matchAll(/(?:1[5-9]|20|21)\d{2}/g)]
  if (!dates.length) return includeUndated
  const start = lo || -Infinity,
    end = hi || Infinity
  return dates.some((m, i) => {
    const next = dates[i + 1]
    const tail = period.slice(m.index! + 4, next?.index)
    const a = +m[0]
    const b = next && /[–—−~至到～-]/.test(tail) ? +next[0] : a + (/^\s*年代/.test(tail) ? 9 : 0)
    return a <= end && b >= start
  })
}
// Mark observation years explicitly. A printing date or a number within a value
// column is not an observation.
const oldYears: Record<number, string> = {
  33: '2018 年',
  46: '2014 年',
  61: '1948、1967 年戰後',
  74: '1960 至 2000 年代',
  123: '2018 年估值',
  132: '1948–1949、1956、1967、1973 年',
  148: '2019 年估值',
  164: '2018 年',
  168: '2019 年前後',
  183: '截至 2019 年',
  202: '2019 年',
  261: '2018–2019 年',
  274: '2010–2011 年',
  276: '2018 年',
  300: '2008 年',
  333: '2016 年、2050 年推估',
}
export function legacyPeriod(page: number, rows: string[][]) {
  if (oldYears[page]) return oldYears[page]
  const columns: Record<number, number[]> = {
    49: [1],
    78: [0],
    99: [1, 2],
    293: [0],
    339: [1, 2],
    360: [0],
    382: [0],
    399: [0],
  }
  const ys = [
    ...new Set(
      rows.flatMap((r) => (columns[page] || []).flatMap((k) => r[k]?.match(/(?:1[5-9]|20|21)\d{2}/g) || [])),
    ),
  ].sort()
  return ys.length ? ys.join('、') + ' 年' : ''
}
