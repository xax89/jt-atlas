import test from 'node:test'
import assert from 'node:assert/strict'
import { pageIndex, findPages, tables } from '../src/readingIndex'
import { chartFor, isValidPlot } from '../src/chartModel'

const plotOf = (page: number) => pageIndex.get(page)!.plot
test('圖表集逐頁對應比較表，保留文字對讀與統計口徑不同的表格', () => {
  const pages = findPages({ group: '圖表集' })
  assert.deepEqual(
    pages.map((p) => p.page),
    [33, 39, 78, 118, 123, 132, 148, 164, 215, 261, 274, 276, 293, 300, 310, 320, 333, 339, 360, 382, 399],
  )
  for (const page of pages) {
    assert.ok(page.plot && isValidPlot(page.plot))
    assert.ok(page.table && page.table.foot)
  }
  assert.equal(findPages({ group: '比較表' }).length, 41)
  for (const page of [49, 55, 405]) {
    assert.ok(pageIndex.get(page)?.table)
    assert.equal(plotOf(page), undefined)
  }
  assert.deepEqual(
    findPages({ needle: '圓餅圖' }).map((p) => p.page),
    [276, 310],
  )
  assert.deepEqual(
    findPages({ needle: '折線圖' }).map((p) => p.page),
    [293, 399],
  )
})
test('折線圖保留不等距年份與小數，拒絕倒序與缺值', () => {
  const line = plotOf(399)
  const payments = plotOf(293)
  assert.ok(line?.kind === '折線圖' && payments?.kind === '折線圖')
  assert.deepEqual(
    line.points.map((p) => [p.year, p.value]),
    [
      [1973, 0.3],
      [1983, 0.66],
      [2003, 80],
      [2011, 110],
      [2015, 158],
    ],
  )
  assert.deepEqual(
    payments.points.map((p) => p.value),
    [23.6, 171.6, 478],
  )
  assert.equal(isValidPlot({ ...line, points: [...line.points].reverse() }), false)
  const t = tables.find((t) => t.page === 293)!
  const invalid = chartFor({ ...t, rows: t.rows.map((r) => [r[0], '資料未列', r[2]]) })
  assert.ok(!invalid || !isValidPlot(invalid))
})
test('排放比例由單一占比計算，紓困金額加總後才四捨五入', () => {
  const emissions = plotOf(310)
  const aid = plotOf(276)
  assert.ok(emissions?.kind === '圓環圖' && aid?.kind === '圓環圖')
  assert.equal(emissions.slices.at(-1)?.share, 37.47)
  assert.equal(
    emissions.slices
      .slice(0, 3)
      .reduce((a, b) => a + b.share, 0)
      .toFixed(2),
    '50.85',
  )
  assert.equal(aid.total, 150)
  assert.deepEqual(
    aid.slices.map((s) => s.amount),
    [95, 55],
  )
  assert.deepEqual(
    aid.slices.map((s) => s.share.toFixed(2)),
    ['63.33', '36.67'],
  )
  assert.equal(isValidPlot({ ...emissions, slices: emissions.slices.slice(0, 5) }), false)
})
test('軍費切換基準不改原表順序，進出口兩側各自標明國家', () => {
  const defense = plotOf(33)
  const trade = plotOf(215)
  assert.ok(defense?.kind === '橫條圖' && trade?.kind === '雙向長條圖')
  assert.deepEqual(
    defense.metrics.map((m) => m.bars[0].label),
    ['美國', '俄羅斯'],
  )
  assert.equal(pageIndex.get(33)?.table?.rows[0][0], '美國')
  assert.deepEqual(
    trade.products.find((p) => p.name === '大豆'),
    { name: '大豆', sell: { country: '巴西', share: 45 }, buy: { country: '中國', share: 63 } },
  )
})
test('百格圖每項皆為一百份，人口與面積保留單位與南北對照順序', () => {
  const food = plotOf(320)
  const korea = plotOf(118)
  assert.ok(food?.kind === '百格圖' && korea?.kind === '橫條圖')
  assert.deepEqual(
    food.foods.map((f) => f.loss + f.kept),
    [100, 100, 100],
  )
  assert.deepEqual(
    korea.metrics.map((m) => [m.unit, ...m.bars.flatMap((b) => [b.label, b.value])]),
    [
      ['萬人', '北韓', 2570, '南韓', 5124],
      ['萬平方公里', '北韓', 12.3, '南韓', 9.9],
    ],
  )
})
