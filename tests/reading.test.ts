import test from 'node:test'
import assert from 'node:assert/strict'
import { reading, pageIndex, annual, tables, findPages } from '../src/readingIndex'
import { items } from '../src/shelf'
import { stories, topics, locations, categories, chapter, baseCards } from '../src/model'
import guide from '../src/guide.json'

test('全書 420 頁逐頁定位，扣除扉頁、目錄、空白和書末資料共 22 頁', () => {
  const other = new Set([
    1, 2, 3, 4, 5, 20, 21, 22, 23, 24, 25, 131, 411, 412, 413, 414, 415, 416, 417, 418, 419, 420,
  ])
  const expected = Array.from({ length: 420 }, (_, i) => i + 1).filter((p) => !other.has(p))
  assert.deepEqual(
    reading.map((p) => p.page + 4),
    expected,
  )
  assert.equal(pageIndex.size, 398)
  assert.equal(new Set(reading.map((r) => r.title)).size, 398)
  for (const r of reading) {
    assert.ok(r.title.trim() && r.body.trim(), String(r.page))
    assert.ok(r.n >= 0 && r.n <= topics.length)
    if (r.n) assert.equal(chapter(r.n), r.section)
    assert.equal(new Set(r.places).size, r.places.length)
    for (const place of r.places) assert.ok(Object.hasOwn(locations, place), place)
    if (r.check) {
      assert.ok([1, 3].includes(r.check.length))
      assert.ok(r.check.every((s) => s.trim()))
      if (r.check[2]) assert.equal(new URL(r.check[2]).protocol, 'https:')
    }
  }
})
test('67 題導讀、地圖和事件年表的引頁可開啟，每個地點都有來源', () => {
  for (const [i, g] of guide.entries()) {
    assert.ok(findPages({ topic: i + 1 }).length)
    for (const page of g.pages) assert.ok(pageIndex.has(page), String(page))
  }
  for (const story of stories) {
    assert.equal(pageIndex.get(story.page)?.n, story.n, story.id)
    for (const [, , p] of story.time) assert.ok(pageIndex.has(p), story.id + ' ' + p)
  }
  for (const place of Object.keys(locations))
    assert.ok(findPages({ bookPlace: place }).length || items.some((e) => e.places[place]), place)
  assert.equal(new Set(baseCards.map((c) => c.id)).size, baseCards.length)
})
test('比較表欄數相符，圖表、校註和書頁可交叉篩選與搜尋', () => {
  assert.equal(tables.length, 41)
  assert.equal(findPages({ group: '比較表' }).length, 41)
  assert.equal(findPages({ group: '圖解與旁欄' }).length, 182)
  assert.equal(findPages({ group: '校註' }).length, 45)
  for (const t of tables) {
    assert.equal(pageIndex.get(t.page)?.table, t)
    assert.ok(t.rows.length && t.columns.length >= 2 && t.caption && t.foot)
    for (const row of t.rows) {
      assert.equal(row.length, t.columns.length, t.caption)
      const jump = t.columns.indexOf('書頁')
      if (jump >= 0) assert.ok(pageIndex.has(Number(row[jump])))
      assert.ok(row.every((c) => c.trim()))
    }
    assert.ok(findPages({ needle: t.caption }).some((r) => r.page === t.page))
  }
  const pageNumbers = (needle: string) => findPages({ needle }).map((r) => r.page)
  assert.deepEqual(pageNumbers('PDF 37'), [33])
  assert.deepEqual(pageNumbers('第 33 頁'), [33])
  assert.deepEqual(pageNumbers('PDF 131'), [])
  assert.deepEqual(pageNumbers('406'), [406])
  assert.deepEqual(pageNumbers('臺灣'), pageNumbers('台灣'))
  assert.ok(pageNumbers('2019').length > 1)
  assert.ok(pageNumbers('十億美元').includes(33))
  assert.ok(pageNumbers('負 0.1%').includes(277))
  assert.ok(findPages({ bookPlace: '印度', group: '比較表', section: '社會' }).some((r) => r.page === 310))
})
test('卷首大事跨 13 個月，各筆對應書頁與日期排序均有效', () => {
  assert.equal(annual.length, 58)
  const months = annual.map((a) => a.month)
  assert.deepEqual(months, [...months].sort())
  assert.deepEqual(
    [...new Set(months)],
    Array.from({ length: 13 }, (_, i) => new Date(Date.UTC(2018, 10 + i, 1)).toISOString().slice(0, 7)),
  )
  for (const e of annual) {
    assert.ok(categories.slice(1).includes(e.kind))
    assert.ok(e.page >= 2 && e.page <= 7)
    assert.ok(pageIndex.get(e.page)?.months.includes(e))
    assert.ok(findPages({ needle: e.summary }).some((r) => r.page === e.page))
  }
})
