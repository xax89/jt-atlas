import assert from 'node:assert/strict'
import test from 'node:test'
import { mentionsTerm } from '../src/glossary'
import { items } from '../src/shelf'
import { findTerms, indexedFigures, isSearchShortcut, searchCatalog, showDialog } from '../src/search'

test('Cmd/Ctrl+K 與搜尋按鈕共用對話框，開啟後焦點留在輸入框', () => {
  assert(isSearchShortcut({ key: 'k', metaKey: true, ctrlKey: false }))
  assert(isSearchShortcut({ key: 'K', metaKey: false, ctrlKey: true }))
  assert(!isSearchShortcut({ key: 'k', metaKey: false, ctrlKey: false }))
  assert(!isSearchShortcut({ key: 'f', metaKey: false, ctrlKey: true }))
  let focus = ''
  const dialog = { showModal: () => { focus = '關閉' } }
  showDialog(dialog, { focus: () => { focus = '輸入框' } })
  assert.equal(focus, '輸入框')
  showDialog(dialog)
  assert.equal(focus, '關閉')
})

test('搜尋依序列出有命中的七類資料，未命中的類別不佔位', () => {
  assert.deepEqual(searchCatalog('金').map((g) => g.kind), [
    '地點', '書中事件', '跨書對讀', '商品', '書頁', '圖表', '詞條',
  ])
  assert.deepEqual(searchCatalog('黃豆').map((g) => g.kind), [
    '書中事件', '跨書對讀', '商品', '書頁', '圖表', '詞條',
  ])
  assert.deepEqual(searchCatalog('   '), [])
  assert.deepEqual(searchCatalog('zzzz-no-such-term'), [])
})

test('圖表同名加國家或年份，同年同國再加圖號，原圖名與書中位置不變', () => {
  const titles = items.flatMap((e) => e.figures.map((f) => f.title))
  const counts = new Map<string, number>()
  for (const title of titles) counts.set(title, (counts.get(title) || 0) + 1)
  assert.equal(new Set(indexedFigures.map((f) => f.title)).size, titles.length)
  for (const { entry, figure, index, title, citation } of indexedFigures) {
    assert.equal(entry.figures[index], figure)
    assert.equal(Number(title.includes(figure.ref)) + Number(citation.includes(figure.ref)), 1, title)
    if (/^e-0[89]-/.test(entry.id))
      assert((title + citation).includes(entry.title.split(' · ')[0]), entry.id)
    if (counts.get(figure.title) === 1) assert.equal(title, figure.title)
    else {
      assert(title.startsWith(figure.title + ' · '))
      assert.match(title.slice(figure.title.length), /\d{4}/)
    }
  }
  const charts = searchCatalog('失業率').find((g) => g.kind === '圖表')
  assert(charts)
  assert.deepEqual(charts.hits.filter((f) => f.title.startsWith('失業率 · 美國（2008）')).map((f) => f.figure.ref),
    ['圖 E148a', '圖 E165c'])
  assert(indexedFigures.some((f) => f.title === '經常帳 · 日本（1987–2017）'))
})

test('詞條及書中事件支援別名反查，相關文章不混入同字首的另一個組織', () => {
  for (const [key, alias] of [['石油輸出國組織', '石油輸出國家組織'], ['輸入性通膨', '輸入型通膨']]) {
    const events = (text: string) => searchCatalog(text).find((g) => g.kind === '書中事件')?.hits.map((s) => s.id)
    assert.deepEqual(findTerms(alias), [key])
    assert.equal(findTerms(key)[0], key)
    assert(events(alias)?.length)
    assert.deepEqual(events(alias), events(key))
  }
  assert.equal(findTerms('OPEC')[0], '石油輸出國組織')
  assert.equal(findTerms('BRICs')[0], '金磚四國')
  assert.equal(findTerms('BRICS')[0], '金磚五國')
  assert(mentionsTerm('書中討論輸入型通膨。', '輸入性通膨'))
  assert(!mentionsTerm('OPEC+ 擴大協商', '石油輸出國組織'))
  assert(!mentionsTerm('荷蘭東印度公司', '英國東印度公司'))
})
