import type tables from './tables.json'

export type SourceTable = (typeof tables)[number]
export type Bar = { label: string; value: number; shown: string; detail?: string }
export type Metric = { title: string; unit: string; bars: Bar[] }
type ChartData =
  | { kind: '橫條圖'; metrics: Metric[]; context: string }
  | { kind: '折線圖'; relativeYears?: boolean; points: { year: number; value: number }[]; unit: string; step: number }
  | {
      kind: '圓環圖'
      slices: { label: string; share: number; amount?: number }[]
      selectedCount?: number
      total: number
      context: string
    }
  | { kind: '雙向長條圖'; products: { name: string; sell: Trade; buy: Trade }[] }
  | { kind: '分組長條圖'; rounds: { month: string; us: number; cn: number; gap: string }[] }
  | { kind: '百格圖'; foods: { name: string; loss: number; kept: number }[] }
  | { kind: '時間軸'; events: { date: string; title: string; note: string }[] }
type Trade = { country: string; share: number }
export const formatValue = (value: number) => value.toLocaleString('zh-TW', { maximumFractionDigits: 8 })
function quantity(text: string) {
  // Read only the explicitly mapped column, never a number inside an arbitrary paragraph.
  const m = /^(?:約\s*)?([\d,]+(?:\.\d+)?)\s*(?:%|億|萬|萬人|萬平方公里|份|年)?$/.exec(text)
  return m ? Number(m[1].replaceAll(',', '')) : NaN
}
function trade(text: string): Trade {
  const [country, percent] = (text || '').trim().split(/\s+/)
  return { country, share: quantity(percent) }
}
function makeBars(t: SourceTable, column: number, title: string, unit: string, detail?: number): Metric {
  const bars = t.rows.map((row) => ({
    label: row[0],
    value: quantity(row[column]),
    shown: row[column],
    detail: detail === undefined ? undefined : row[detail],
  }))
  return { title, unit, bars: bars.sort((a, b) => b.value - a.value) }
}

export function chartFor(t: SourceTable): ChartData | undefined {
  const { page, rows } = t
  if (!rows.length || rows.some((r) => !r.length || r.length !== t.columns.length)) return
  if (page === 118 && (rows.length < 3 || t.columns.length < 3)) return
  const bars = (context: string, ...metrics: Metric[]): ChartData => ({ kind: '橫條圖', context, metrics })
  switch (page) {
    case 33:
      return bars('2018 年', makeBars(t, 1, '軍費總額', '十億美元'), makeBars(t, 2, '占 GDP 比例', '%'))
    case 39:
      return bars('書中所列成員', makeBars(t, 1, '成員數', '個', 2))
    case 118:
      return bars(
        '原書概數',
        ...[2, 1].map((i) => ({
          title: rows[i][0],
          unit: i === 2 ? '萬人' : '萬平方公里',
          bars: [1, 2].map((j) => {
            const value = quantity(rows[i][j])
            return { label: t.columns[j], detail: rows[0][j], value, shown: '約 ' + formatValue(value) }
          }),
        })),
      )
    case 123:
      return bars('2018 年估值', makeBars(t, 2, '人均 GDP', '美元'), makeBars(t, 1, '人口', '萬人'))
    case 148:
    case 164:
      return bars(page === 148 ? '2019 年估值' : '2018 年', makeBars(t, 2, '人均 GDP', '美元', 1))
    case 274:
      return bars('2010–2011 年', makeBars(t, 2, '紓困規模', '億歐元', 1))
    case 300:
      return bars('2008 年 9 月', makeBars(t, 1, '股市跌幅', '%'))
    case 333: {
      const all = makeBars(t, 1, '全球人口', '65 歲以上占比', 2)
      const global = all.bars.filter((b) => b.label.includes('全球')).reverse()
      const thresholds = all.bars.filter((b) => b.label.includes('門檻')).reverse()
      return bars(
        '65 歲以上',
        { title: '全球人口', unit: '%', bars: global },
        { title: '各國分類門檻', unit: '%', bars: thresholds },
      )
    }
    case 339: {
      const metric = makeBars(t, 3, '通過至生效', '年')
      for (const bar of metric.bars) {
        const row = rows.find((r) => r[0] === bar.label)!
        bar.detail = row[1] + ' → ' + row[2]
      }
      return bars('按年份相減', metric)
    }
    case 293:
    case 399:
      return {
        kind: '折線圖',
        unit: page === 293 ? '億元' : '萬台',
        step: page === 293 ? 100 : 40,
        points: rows.map(([year, amount]) => ({ year: Number(year), value: quantity(amount) })),
      }
    case 276: {
      const total = rows.reduce((sum, row) => sum + quantity(row[1]), 0)
      return {
        kind: '圓環圖',
        context: '2018 年 · 億歐元',
        total,
        slices: rows.map(([label, value]) => {
          const amount = quantity(value)
          return { label, amount, share: (amount / total) * 100 }
        }),
      }
    }
    case 310: {
      const parts = rows.map(([label, share]) => ({ label, share: quantity(share) }))
      const sum = parts.reduce((s, d) => s + Math.round(d.share * 100), 0)
      return {
        kind: '圓環圖',
        context: '占全球排放量 · 統計年未列',
        total: 100,
        slices: [...parts, { label: '其他地區', share: (10000 - sum) / 100 }],
      }
    }
    case 215:
      return {
        kind: '雙向長條圖',
        products: rows.map(([name, sell, buy]) => ({ name, sell: trade(sell), buy: trade(buy) })),
      }
    case 261:
      return {
        kind: '分組長條圖',
        rounds: rows.map(([month, us, cn, gap]) => ({ month, us: quantity(us), cn: quantity(cn), gap })),
      }
    case 320:
      return {
        kind: '百格圖',
        foods: rows.map(([name, loss, kept]) => ({ name, loss: quantity(loss), kept: quantity(kept) })),
      }
    case 78:
    case 132:
    case 360:
    case 382:
      return { kind: '時間軸', events: rows.map(([date, title, note]) => ({ date, title, note })) }
  }
}

// The paper table is always a usable fallback if a later edition changes a unit or column.
export function isValidPlot(plot: ChartData): boolean {
  const valid = (n: number) => Number.isFinite(n) && n >= 0
  switch (plot.kind) {
    case '折線圖':
      return (
        plot.points.length > 1 &&
        plot.points.every(
          ({ value, year }, i) => valid(value) && valid(year) && (!i || year > plot.points[i - 1].year),
        )
      )
    case '圓環圖':
      return (
        plot.total > 0 &&
        plot.slices.length > 1 &&
        plot.slices.every((s) => valid(s.share)) &&
        Math.abs(plot.slices.reduce((sum, d) => sum + d.share, 0) - 100) < 1e-6
      )
    case '橫條圖':
      return plot.metrics.every((m) => m.bars.length && m.bars.every((b) => Number.isFinite(b.value)))
    case '雙向長條圖':
      return plot.products.every((p) =>
        [p.sell, p.buy].every((x) => x.country && valid(x.share) && x.share <= 100),
      )
    case '百格圖':
      return plot.foods.every(
        (f) => Number.isInteger(f.loss) && valid(f.loss) && valid(f.kept) && f.kept + f.loss === 100,
      )
    case '分組長條圖':
      return plot.rounds.every((r) => valid(r.us) && valid(r.cn))
    case '時間軸':
      return plot.events.every((e) => e.date && e.title && e.note)
  }
}
export type Plot = ChartData
