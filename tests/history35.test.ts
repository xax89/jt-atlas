import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { allStories, defs, findStory, fullDeck } from '../src/model'
import { pairs } from '../src/connections'
import { countryParts } from '../src/countryParts'
import { hasOriginal } from '../src/glossary'
import { chapterOf, type ReadingBody, volumes, byScope, layers } from '../src/shelf'
import { readView, viewHash } from '../src/routes'
import { timelineRows } from '../src/events'

const j = volumes.find((b) => b.code === 'j')!
const history = j.entries
const published = j.packs.flatMap((pack) =>
  JSON.parse(readFileSync('public/chapters/' + pack.path, 'utf8')) as ReadingBody[],
)
test('世界史卷首與九章的 35 個關鍵、補篇和原書頁碼均可回查', () => {
  assert.equal(j.title, '35個影響歷史的關鍵大事')
  assert.equal(j.packs.length, 10)
  assert.equal(history[0].id, 'j-00')
  const numbered = history.filter(({ id }) => /^j-\d\d$/.test(id) && id !== 'j-00')
  assert.deepEqual(numbered.map(({ id }) => Number(id.slice(2))), Array.from({ length: 35 }, (_, i) => i + 1))
  for (const e of history) {
    assert(e.ref.includes('書頁') && e.ref.includes('PDF'), e.id)
    assert(chapterOf(e.id)?.key.startsWith('j-'))
    assert(Object.keys(e.places).length)
    assert(e.terms.every((t) => defs[t]?.trim() && hasOriginal(t)), e.id)
    assert(fullDeck.some((c) => c.id === e.id + '-qa' && c.citation?.includes(e.ref)))
    for (let index = -1; index < e.figures.length; index++) {
      const url = '#read=' + e.id + (index === -1 ? '' : '&figure=' + index)
      assert.equal(viewHash(readView(url)), url)
    }
  }
  assert.deepEqual(new Set(history.flatMap((e) => e.topics)), new Set(layers))
})
test('八個圖讀入口可進地圖，書籍條件與年表僅含本書', () => {
  for (const code of ['rivers', 'empires', 'sail', 'sugar', 'rights', 'wars', 'market', 'wind']) {
    const id = 'j-' + code
    assert(findStory(id)?.links.length)
    assert.equal(readView('#event=' + id).id, id)
  }
  for (const url of ['#books=j', '#timeline&books=j', '#books=j&figures=all']) {
    const scope = readView(url)
    assert.equal(viewHash(scope), url)
    const active = allStories.filter((story) => byScope(story, scope))
    assert.deepEqual(active.map((s) => s.id), history.map((e) => e.id))
    assert.equal(timelineRows(active, 0, 0).length, history.filter((e) => e.years.length).length)
  }
  assert(pairs.filter((p) => p.refs.some((id) => id.startsWith('j-'))).length >= 7)
})
test('歷史名詞、圖表資料與年代校註保有來源', () => {
  const flags = countryParts('印度教、蒙古軍、伊朗高原、蒙古帝國、印度、日本').filter((p) => p.flag)
  assert.deepEqual(flags.map((p) => p.text), ['印度', '日本'])
  const seventeen = published.find((e) => e.id === 'j-17')!
  assert.equal(seventeen.verification?.length, 2)
  assert.match(seventeen.caution!, /1494 年.*1521 年/)
  const bars = published.flatMap((e) => e.figures).filter((f) => f.kind === 'bar')
  assert.equal(bars.length, 4)
  assert(bars.every((f) => f.source?.includes('正文')))
  const rail = bars.find((f) => f.title.includes('鐵路'))!
  assert.deepEqual(rail.data?.map((row) => row[1]), [5, 6.5, 66.3, 41.4, 36])
})
