import test from 'node:test'
import assert from 'node:assert/strict'
import { countryParts } from '../src/countryParts'
import { allStories, source } from '../src/model'
import { annual } from '../src/readingIndex'
import { timelineRows } from '../src/events'
import { glossParts } from '../src/glossary'

const marked = (text: string) =>
  countryParts(text, 'timeline').filter((p) => p.flag).map((p) => [p.text, p.flag])
const rows = timelineRows(allStories, 0, 0)

test('年表標題與內文標記完整國名、印巴合稱，保留原始文字', () => {
  const rwanda = rows.find((row) => row.s.id === 'rwanda' && row.t === '1916')!
  assert.deepEqual(marked(rwanda.s.title), [['盧安達', '🇷🇼']])
  assert.deepEqual(marked(rwanda.desc), [['比利時', '🇧🇪'], ['盧安達', '🇷🇼']])
  const partition = rows.find((row) => row.t === '1947' && row.desc.includes('印巴分治'))!
  assert.deepEqual(marked(partition.s.title), [['印巴', '🇮🇳🇵🇰']])
  assert.deepEqual(marked(partition.desc), [['印巴', '🇮🇳🇵🇰'], ['印度', '🇮🇳'], ['印巴', '🇮🇳🇵🇰']])
  assert.deepEqual(marked('南非、中華人民共和國、中國、台灣'), [
    ['南非', '🇿🇦'], ['中華人民共和國', '🇨🇳'], ['中國', '🇨🇳'], ['台灣', '🇹🇼'],
  ])
  for (const text of [
    ...rows.flatMap(({ s, desc }) => [s.n ? s.title : source(s), desc]),
    ...annual.map((e) => e.summary),
  ]) {
    assert.equal(countryParts(text, 'timeline').map((p) => p.text).join(''), text)
  }
})

test('卷首大事和詞條保留各國旗幟，地區、網址、相似詞不誤標', () => {
  const event = annual.find((a) => a.summary.includes('美墨加協定'))!
  assert.deepEqual(glossParts(event.summary).flatMap((p) => marked(p.text)), [
    ['墨西哥', '🇲🇽'], ['美墨加', '🇺🇸🇲🇽🇨🇦'], ['越南', '🇻🇳'],
  ])
  assert.deepEqual(marked('美、中、日、俄與兩韓啟動六方會談'), [
    ['美', '🇺🇸'], ['中', '🇨🇳'], ['日', '🇯🇵'], ['俄', '🇷🇺'], ['兩韓', '🇰🇷🇰🇵'],
  ])
  assert.deepEqual(marked('加泰隆尼亞、喀什米爾、美中不足、中英雙語、東印度公司、英美資源集團'), [])
  assert.deepEqual(marked('以巴西為例，https://example.org/印巴分治'), [['巴西', '🇧🇷']])
  assert.deepEqual(marked('🇮🇳🇵🇰印巴分治'), [])
  assert.deepEqual(countryParts('印巴分治'), [{ text: '印巴分治' }])
})
