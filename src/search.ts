import { followUpFor } from './editorial'
import { combineEvents } from './events'
import { labelKind } from './figureModel'
import { canonicalTerm, glossaryKeys, matchesGloss, termNames } from './glossary'
import guide from './guide.json'
import { allStories, defs, locations, normalize, searchStory } from './model'
import { findPages } from './readingIndex'
import { displayDate, items, products } from './shelf'
import { themesFor } from './themes'
import { findPairs } from './worldDiscovery'

export function isSearchShortcut(event: Pick<KeyboardEvent, 'metaKey' | 'ctrlKey' | 'key'>) {
  return (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k'
}

// Native dialogs initially focus the first focusable child (the close button).
export function showDialog(dialog: Pick<HTMLDialogElement, 'showModal'>, input?: Pick<HTMLInputElement, 'focus'> | null) {
  dialog.showModal()
  input?.focus()
}

function repeated(labels: string[]) {
  const seen = new Set<string>()
  const duplicates = new Set<string>()
  for (const label of labels) {
    if (seen.has(label)) duplicates.add(label)
    seen.add(label)
  }
  return duplicates
}

function indexFigures() {
  const figures = items.flatMap((entry) => entry.figures.map((figure, index) => ({ entry, figure, index })))
  const duplicates = repeated(figures.map(({ figure }) => figure.title))
  // Use the case's country and dates, not the usually longer span of the chart axis.
  const labels = figures.map(({ entry, figure }) => {
    if (!duplicates.has(figure.title)) return figure.title
    const places = Object.keys(entry.places)
    const dates = displayDate(entry)
    const context = places.length === 1 ? places[0] + '（' + dates + '）' : dates
    return figure.title + ' · ' + context
  })
  const collisions = repeated(labels)
  return figures.map(({ entry, figure, index }, i) => {
    const includeRef = collisions.has(labels[i])
    const title = labels[i] + (includeRef ? ' · ' + figure.ref : '')
    const caseName = title === figure.title && /^e-0[89]-/.test(entry.id) ? entry.title.split(' · ')[0] : ''
    const citation = includeRef ? '' : [caseName, figure.ref].filter(Boolean).join(' · ')
    const kind = labelKind(figure)
    const text = normalize(
      [citation, title, figure.period, figure.observations, figure.unit, kind, figure.kind === 'pie' ? '圓餅圖' : ''].join(' '),
    )
    return { entry, figure, index, title, citation, kind, text }
  })
}

export const indexedFigures = indexFigures()

export function findTerms(query: string) {
  const q = normalize(query)
  if (!q) return glossaryKeys
  const exact = canonicalTerm(query.trim())
  const matches = glossaryKeys.filter((key) =>
    matchesGloss(key, query) || termNames(key).some((name) => normalize(defs[name] || '').includes(q)),
  )
  const index = matches.indexOf(exact)
  if (index > 0) matches.unshift(...matches.splice(index, 1))
  return matches
}

export function searchCatalog(query: string) {
  const q = normalize(query)
  if (!q) return []
  const events = allStories.filter((story) => {
    const extra = followUpFor(story.id)
    const topic = guide[story.n - 1]
    return (
      searchStory(story, q) ||
      (['b-25', 'b-end', 'b-app-14'].includes(story.id) &&
        normalize('板塊 板塊運動 大西洋中洋脊 冰島 地熱').includes(q)) ||
      themesFor(story.id).some((t) => t.includes(q)) ||
      (extra && normalize(extra.title + extra.detail).includes(q)) ||
      (topic && normalize(topic.intro + topic.highlights.join(' ')).includes(q))
    )
  })
  const groups = [
    { kind: '地點', hits: Object.keys(locations).filter((p) => normalize(p + ' ' + locations[p][3]).includes(q)) },
    { kind: '書中事件', hits: combineEvents(events) },
    { kind: '跨書對讀', hits: findPairs(query) },
    { kind: '商品', hits: products.filter((p) => normalize(p).includes(q)) },
    { kind: '書頁', hits: findPages({ needle: query }) },
    { kind: '圖表', hits: indexedFigures.filter((item) => item.text.includes(q)) },
    { kind: '詞條', hits: findTerms(query) },
  ] as const
  return groups.filter((group) => group.hits.length)
}
