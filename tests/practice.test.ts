import assert from 'node:assert/strict'
import test from 'node:test'
import { defaultPracticeSize, isCrossBook, practiceBatch, practiceSizes } from '../src/practice'
import {
  allStories,
  cardKinds,
  comparisonCards,
  fullDeck,
  grades,
  personalCards,
  stories,
  type Card,
  type Doc,
} from '../src/model'
import { bookOf, labelFor } from '../src/shelf'
import { reasoning, recall, chapterReview } from '../src/cardPrompts'

const ids = (cards: Card[]) => cards.map((c) => c.id)
const setOfIds = (cards: Card[]) => new Set(ids(cards))
const bookCodes = new Set(['w', 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm'])
const tied = () => 0
const byId = new Map(fullDeck.map((c) => [c.id, c]))

test('預設十五張，保留三種自評。按題型輪替，二十張可涵蓋十四書，地圖和角色題不會淹沒其他題型', () => {
  assert.equal(defaultPracticeSize, 15)
  assert.deepEqual(practiceSizes, [10, 15, 20])
  assert.deepEqual(grades, ['忘記', '還不熟', '已熟悉'])
  const original = ids(fullDeck)
  assert.equal(practiceBatch(fullDeck).length, 15)
  for (const size of practiceSizes) {
    for (const deck of [fullDeck, [...fullDeck].reverse()]) {
      const cards = practiceBatch(deck, size, '', tied)
      assert.equal(setOfIds(cards).size, size)
      assert.equal(new Set(cards.map((c) => c.story)).size, size)
      const refs = cards.flatMap((c) => (c.refs?.length ? c.refs : [c.story]))
      assert.equal(new Set(refs).size, refs.length)
      assert.deepEqual(new Set(cards.map((c) => c.kind)), new Set(cardKinds))
      const singles = cards.filter((c) => !isCrossBook(c))
      const sampledBooks = new Set(singles.map((c) => bookOf(c.story)))
      if (size === 20) assert.deepEqual(sampledBooks, bookCodes)
      else if (size === 15) assert.equal(sampledBooks.size, 12) // Three comparisons share the remaining slots.
      else assert.equal(sampledBooks.size, 8) // Two of the ten slots are cross-book cards.
      assert(cards.filter(isCrossBook).length >= 2)
      assert(cards.filter((c) => c.kind === '因果').length >= 2)
      assert(
        cards.filter((c) => !isCrossBook(c) && ['地圖', '關係'].includes(c.kind)).length <= Math.ceil(size / 3),
      )
    }
  }
  assert.deepEqual(ids(fullDeck), original)
})

test('只抽篩選範圍內的卡，保留已選的首張，數量不足時不重複補滿', () => {
  const maps = fullDeck.filter((c) => c.kind === '地圖' && bookOf(c.story) === 'c')
  const preferred = maps.at(-1)!
  const sampled = practiceBatch(maps, 10, preferred.id, tied)
  assert.equal(sampled[0], preferred)
  assert(sampled.every((c) => maps.includes(c)))
  assert.equal(new Set(sampled.map((c) => c.story)).size, 10)
  const story = fullDeck.filter((c) => c.story === 'ma-xi')
  const small = practiceBatch([...story, ...story], 20, 'no-match', tied)
  assert.equal(small.length, story.length)
  assert.deepEqual(setOfIds(small), setOfIds(story))
  assert.deepEqual(practiceBatch([]), [])
  assert.deepEqual(practiceBatch([preferred]), [preferred])
  assert.equal(practiceBatch(fullDeck.filter(isCrossBook), 20).length, 20)
})

test('十四書問答都有具體問題，保留 2020 年版原有問答與因果題的識別碼', () => {
  const storiesById = new Set(allStories.map((s) => s.id))
  for (const id of [...Object.keys(recall), ...Object.keys(reasoning)]) assert(storiesById.has(id), id)
  for (const s of allStories) {
    const qa = byId.get(s.id + '-qa')!
    if (chapterReview[s.id]) {
      assert.equal(qa.a, chapterReview[s.id].a, s.id)
      assert.equal(qa.explanation, s.summary, s.id)
    } else assert.equal(qa.a, s.summary, s.id)
    assert.match(qa.q, /？$/, s.id)
    assert.doesNotMatch(qa.q, /事情如何發展|｜如何解釋/)
  }
  for (const s of stories) {
    assert(recall[s.id])
    if (s.links.some((l) => l[2] === '影響') || /因為|原因|導致|使得|造成|引發|促使|因此|影響/.test(s.detail)) {
      assert.equal(byId.get(s.id + '-why')?.a, s.detail, s.id)
    }
  }
  const why = fullDeck.filter((c) => c.kind === '因果')
  assert.deepEqual(new Set(why.map((c) => bookOf(c.story))), bookCodes)
  for (const c of why) {
    assert.match(c.q, /？$/, c.id)
    assert.doesNotMatch(c.q, /書中如何解釋前因與影響/)
    assert(c.a.length > 10 && labelFor(c.story))
  }
  assert.match(byId.get('a-10-3-why')!.a, /管線/)
  assert.match(byId.get('b-50-why')!.a, /裝船/)
  assert.match(byId.get('c-23-why')!.a, /豆粕/)
})

test('跨書比較的兩側都能回查，個人改寫與刪除標記優先', () => {
  assert(comparisonCards.length >= 12)
  const books = new Set<string>()
  for (const card of comparisonCards) {
    assert(isCrossBook(card))
    assert.equal(card.kind, '比較')
    assert.equal(card.refs?.length, 2)
    assert(card.refs?.every((id) => labelFor(id)))
    card.refs?.forEach((id) => books.add(bookOf(id)))
    assert(card.a.split('\n').length === 2 && card.a.split('\n').every((p) => p.includes(' · ')))
  }
  assert.deepEqual(books, bookCodes)
  const [one, two] = comparisonCards
  const revised = { ...one, q: '我的改寫' }
  const data: Doc = { ['card:' + one.id]: revised, ['delete:' + two.id]: true }
  const batch = practiceBatch(personalCards(data).filter(isCrossBook), 15, one.id, tied)
  assert.equal(batch[0], revised)
  assert(!setOfIds(batch).has(two.id))
  assert.notEqual(one.q, revised.q)
})
