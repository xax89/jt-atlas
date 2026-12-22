import { blankScope, entries, products } from './shelf'
import { locations, findStory, normalize } from './model'
import { clearPages, pageIndex, findPages, reading } from './readingIndex'
import { scopeState, scopeParams } from './MapFilters'
import { metricFor } from './indicators'
import { pairRegions } from './worldDiscovery'
import type { TimelineWindow } from './timeline'

export const noFilter = { kind: '全部', ...blankScope }
export const init = {
  ...noFilter,
  tab: 0,
  place: '',
  id: '',
  detail: false,
  memory: false,
  needle: '',
  topic: 0,
  paper: 0,
  volumeId: '',
  figure: -1,
  cross: '',
  crossRegion: '',
  commodity: '',
  offset: 0,
  timelineWindow: undefined as TimelineWindow | undefined,
  shelfQuery: '',
  shelfKind: '',
  differences: false,
  selection: [] as string[],
  drawer: 0,
  pageFilter: clearPages,
  card: '',
  story: '',
  note: '',
  mode: '',
  focus: '',
  when: '',
}
export type View = typeof init
export function readView(hash: string): View {
  const url = new URLSearchParams(hash.slice(1))
  const scope = scopeState(url)
  scope.metric = metricFor(url.get('metric') || '')?.key || ''
  const id = url.get('read') || ''
  if (entries.has(id))
    return {
      ...init,
      tab: 1,
      mode: 'book',
      volumeId: id,
      figure: url.has('figure') ? Number(url.get('figure')) : -1,
    }
  if (url.has('cross')) {
    const cross = url.get('cross') || ''
    const region = url.get('region') || ''
    const crossRegion = !cross && pairRegions.some((r) => r.label === region) ? region : ''
    return { ...init, tab: 1, mode: 'cross', cross, crossRegion }
  }
  if (url.has('supply')) {
    const product = normalize(url.get('supply') || '')
    return { ...init, tab: 1, mode: 'supply', commodity: products.includes(product) ? product : '黃豆' }
  }
  if (url.has('figures')) return { ...init, ...scope, tab: 1, mode: 'figures' }
  if (url.has('charts')) {
    const pageFilter = { ...clearPages, group: '圖表集' }
    const target = Number(url.get('charts'))
    const paper = pageIndex.get(target)?.plot ? target : findPages(pageFilter)[0]?.page || 0
    return { ...init, tab: 1, mode: 'pages', pageFilter, paper }
  }
  const paper = Number(url.get('page'))
  if (pageIndex.has(paper) || url.has('pages'))
    return { ...init, tab: 1, mode: 'pages', paper: paper || reading[0].page }
  const name = url.get('place') || ''
  const place = Object.hasOwn(locations, name) ? name : ''
  if (url.has('timeline'))
    return { ...init, ...scope, tab: 2, place, mode: url.get('timeline') === 'annual' ? 'annual' : '' }
  if (url.has('topics')) return { ...init, ...scope, tab: 1, place }
  if (url.has('graph'))
    return { ...init, tab: 1, mode: 'graph', focus: findStory(url.get('graph') || '')?.id || 'fisheries' }
  if (url.has('notes')) return { ...init, tab: 3, mode: url.get('notes') === 'lex' ? 'lex' : '' }
  if (url.has('review')) return { ...init, tab: 4 }
  if (url.has('library')) return { ...init, tab: 5 }
  const story = findStory(url.get('event') || '')
  return { ...init, ...scope, place, id: story?.id || '' }
}

export function viewHash(v: View) {
  // Only public information belongs in a URL. Never serialize a personal
  // card, a note ID, an account, or free-text search in the browser history.
  if (v.tab >= 3)
    return v.tab === 3 ? (v.mode === 'lex' ? '#notes=lex' : '#notes') : v.tab === 4 ? '#review' : '#library'
  if (v.tab === 1) {
    if (v.mode === 'book') return '#read=' + v.volumeId + (v.figure >= 0 ? '&figure=' + v.figure : '')
    if (v.mode === 'cross') {
      const region = !v.cross && v.crossRegion ? '&region=' + encodeURIComponent(v.crossRegion) : ''
      return '#cross=' + encodeURIComponent(v.cross) + region
    }
    if (v.mode === 'supply') return '#supply=' + encodeURIComponent(v.commodity)
    if (v.mode === 'graph') return '#graph=' + encodeURIComponent(v.focus)
    if (v.mode === 'pages')
      return v.paper ? (v.pageFilter.group === '圖表集' ? '#charts=' : '#page=') + v.paper : '#pages'
  }
  const args = scopeParams(v)
  if (v.tab === 0 && v.id) args.set('event', v.id)
  if (v.place) args.set('place', v.place)
  if (v.tab === 1 && v.mode === 'figures') args.set('figures', 'all')
  const section =
    v.tab === 2
      ? v.mode === 'annual'
        ? 'timeline=annual'
        : 'timeline'
      : v.tab === 1 && v.mode !== 'figures'
        ? 'topics'
        : ''
  const hash = [section, args.toString()].filter(Boolean).join('&')
  return hash ? '#' + hash : ''
}
