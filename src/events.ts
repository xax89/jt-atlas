import type { Story } from './model'
import { connections } from './connections'
import { bookOf, entries } from './shelf'

// An episode is narrower than its chapter. Preserve other dated milestones and
// distinguish a chapter about long-term oil markets from the embargo itself.
const episodes: Record<string, [string, number]> = {
  'e-04-6': ['d-41', 1923],
  'd-49': ['asian-currency-crisis', 1997],
  'd-51': ['euro-debt', 2010],
  'a-04-2': ['asian-currency-crisis', 1997],
  'a-06-2': ['euro-debt', 2010],
  'a-08-2': ['brexit', 2016],
  'a-06-3': ['p276', 2015],
  'a-09-2': ['p132', 1973],
}
export const episodeFor = (id: string) =>
  connections(id).find(
    (c) =>
      c.relation === '同一事件' &&
      c.refs.some((ref) => episodes[ref] && (ref === id || episodes[ref][0] === id)),
  )
export const byline = (id: string) => {
  const pair = episodeFor(id)
  return pair
    ? new Set(pair.refs.map(bookOf)).size + ' 本書 · ' + pair.refs.length + ' 處來源'
    : connections(id).length
      ? '可跨書對讀'
      : '單一來源'
}
export function combineEvents(input: Story[]) {
  const joined = new Map(input.map((s) => [s.id, s]))
  for (const [id, [first]] of Object.entries(episodes)) {
    const a = joined.get(first),
      b = joined.get(id)
    if (!a || !b) continue
    const places = { ...a.places }
    for (const [name, role] of Object.entries(b.places))
      places[name] = places[name] ? places[name] + ' ／ ' + role : role
    joined.set(first, {
      ...a,
      places,
      links: [...a.links, ...b.links.filter((link) => !a.links.some((l) => l.join() === link.join()))],
    })
    joined.delete(id)
  }
  return [...joined.values()]
}
export function timelineRows(input: Story[], lo: number, hi: number) {
  const inRange = (year: number) => year >= (lo || -Infinity) && year <= (hi || Infinity)
  const result: { s: Story; t: string; desc: string; p: number; paired: boolean }[] = []
  for (const s of input) {
    const event = episodes[s.id]
    const target = Object.values(episodes).find(([id]) => id === s.id)
    if (event && inRange(event[1]) && input.some((a) => a.id === event[0])) continue
    for (const [date, desc, p] of s.time) {
      const year = entries.get(s.id)?.years[0] ?? parseInt(date, 10)
      if (s.n && !inRange(year)) continue
      const paired = !!(
        (event && inRange(event[1])) ||
        (target && (year === target[1] || (inRange(target[1]) && entries.get(s.id)?.years.includes(target[1]))))
      )
      const t = event && paired ? String(event[1]) : date
      const prior = paired && result.find((r) => r.t === t && r.s.id === s.id)
      if (prior) {
        prior.desc += desc
        continue
      }
      result.push({ s, t, desc: paired || !event ? desc : '背景時段 · ' + entries.get(s.id)!.title, p, paired })
    }
  }
  const order = (row: (typeof result)[number]) =>
    row.paired ? parseInt(row.t, 10) : (entries.get(row.s.id)?.years[0] ?? parseInt(row.t, 10))
  return result.sort((a, b) => order(a) - order(b) || a.t.localeCompare(b.t))
}
