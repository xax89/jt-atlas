import { originalOf, termNames } from './glossary'
import { additional, entries, labelFor, shortName, displayDate, goodsName } from './shelf'
import { crossCards } from './connections'
import { recall, reasoning, comparisons, chapterReview, milestones } from './cardPrompts'
import records from './book.json'
import coords from './locations.json'
import topics from './topics.json'
import definitions from './definitions.json'
export { topics }
export const defs: Record<string, string> = definitions
export const locations = coords as unknown as Record<string, [number, number, string, string]>
export type Story = {
  id: string
  n: number
  title: string
  summary: string
  places: Record<string, string>
  time: [string, string, number][]
  page: number
  detail: string
  terms: string[]
  links: [string, string, string][]
}
export const stories = records as unknown as Story[]
export const allStories = [...stories, ...additional]
const indexed = new Map(allStories.map((s) => [s.id, s]))
export const findStory = (id: string) => indexed.get(id)
export const keys = Object.keys
export const unique = <T>(xs: T[]) => [...new Set(xs)]
export const categories = ['全部', '政治', '經濟', '社會']
export const chapter = (n: number) => categories[n < 29 ? 1 : n < 48 ? 2 : 3]
export const num = (n: number) => String(n).padStart(2, '0')
export const source = (s: Story) =>
  entries.has(s.id)
    ? labelFor(s.id)
    : '2020 年版 · ' + chapter(s.n) + '篇 ' + num(s.n) + ' · 書頁 ' + s.page + ' / PDF ' + (s.page + 4)
export const normalize = (s: string) => goodsName(s.toLowerCase().replace(/臺/g, '台').replace(/\s/g, ''))
export const years = (s: Story) =>
  entries.get(s.id)?.years || s.time.map((t) => Number(t[0].slice(0, 4))).filter(Boolean)
export const period = (s: Story) => {
  if (entries.has(s.id)) return displayDate(entries.get(s.id)!)
  let a = years(s)
  return a.length ? unique([Math.min(...a), Math.max(...a)]).join('–') : '年代未定'
}
export const searchStory = (s: Story, q: string) =>
  normalize(
    [
      s.title,
      s.summary,
      entries.get(s.id)?.ref,
      entries.get(s.id)?.chapter,
      entries.has(s.id) ? shortName(s.id) : '',
      s.detail,
      s.n,
      topics[s.n - 1],
      s.terms.flatMap(termNames).join(' '),
      s.terms.flatMap(termNames).map(originalOf).join(' '),
      s.time.flat().join(' '),
      keys(s.places)
        .map((n) => n + ' ' + (locations[n]?.[3] || ''))
        .join(' '),
      Object.values(s.places).join(' '),
    ].join(' '),
  ).includes(normalize(q))
export const grades = ['忘記', '還不熟', '已熟悉'] as const
export type Grade = (typeof grades)[number]
export const cardKinds = ['問答', '填空', '因果', '地圖', '關係', '比較']
export type Card = {
  id: string
  story: string
  kind: string
  q: string
  a: string
  place: string
  tag: string
  origin?: string
  explanation?: string
  citation?: string
  refs?: string[]
  sourceVersion?: string
}
export type Note = { id: string; story: string; title: string; body: string; tag: string }
export type Answer = { grade: Grade; date: number; card: string }
export type Doc = Record<string, unknown>
function mapQuestion(s: Story, place: string, role: string) {
  if (s.id === 'ma-xi' && place === '新加坡') return '在地圖上找出馬習會的舉辦地。'
  const mask = (text: string) => text.replaceAll(place, '＿＿')
  const peers = keys(s.places).filter((p) => p !== place && s.places[p] === role)
  // Some parties share a role. A short name clue makes their questions distinct.
  let prefix = 0
  if (peers.length) {
    prefix = 1
    while (
      prefix < place.length - 1 &&
      peers.some((p) => p.length === place.length && p.startsWith(place.slice(0, prefix)))
    )
      prefix++
  }
  const hint = prefix ? '（' + place.slice(0, prefix) + '＿'.repeat(place.length - prefix) + '）' : ''
  return mask(s.title) + '｜請在地圖上找出符合這項線索的地點' + hint + '。\n線索　' + mask(role)
}
export function generate(s: Story) {
  const cards: Card[] = []
  function add(code: string, kind: string, q: string, a: string, place = '', explanation?: string) {
    if (!q || !a) return
    const card: Card = { id: s.id + '-' + code, story: s.id, kind, q, a, place, tag: chapter(s.n), origin: a }
    if (explanation) card.explanation = explanation
    cards.push(card)
  }
  const review = chapterReview[s.id]
  if (review) add('qa', '問答', review.q, review.a, '', s.summary)
  else add('qa', '問答', recall[s.id] || s.title, s.summary)
  const milestone = milestones[s.id]
  if (milestone) add('year', '填空', milestone[0], milestone[1] + ' 年')
  const first = s.n ? s.time[0] : undefined
  if (first && /^\d{4}/.test(first[0]))
    add(
      'year',
      '填空',
      first[1].replaceAll(first[0].slice(0, 4), '＿＿') + '\n這件事發生於＿＿年。',
      first[0].slice(0, 4) + ' 年',
    )
  for (const [place, role] of Object.entries(s.places)) {
    if (locations[place] && role)
      add('map-' + place, '地圖', mapQuestion(s, place, role), place + ' · ' + role, place)
    add('role-' + place, '關係', s.title + '｜' + place + ' 扮演什麼角色？', role, place)
  }
  const pair = s.links.find((x) => x[2] === '比較') || s.links[0]
  if (pair) {
    const [a, b] = pair
    add(
      'compare',
      '比較',
      s.title + '｜' + a + '與' + b + '的角色有何不同？',
      a + ' · ' + s.places[a] + '\n' + b + ' · ' + s.places[b],
    )
  }
  const why = reasoning[s.id]
  if (why) add('why', '因果', why[0], why[1] || s.detail)
  if (!s.n)
    for (const c of cards) {
      c.tag = shortName(s.id)
      c.citation = labelFor(s.id)
    }
  return cards
}
export const baseCards = stories.flatMap(generate)
export const comparisonCards: Card[] = comparisons.map(([slug, q, left, x, first, right, y, second]) => {
  const a = x + ' · ' + first + '\n' + y + ' · ' + second
  const refs = [left, right]
  return {
    id: 'contrast-' + slug,
    story: left,
    kind: '比較',
    q,
    a,
    origin: a,
    refs,
    citation: refs.map(labelFor).join(' ／ '),
    place: '',
    tag: '跨書 比較',
  }
})
export const fullDeck = [...baseCards, ...additional.flatMap(generate), ...crossCards, ...comparisonCards]
export function personalCards(data: Doc, includeDeleted = false) {
  const byId = new Map(fullDeck.map((c) => [c.id, c]))
  for (const k of keys(data)) if (k.startsWith('card:') && data[k]) byId.set(k.slice(5), data[k] as Card)
  return [...byId.values()].filter((c) => !!data['delete:' + c.id] === includeDeleted)
}
export function status(cards: Card[], data: Doc, place: string) {
  const valid = cards.filter((c) => c.place === place),
    seen = valid.map((c) => (data['rate:' + c.id] as Answer)?.grade).filter((g) => grades.includes(g))
  const fails = seen.filter((x) => x === grades[0]).length
  const auto = !seen.length
    ? ''
    : fails * 2 >= seen.length
      ? grades[0]
      : seen.length === valid.length && seen.every((g) => g === grades[2])
        ? grades[2]
        : grades[1]
  const manual = data['override:' + place] as Grade
  return { total: valid.length, seen: seen.length, fails, manual, grade: manual || auto }
}
export const notesOf = (d: Doc) =>
  keys(d)
    .filter((k) => k.startsWith('note:') && d[k])
    .map((k) => d[k] as Note)
export function stamp() {
  return crypto.randomUUID()
}
