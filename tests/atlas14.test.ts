import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { entries, volumes, byScope, labelFor, type ReadingBody } from '../src/shelf'
import { allStories, fullDeck, defs, locations } from '../src/model'
import { glossParts, hasOriginal } from '../src/glossary'
import { pairs } from '../src/connections'
import { viewHash, readView } from '../src/routes'
import { makePlot } from '../src/figureModel'
import { isValidPlot } from '../src/chartModel'
import { metricFor } from '../src/indicators'
import { groupPlaces } from '../src/continents'

const sources = [
  { code: 'k', pages: 529, offset: 11, chapters: 49 },
  { code: 'l', pages: 513, offset: 11, chapters: 44 },
  { code: 'm', pages: 162, offset: 2, chapters: 45 },
]
const bodies = new Map(
  volumes.filter((b) => sources.some((x) => x.code === b.code))
    .flatMap((b) => b.packs)
    .flatMap((pack) => JSON.parse(readFileSync('public/chapters/' + pack.path, 'utf8')) as ReadingBody[])
    .map((e) => [e.id, e]),
)

test('三本新書的印刷頁碼與 PDF 頁次、雙語詞條、問答卡與站內網址都能回查', () => {
  for (const { code, pages, offset, chapters } of sources) {
    const v = volumes.find((b) => b.code === code)!
    for (let n = 1; n <= chapters; n++) assert(entries.has(code + '-' + String(n).padStart(2, '0')))
    const filter = readView('#books=' + code)
    assert.deepEqual(allStories.filter((s) => byScope(s, filter)).map((s) => s.id), v.entries.map((e) => e.id))
    for (const prefix of ['#books=', '#timeline&books=']) {
      const url = prefix + code
      assert.equal(viewHash(readView(url)), url)
    }
    const figures = '#books=' + code + '&figures=all'
    assert.equal(viewHash(readView(figures)), figures)
    for (const e of v.entries) {
      assert(e.terms.length && e.terms.every((k) => hasOriginal(k) && defs[k]), e.id)
      assert(fullDeck.some((c) => c.id === e.id + '-qa' && c.citation === labelFor(e.id)))
      assert(!groupPlaces(Object.keys(e.places)).some((g) => g.label === '其他地點'))
      for (const [n, part] of [e, ...bodies.get(e.id)!.figures].entries()) {
        const url = '#read=' + e.id + (n === 0 ? '' : '&figure=' + (n - 1))
        assert.equal(viewHash(readView(url)), url)
        const [printed, pdf] = part.ref.split('PDF')
        assert(printed.includes('書頁') && pdf, e.id + ' ' + part.ref)
        const start = Number(printed.split('書頁')[1].match(/\d+/)?.[0])
        const source = Number(pdf.match(/\d+/)?.[0])
        assert(start > 0 && source === start + offset && source <= pages, e.id + ' ' + part.ref)
      }
    }
  }
})

test('地圖選讀保留地點角色、原書校註與跨書連結', () => {
  for (const id of ['k-23','k-23a','k-23b','k-27a','l-12','l-27b','l-32','l-42a','m-03']) {
    const e = entries.get(id)!
    assert(Object.keys(e.places).length >= 2 && Object.keys(e.places).every((p) => locations[p]))
    assert(e.links?.length, id)
    assert.equal(readView('#event=' + id).id, id)
  }
  for (const id of ['k-04','k-14']) {
    assert.match(bodies.get(id)!.caution!, /273\.15/)
    assert(bodies.get(id)!.verification?.some((r) => r.url.startsWith('https://www.nist.gov/')))
  }
  for (const id of ['k-23a','k-27a','l-12b','l-27a','l-27b','l-32','l-42a','m-03','m-10','m-23','m-44']) {
    assert(pairs.some((p) => p.refs.includes(id)), id)
  }
})

test('八地購買力平價的總量與人均各有獨立單位，正負長條圖保留原值', () => {
  const figures = entries.get('m-03')!.figures
  const plotted = figures.map((f, i) => f.title.includes('GDP') && metricFor('m-03.' + i)).filter(Boolean)
  assert.equal(plotted.length, 2)
  if (!plotted[0] || !plotted[1]) assert.fail('GDP 指標未建立')
  const [total, per] = [plotted[0], plotted[1]]
  assert.equal(total.unit, '億美元')
  assert.equal(per.unit, '美元／人')
  assert.deepEqual(Object.keys(total.values).sort(), Object.keys(per.values).sort())
  assert.equal(Object.keys(total.values).length, 8)
  assert.equal(total.values['中國'], 214090)
  assert.equal(per.values['台灣'], 48170)
  assert(total.values['中國'] > total.values['美國'] && per.values['中國'] < per.values['美國'])
  for (const key of ['m-02','m-09']) {
    const f = bodies.get(key)!.figures.find((f) => f.kind === 'bar' && f.data?.some((r) => Number(r[1]) < 0))!
    const chart = makePlot(f)
    assert(chart?.kind === '橫條圖' && isValidPlot(chart))
    assert(chart.metrics[0].bars.some((r) => r.value < 0))
    chart.metrics[0].bars[0].value = NaN
    assert(!isValidPlot(chart))
  }
})

test('歐洲失業率的兩個年齡範圍對應同一組 28 國，年份不明時保留說明', () => {
  const metrics = entries.get('m-25')!.figures.filter((f) => f.values)
  assert.equal(metrics.length, 2)
  const [all, youth] = metrics
  assert.deepEqual(Object.keys(all.values!).sort(), Object.keys(youth.values!).sort())
  assert.equal(Object.keys(all.values!).length, 28)
  assert.equal(all.values!['希臘'], 21)
  assert.equal(youth.values!['希臘'], 44)
  assert(metrics.every((m) => m.unit === '%' && m.period?.includes('未')))
})

test('通膨試算使用相對年次，真實年份的折線圖維持西元年份', () => {
  for (const id of ['m-10', 'm-30']) {
    const fig = bodies.get(id)!.figures.find((f) => f.kind === 'line')!
    const chart = makePlot(fig)
    assert(chart?.kind === '折線圖' && isValidPlot(chart))
    assert.equal(chart.relativeYears, id === 'm-10')
    assert.equal(chart.points[0].year, id === 'm-10' ? 1 : 2001)
    if (id === 'm-10') assert.deepEqual(chart.points[4], { year: 5, value: 560 })
  }
})

test('常見科學詞在人文段落不誤標', () => {
  const prose = '金融海嘯後，成長動能、人口密度、降息速度和議案成功率都會變。降雨影響供給，政策帶動量產。'
  assert(!glossParts(prose).some((p) => ['海嘯','動能','密度','速度','功率','雨影','動量'].includes(p.term || '')))
  assert(glossParts('物體的速度與動能').some((p) => p.term === '動能'))
})
