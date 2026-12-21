import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { chapterReview, milestones } from '../src/cardPrompts'
import { pairs } from '../src/connections'
import { countryParts } from '../src/countryParts'
import { glossParts, matchesGloss } from '../src/glossary'
import { allStories, defs, findStory, fullDeck, searchStory } from '../src/model'
import { readView, viewHash } from '../src/routes'
import { blankScope, byScope, entries, topicOf, volumes, type ReadingBody } from '../src/shelf'

const books = volumes.filter((b) => ['g', 'h', 'i'].includes(b.code))
const articles = books.flatMap((b) => b.entries)

test('三書的 64 篇、兩篇附錄、插圖位置與複習答案均可回查', () => {
  assert.deepEqual(books.map((b) => b.entries.length), [16, 24, 24])
  assert.deepEqual(Object.keys(chapterReview), articles.map((e) => e.id))
  assert(entries.has('g-02a') && entries.has('g-app'))
  const cards = new Map(fullDeck.map((c) => [c.id, c]))
  const counts = books.map((book) => {
    let illustrations = 0
    for (const pack of book.packs) {
      const bodies: ReadingBody[] = JSON.parse(readFileSync('public/chapters/' + pack.path, 'utf8'))
      for (const { id, guide, caution } of bodies) {
        assert(guide?.part && caution, id)
        assert(guide.illustrations.every(([n, label]) => n > 0 && label.trim()), id)
        illustrations += guide.illustrations.length
        assert(!('guide' in entries.get(id)!))
        assert.equal(viewHash(readView('#read=' + id)), '#read=' + id)
        const card = cards.get(id + '-qa')!
        assert.equal(card.q, chapterReview[id].q)
        assert(card.a.trim() && card.citation?.includes(book.title), id)
      }
    }
    return illustrations
  })
  assert.deepEqual(counts, [167, 70, 39])
  for (const [id, [q, year]] of Object.entries(milestones)) {
    assert(entries.get(id)?.years.includes(year), id)
    assert.equal(cards.get(id + '-year')?.q, q)
    assert.equal(cards.get(id + '-year')?.a, year + ' 年')
  }
  assert.equal(pairs.filter((p) => p.key.startsWith('atlas-')).length, 12)
  assert.deepEqual(pairs.find((p) => p.key === 'atlas-rent')?.refs, ['h-14', 'a-04-3'])
})

test('原文可查三書，主題不重複，地圖區分並列、互動與地點', () => {
  const terms = new Set(articles.flatMap((e) => e.terms))
  assert.equal(terms.size, 250)
  for (const term of terms) assert(defs[term]?.trim(), term)
  for (const e of articles) {
    const tags = topicOf(findStory(e.id)!)
    assert.equal(new Set(tags).size, tags.length)
  }
  for (const [id, term, query] of [
    ['g-09', '阿姆斯特丹銀行', 'Wisselbank'],
    ['h-14', '禮金', 'reikin'],
    ['i-09', '三星', '삼성'],
  ]) {
    assert(matchesGloss(term, query))
    assert(searchStory(findStory(id)!, query))
  }
  const scope = { ...blankScope, books: ['h'], layers: ['社會文化'] }
  const selected = allStories.filter((s) => byScope(s, scope))
  assert(selected.every((s) => s.id.startsWith('h-')) && selected.some((s) => s.id === 'h-14'))
  assert.equal(findStory('g-09')?.links[0][2], '地點')
  assert.equal(findStory('i-17')?.links[0][2], '互動')
  assert.equal(findStory('h-14')?.links[0][2], '比較')
})

test('歷史朝鮮、劇名和跨詞邊界不會被誤標', () => {
  const text = '1997 年金融風暴、新政府、海外資產、海外債權和《黃金帝國》'
  const terms = glossParts(text).map((part) => part.term)
  for (const t of ['年金', '新政', '外資', '外債', '黃金', '帝國']) assert(!terms.includes(t))
  assert(!countryParts('朝鮮獨立運動、朝鮮時代、朝鮮自主性').some((p) => p.flag))
  assert(countryParts('南韓與北韓').filter((p) => p.flag).length === 2)
})
