import assert from 'node:assert/strict'
import test from 'node:test'
import { layers, themesFor, annualKey, newThemes } from '../src/themes'
import { byScope, blankScope, topicOf } from '../src/shelf'
import { allStories, findStory } from '../src/model'
import { reading, annual } from '../src/readingIndex'
import { timelineRows } from '../src/events'
import { readView, viewHash } from '../src/routes'
import themeIndex from '../src/themeIndex.json'

test('保留六個圖層，四個新主題的每個標籤都可查到來源，沒有重複索引', () => {
  assert.deepEqual(layers, [
    '政治',
    '經濟',
    '能源',
    '人口',
    '產業',
    '歷史',
    '自然地理',
    '文明與制度',
    '科技演進',
    '社會文化',
  ])
  const refs = new Set([
    ...allStories.map((e) => e.id),
    ...reading.filter((r) => r.table).map((p) => 'p' + p.page),
    ...annual.map(annualKey),
  ])
  for (const [key, ids] of Object.entries(themeIndex)) {
    assert(Object.hasOwn(newThemes, key))
    assert.equal(ids.length, new Set(ids).size)
    for (const id of ids) assert(refs.has(id), id)
    const active = allStories.filter((s) => byScope(s, { ...blankScope, layers: [key] }))
    assert(active.length > 0 && active.some((s) => Object.keys(s.places).length))
    assert(timelineRows(active, 0, 0).length)
    assert.deepEqual(active.map((s) => s.id).sort(), ids.filter((id) => findStory(id)).sort())
    assert.equal(
      viewHash(readView('#timeline&layers=' + encodeURIComponent(key))),
      '#timeline&layers=' + encodeURIComponent(key),
    )
  }
})
test('多選主題取聯集，書籍、年份和主題同時生效', () => {
  const steam = findStory('d-28')!
  assert(topicOf(steam).includes('科技演進'))
  assert(themesFor('b-end').includes('自然地理'))
  assert(themesFor('f-16-4').includes('文明與制度'))
  assert(themesFor('f-09-3').includes('社會文化'))
  assert(byScope(steam, { ...blankScope, books: ['d'], layers: ['社會文化', '科技演進'] }))
  assert(!byScope(steam, { ...blankScope, books: ['e'], layers: ['科技演進'] }))
  assert(!byScope(steam, { ...blankScope, layers: ['科技演進'], lo: 2020 }))
})
test('公元前年份可篩選、排序和分享，單邊上限不會反向', () => {
  const v = readView('#timeline&to=-700')
  assert.equal(v.hi, -700)
  assert.equal(v.lo, 0)
  const active = allStories.filter((s) => byScope(s, v))
  const ts = timelineRows(active, 0, -700)
  assert(ts.some((r) => r.s.id === 'f-04-3'))
  assert(ts.every((r) => r.t.startsWith('西元前')))
  assert.equal(viewHash(v), '#timeline&to=-700')
  const all = timelineRows(allStories, 0, 0)
  assert(all.findIndex((r) => r.s.id === 'f-04-3') < all.findIndex((r) => r.s.id === 'd-02'))
  assert(all.findIndex((r) => r.s.id === 'd-02') < all.findIndex((r) => r.s.id === 'd-03'))
})
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { Filters } from '../src/MapFilters'

test('打開篩選器時，無論有沒有已選主題，都能點選全部十個主題', () => {
  for (const selected of [[], ['科技演進'], ['歷史', '文明與制度']]) {
    const html = renderToStaticMarkup(
      createElement(Filters, {
        scope: { ...blankScope, layers: selected },
        apply: () => {},
        metricChoices: {},
      }),
    )
    const section = html.split('主題圖層</h3>')[1].split('<h3>歷史時間')[0]
    const buttons = Array.from(section.matchAll(/<button[^>]*>.*?<\/button>/gs), (m) => m[0])
    assert.equal(buttons.length, 11)
    for (const layer of layers) {
      const found = buttons.filter((button) => button.endsWith(layer + '</button>'))
      assert.equal(found.length, 1, layer)
      assert(found[0].includes('aria-pressed="' + selected.includes(layer) + '"'))
    }
  }
})
