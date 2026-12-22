import assert from 'node:assert/strict'
import test from 'node:test'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import {
  entries,
  items,
  volumes,
  labelFor,
  chapterOf,
  productMap,
  bookOf,
  blankScope,
  byScope,
  layers,
  products,
  goodsName,
} from '../src/shelf'
import type { ReadingBody } from '../src/shelf'
import { allStories, findStory, fullDeck, locations, normalize, personalCards, grades } from '../src/model'
import { pairs, crossCards } from '../src/connections'
import { timelineRows, combineEvents } from '../src/events'
import { makePlot, asMetric, matchesObservation, legacyPeriod } from '../src/figureModel'
import { pageIndex } from '../src/readingIndex'
import { metricFor, metricChoices } from '../src/indicators'
import { isValidPlot } from '../src/chartModel'

test('十三本增訂書目的目錄、章檔、知識、圖說與地名逐筆對應', () => {
  assert.deepEqual(
    volumes.map((v) => [v.entries.length, v.packs.length, v.entries.flatMap((e) => e.figures).length]),
    [
      [39, 12, 116],
      [99, 10, 121],
      [28, 6, 115],
      [70, 12, 46],
      [116, 11, 1706],
      [100, 23, 35],
      [16, 16, 9],
      [24, 24, 0],
      [24, 24, 1],
      [70, 10, 32],
      [57, 11, 108],
      [54, 9, 69],
      [45, 6, 90],
    ],
  )
  assert.equal(entries.size, items.length)
  assert.equal(new Set(allStories.map((s) => s.id)).size, 882)
  for (let n = 1; n <= 83; n++) assert(entries.has('b-' + String(n).padStart(2, '0')))
  for (let n = 1; n <= 14; n++) assert(entries.has('b-app-' + String(n).padStart(2, '0')))
  for (const v of volumes) {
    const found: string[] = []
    for (const pack of v.packs) {
      const bytes = readFileSync('public/chapters/' + pack.path)
      assert.equal(bytes.length, pack.bytes)
      assert(pack.path.includes(createHash('sha256').update(bytes).digest('hex').slice(0, 12)))
      const contents: ReadingBody[] = JSON.parse(bytes.toString())
      for (const row of contents) {
        const e = entries.get(row.id)!
        found.push(e.id)
        assert.equal(e.id[0], v.code)
        assert.equal(chapterOf(e.id), pack)
        assert(row.detail && e.ref && labelFor(e.id).includes(v.title))
        assert.equal(e.summary.split('。').filter(Boolean).length, 3, e.id)
        assert.deepEqual(
          row.figures.map((f) => f.ref),
          e.figures.map((f) => f.ref),
        )
        assert(e.topics.length && e.topics.every((t) => layers.includes(t)))
        assert(e.years.length <= 2 && e.years.every((y) => Number.isInteger(y) && y !== 0))
        assert.deepEqual(
          e.years,
          [...e.years].sort((a, b) => a - b),
        )
        for (const [p, r] of Object.entries(e.places)) assert(locations[p] && r, p)
        for (const [a, b, r] of e.links || []) assert(a !== b && e.places[a] && e.places[b] && r, e.id)
        for (const g of Object.values(e.goods || {}))
          for (const [p, r] of Object.entries(g)) assert(e.places[p] && r, p)
      }
    }
    assert.deepEqual(
      found,
      v.entries.map((e) => e.id),
    )
  }
})

test('每張互動圖的資料表、單位、數值及指標地圖一致', () => {
  let plots = 0,
    tables = 0,
    text = 0,
    paired = 0
  for (const p of volumes.flatMap((v) => v.packs)) {
    const records: ReadingBody[] = JSON.parse(readFileSync('public/chapters/' + p.path, 'utf8'))
    for (const r of records)
      r.figures.forEach((f, i) => {
        const path = r.id + '@' + i
        assert(f.note && f.ref && f.title && labelFor(path).includes(f.ref), path)
        assert.deepEqual(asMetric(f), entries.get(r.id)!.figures[i].values)
        if (asMetric(f)) assert.deepEqual(metricFor(r.id + '.' + i)?.values, asMetric(f))
        if (f.kind === 'paired') {
          paired++
          assert.equal(path, 'e-07-1@0')
          const cases = f.cases!
          assert.equal(cases.length, 48)
          assert.equal(new Set(cases.map((c) => c.id)).size, 48)
          assert.equal(cases.filter((c) => c.group === '通縮型').length, 21)
          assert.equal(cases.filter((c) => c.group === '通膨型').length, 27)
          assert.equal(cases.flatMap((r) => r.annual).filter((n) => n !== null).length, 94)
          for (const row of cases) {
            const item = entries.get(row.id)!
            assert(item.places[row.country], row.country)
            for (const k of [0, 1] as const) {
              assert(row.period[k] && item.figures.some((r) => r.ref === row.ref[k]), row.id)
              assert(row.annual[k] === null ? row.caution : Number.isFinite(row.annual[k]))
            }
          }
          assert.deepEqual(cases.find((c) => c.id === 'e-08-1')!.annual, [26, -21])
          assert.deepEqual(
            cases.filter((c) => c.annual.includes(null)).map((c) => c.id),
            ['e-08-14', 'e-09-27'],
          )
          assert.deepEqual(
            cases.filter((c) => c.annual.includes(0)).map((c) => c.id),
            ['e-08-7', 'e-09-7'],
          )
          return
        }
        if (f.kind === 'text') {
          text++
          return
        }
        assert(f.data?.length && f.data.every((row) => row.length === (f.columns?.length || 2)), path)
        if (f.kind === 'table') {
          tables++
          return
        }
        const plot = makePlot(f)!
        assert(f.unit && f.period && plot && isValidPlot(plot), path)
        const expected = f.data.map((d) => d[1])
        if (plot.kind === '圓環圖')
          assert.deepEqual(
            plot.slices.map((s) => s.share),
            expected,
          )
        else if (plot.kind === '橫條圖')
          assert.deepEqual(
            plot.metrics[0].bars.map((b) => b.value),
            expected,
          )
        else if (plot.kind === '折線圖')
          assert.deepEqual(
            plot.points.map((p) => p.value),
            expected,
          )
        else assert.fail(path)
        plots++
      })
  }
  assert.deepEqual([plots, tables, text, paired], [177, 165, 2105, 1])
  assert(Object.keys(metricChoices).length > 60)
})

test('跨書對讀與跨書卡出處齊全，手改和刪卡在重建時保留', () => {
  assert.equal(pairs.length, 70)
  assert.equal(new Set(pairs.map((p) => p.key)).size, pairs.length)
  assert.equal(fullDeck.length, new Set(fullDeck.map((c) => c.id)).size)
  assert.equal(crossCards.length, pairs.length)
  for (const p of pairs) {
    assert(locations[p.place])
    assert.equal(p.refs.length, p.evidence.length)
    assert(new Set(p.refs.map(bookOf)).size >= 2)
    assert(p.refs.every((id) => !!labelFor(id)))
    const card = crossCards.find((c) => c.id === 'cross-' + p.key)!
    assert.deepEqual(card.refs, p.refs)
    const data = { ['card:' + card.id]: { ...card, q: '個人補充' } }
    assert.equal(personalCards(data).find((c) => c.id === card.id)?.q, '個人補充')
    assert(!personalCards({ ...data, ['delete:' + card.id]: true }).some((c) => c.id === card.id))
  }
  assert.deepEqual(grades, ['忘記', '還不熟', '已熟悉'])
})

test('同一事件合併，來源、年代及單書獨有的地點仍可找到', () => {
  const all = combineEvents(allStories)
  assert.equal(all.length, allStories.length - 6)
  assert(all.find((e) => e.id === 'euro-debt')?.places.德國)
  const single = combineEvents(allStories.filter((s) => byScope(s, { ...blankScope, books: ['a'] })))
  assert(single.some((s) => s.id === 'a-06-2'))
  const ts = timelineRows(allStories, 0, 0)
  assert.equal(ts.filter((r) => r.t === '1997' && r.s.id === 'asian-currency-crisis').length, 1)
  assert.equal(ts.filter((r) => r.t === '1973' && r.s.id === 'a-09-2').length, 1)
  assert.equal(ts.filter((r) => r.t === '2016' && r.s.id === 'brexit').length, 1)
  for (const year of [2014, 2022]) {
    const matches = allStories.filter(
      (s) => s.places.俄羅斯 && byScope(s, { ...blankScope, lo: year, hi: year, layers: ['能源'] }),
    )
    assert(matches.length)
    assert.equal(
      matches.some((s) => s.id === 'a-10-3'),
      year === 2022,
    )
  }
  assert(!byScope(findStory('a-10-3')!, { ...blankScope, books: ['c'] }))
})

test('年份查詢區別觀察點、期間、推估與未標年，不能用出版年替代', () => {
  const p = pageIndex.get(132)!
  const wars = legacyPeriod(132, p.table!.rows)
  assert(matchesObservation(wars, 1973, 1973, false))
  assert(!matchesObservation(wars, 1969, 1969, false))
  assert(!matchesObservation('1960、2010 年', 1975, 1975, false))
  assert(matchesObservation('1960–2010 年', 1975, 1975, false))
  assert(!matchesObservation('未列年份', 2020, 2020, false))
  assert(matchesObservation('未列年份', 2020, 2020, true))
  assert(matchesObservation(legacyPeriod(333, []), 2050, 2050, false))
  assert(matchesObservation('依書中約西元前 1776 年', -1776, -1776, false))
  assert(!matchesObservation('依書中約西元前 1776 年', 1776, 1776, false))
  assert(matchesObservation('16 至 17 世紀', 1633, 1633, false))
  assert(matchesObservation('1459 年', 1459, 1459, false))
  assert(!matchesObservation('距今 12000 年', 12000, 12000, false))
  assert(matchesObservation('1820 年代至 1920 年代，節選', 1927, 1927, false))
  assert(matchesObservation('1936 年 8 月前至 1938 年 4 月', 1937, 1937, false))
})

test('原書十種商品對應供應鏈，保留全球進、出口的獨立分母', () => {
  const rows = pageIndex.get(215)!.table!.rows
  assert.equal(rows.length, 10)
  assert(rows.every(([name]) => products.includes(goodsName(name))))
  assert.deepEqual(
    rows.find(([name]) => goodsName(name) === '黃豆'),
    ['大豆', '巴西 45%', '中國 63%'],
  )
  assert.equal(normalize('臺灣進口大豆'), normalize('台灣進口黃豆'))
  assert.equal(goodsName('石油'), goodsName('原油'))
  assert.notEqual(goodsName('石油產品'), goodsName('原油'))
})
test('供應與比較不混用，加工前後的原油與石油產品分開追蹤', () => {
  const flow = (s: string, p: string) => productMap(findStory(s)!, p).links.filter((row) => row[2] === '供應')
  assert.deepEqual(flow('b-36', '原油'), [['俄羅斯', '荷蘭', '供應']])
  assert.deepEqual(flow('b-36', '石油產品'), [['荷蘭', '德國', '供應']])
  assert.deepEqual(flow('b-27', '黃豆'), [['巴西', '中國', '供應']])
  assert.deepEqual(flow('c-23', '黃豆'), [])
  assert.deepEqual(flow('b-38', '鐵礦石'), [])
  assert.deepEqual(flow('a-10-3', '天然氣'), [['俄羅斯', '德國', '供應']])
})
