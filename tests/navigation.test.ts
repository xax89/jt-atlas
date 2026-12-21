import assert from 'node:assert/strict'
import test from 'node:test'
import { init, readView, viewHash } from '../src/routes'
import { allStories, locations, findStory } from '../src/model'
import { groupPlaces } from '../src/continents'
import { countryParts } from '../src/countryParts'
import { formatYear, formatPeriod, yearTicks } from '../src/chronology'
import { pageIndex, reading } from '../src/readingIndex'
import { followUps, highlights, markedSentences } from '../src/editorial'

test('主要分頁、地圖條件、圖表及舊連結重新載入後仍指向同一個網址', () => {
  for (const hash of [
    '',
    '#timeline',
    '#topics',
    '#notes',
    '#notes=lex',
    '#review',
    '#library',
    '#timeline=annual&from=2018&to=2019',
    '#event=brexit',
    '#read=a-10-3&figure=0',
    '#cross=roses',
    '#page=63',
    '#place=' + encodeURIComponent('台灣'),
    '#books=a%2Cb&figures=all',
    '#graph=fisheries',
    '#timeline&books=a&layers=' + encodeURIComponent('經濟') + '&from=2018&to=2020',
  ]) {
    assert.equal(viewHash(readView(hash)), hash, hash)
  }
  assert.equal(readView('#place=constructor').place, '')
  assert.equal(readView('#event=missing').id, '')
  assert.equal(readView('#timeline&from=2019&to=2016').lo, 2016)
})

test('筆記識別碼、私人題卡與搜尋詞不會出現在分享網址', () => {
  const doc = {
    ...init,
    card: 'my-private-id',
    note: 'my-note',
    needle: 'secret',
    shelfQuery: 'private',
    story: 'private',
  }
  for (const [tab, publicLink] of ['', '#topics', '#timeline', '#notes', '#review', '#library'].entries()) {
    assert.equal(viewHash({ ...doc, tab }), publicLink)
  }
})

test('按洲整理涵蓋每一個已收錄地點，跨洲地點可以從兩邊找到', () => {
  const names = Object.keys(locations),
    groups = groupPlaces(names)
  assert(!groups.some((g) => g.label === '其他地點'), JSON.stringify(groups.at(-1)))
  assert.deepEqual(new Set(groups.flatMap((g) => g.places)), new Set(names))
  for (const group of groups) assert.equal(new Set(group.places).size, group.places.length)
  assert.deepEqual(
    groupPlaces(['土耳其']).map((g) => g.label),
    ['亞洲', '歐洲'],
  )
  assert.deepEqual(groupPlaces(['未分類地點'])[0].places, ['未分類地點'])
})

test('國名採最長匹配，不拆網址、不重複插旗，保留可搜尋複製的正文', () => {
  const phrase = '開發中國家、白俄羅斯、台灣與🇯🇵日本。印度洋、東印度公司和歐美國家。https://example.org/英國'
  const parts = countryParts(phrase)
  assert.equal(parts.map((p) => p.text).join(''), phrase)
  assert.deepEqual(
    parts.filter((p) => p.flag !== undefined).map((p) => [p.text, p.flag]),
    [
      ['白俄羅斯', '🇧🇾'],
      ['台灣', '🇹🇼'],
      ['日本', ''],
    ],
  )
})

test('人工重點句確實存在於對應來源，三則後續另有查核時間和外部來源', () => {
  const sentences = new Set(
    [...allStories.map((s) => s.summary), ...reading.map((r) => r.body)]
      .flatMap((v) => v.split(/(?<=。)/))
      .map((v) => v.trim()),
  )
  assert.equal(markedSentences.size, highlights.length)
  for (const row of highlights) assert(sentences.has(row), row)
  assert.equal(followUps.length, 3)
  for (const item of followUps) {
    assert(item.checked >= item.date && new URL(item.url).protocol === 'https:')
    for (const ref of item.refs) assert(findStory(ref) || pageIndex.has(+ref.slice(1)), ref)
  }
})

test('古代、跨紀元與近代年份分開顯示，西元前後沒有第 0 年', () => {
  assert.equal(formatPeriod([-2000, -1500]), '西元前2000–前1500')
  assert.equal(formatPeriod([-1500, 1200]), '西元前1500–西元1200')
  assert.equal(formatPeriod([476, 476]), '476')
  assert.equal(formatYear(-500), '西元前500')
  const dates = yearTicks([-14000, -1500, 476, 1994, 2030], -1900, 2022)
  assert.deepEqual(dates.slice(0, 4), [-14000, -1900, -1500, 476])
  assert(!dates.includes(0))
  assert.equal(dates[dates.indexOf(2022) - 1], 2021)
})
