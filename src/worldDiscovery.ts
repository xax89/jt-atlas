import { pairs } from './connections'
import { groupPlaces } from './continents'
import { findStory, normalize } from './model'
import { labelFor } from './shelf'

// Give every inhabited continent a map shortcut and a separate reading suggestion.
export const worldPicks = [
  { region: '非洲', place: '肯亞', story: 'b-77' },
  { region: '歐洲', place: '英國', story: 'g-09' },
  { region: '亞洲', place: '日本', story: 'i-05' },
  { region: '南美洲', place: '巴西', story: 'chile-apec' },
  { region: '北美洲', place: '墨西哥', story: 'e-05-4' },
  { region: '大洋洲', place: '紐西蘭', story: 'f-04-2' },
].map(({ region, place, story }) => ({ region, place, story: findStory(story)! }))

// Short headlines fit the map footer. The original questions and citations
// remain in the comparison reader, which uses the same six opening selections.
export const worldFeatures = [
  { key: 'atlas-voyage', headline: '荷蘭商船沉了，誰來分擔損失？' },
  { key: 'atlas-career', headline: '日本與南韓的年輕人如何選工作？' },
  { key: 'roses', headline: '石油漲價，為何讓肯亞多種玫瑰？' },
  { key: 'sugar', headline: '巴西的甘蔗要做成糖還是燃料？' },
  { key: 'paper-gains', headline: '美國股市大跌，誰得立刻籌錢？' },
  { key: 'aluminium', headline: '澳洲有鋁礦，為何還要看電價？' },
]

// Show each place once before its next question, without reordering study cards.
const featured = worldFeatures.map(({ key }) => pairs.find((p) => p.key === key)!)
const counts = new Map(featured.map((p) => [p.place, 1]))
const ranked = pairs
  .filter((p) => !featured.includes(p))
  .map((pair) => {
    const rank = counts.get(pair.place) || 0
    counts.set(pair.place, rank + 1)
    return { pair, rank }
  })
export const worldPairs = [...featured, ...ranked.sort((a, b) => a.rank - b.rank).map(({ pair }) => pair)]
export const pairRegions = groupPlaces(pairs.map((p) => p.place))

const searchable = worldPairs.map((pair) => {
  const regions = pairRegions.filter((r) => r.places.includes(pair.place)).map((r) => r.label)
  const headline = worldFeatures.find((item) => item.key === pair.key)?.headline
  const text = normalize([
    pair.title, pair.place, headline, ...regions, pair.common, ...pair.refs.map(labelFor), ...pair.evidence,
  ].join(' '))
  return { pair, regions, text }
})

export function findPairs(query: string, relation = '全部', region = '') {
  const q = normalize(query)
  return searchable
    .filter(({ pair, regions, text }) =>
      (relation === '全部' || relation === pair.relation) &&
      (!region || regions.includes(region)) &&
      text.includes(q),
    )
    .map(({ pair }) => pair)
}
