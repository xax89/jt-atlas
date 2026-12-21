import type { Card } from './model'
import { bookOf } from './shelf'

export const practiceSizes = [10, 15, 20]
export const defaultPracticeSize = 15

// Treat a cross-book question as one exercise, regardless of the number of
// references. An edited card can have a different source list from its original.
export const isCrossBook = (card: Card) => !!card.refs?.length && new Set(card.refs.map(bookOf)).size > 1
const rotation = ['跨書', '因果', '問答', '填空', '比較', '地圖', '關係']

// Only draw from the current filters. Use each event once before repeating,
// then rotate question types and books. A selected card may lead the round.
// The deck and its order are never changed by practice.
export function practiceBatch(
  cards: Card[],
  size = defaultPracticeSize,
  selected = '',
  random: () => number = Math.random,
): Card[] {
  const pool = Array.from(new Map(cards.map((c) => [c.id, c])).values()).map((card) => {
    const cross = isCrossBook(card)
    const refs = new Set([card.story, ...(card.refs || []).map((r) => r.split('@')[0])].filter(Boolean))
    const ref = refs.values().next().value
    return {
      card,
      sources: ref ? [...refs] : [card.id],
      kind: cross ? '跨書' : card.kind,
      book: cross ? '跨書' : ref ? bookOf(ref) : '個人',
      tie: random(),
    }
  })
  const events = new Map<string, number>()
  const kinds = new Map<string, number>()
  const books = new Map<string, number>()
  const result: Card[] = []
  const bump = (counts: Map<string, number>, key: string) => counts.set(key, (counts.get(key) || 0) + 1)
  const count = (counts: Map<string, number>, key: string) => counts.get(key) || 0
  // A comparison can give away either source's answer. Avoid reusing even
  // its secondary reference when another event is available.
  const frequency = (refs: string[]) => {
    let most = 0
    for (const ref of refs) most = Math.max(most, count(events, ref))
    return most
  }
  const rank = (a: (typeof pool)[number], b: (typeof pool)[number]) =>
    frequency(a.sources) - frequency(b.sources) ||
    count(kinds, a.kind) - count(kinds, b.kind) ||
    rotation.indexOf(a.kind) - rotation.indexOf(b.kind) ||
    count(books, a.book) - count(books, b.book) ||
    a.tie - b.tie
  while (result.length < size && pool.length) {
    let index = result.length ? -1 : pool.findIndex((p) => p.card.id === selected)
    if (index < 0) {
      index = 0
      for (let i = 1; i < pool.length; i++) if (rank(pool[i], pool[index]) < 0) index = i
    }
    const [{ card, sources, kind, book }] = pool.splice(index, 1)
    result.push(card)
    for (const key of sources) bump(events, key)
    bump(kinds, kind)
    bump(books, book)
  }
  return result
}
