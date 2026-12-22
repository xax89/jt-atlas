import {
  GlossaryAliases, GlossaryLabel, GlossaryPicture, GlossaryText, OpenGlossary, hasDetails, isName,
} from './GlossaryText'
import { bilingual, canonicalTerm, glossParts, mentionsTerm, termNames } from './glossary'
import { init, noFilter, readView, viewHash, type View } from './routes'
import { useAtlasHistory } from './useAtlasHistory'
import { useEffect, useLayoutEffect, useState, useRef, useMemo, useCallback, Fragment } from 'react'
import type { ReactNode, RefObject } from 'react'
import guide from './guide.json'
import { createRoot } from 'react-dom/client'
import {
  BookOpen,
  MapPinned,
  Network,
  Search,
  UserRound,
  ArrowLeft,
  ArrowUpRight,
  ArrowUp,
  ArrowDown,
  Bookmark,
  BookmarkCheck,
  ChevronDown,
  ChevronRight,
  X,
  NotebookPen,
  Map as MapIcon,
  Layers,
  Plus,
  Compass,
  Share2,
  RotateCcw,
  RefreshCw,
  ChartNoAxesCombined,
  Globe2,
  List,
} from 'lucide-react'
import {
  keys,
  stories as originalStories,
  allStories as stories,
  locations,
  defs,
  topics,
  period,
  normalize,
  grades,
  num,
  chapter,
  source,
  years,
  unique,
  searchStory,
  status,
  notesOf,
  stamp,
  personalCards,
  findStory,
} from './model'
import type { Story, Card } from './model'
import './style.css'
import './Home.css'
import { countries } from './CountryText'
import { mapLinks } from './mapLinks'
import { stages, supplyChain, supplyLinks } from './supply'
import { Afterword, PlateNote } from './Afterword'
import { glossarySources, markedSentences, followUps } from './editorial'
import { PlaceList } from './PlaceList'
import AtlasMap from './Map'
import Reading from './Reading'
import { reading, clearPages, findPages, pageIndex, annual, matchesSection } from './readingIndex'
import type { PageFilter } from './readingIndex'
import Notes from './Notes'
import Cards from './Cards'
import { useAccount } from './account'

import {
  AtlasDoors,
  Stacks,
  Duplex,
  BookReader,
  CombinedCharts,
  Supply,
  Trails,
  NewDetail,
} from './AtlasBooks'
import type { Navigate } from './AtlasBooks'
import { entries, volumes, bookOf, byScope, productMap, shortName, products, topicOf } from './shelf'
import { annualKey, themesFor, themeLabel, layers } from './themes'
import { formatYear } from './chronology'
import { combineEvents, timelineRows, byline } from './events'
import { TimelineList } from './TimelineList'
import { eraTargets, type TimelineWindow } from './timeline'
import { pairs } from './connections'
import { findTerms, isSearchShortcut, searchCatalog, showDialog } from './search'
import { worldFeatures, worldPicks } from './worldDiscovery'
import { Filters, scopeParams, scopeLabel } from './MapFilters'
import { metricChoices, metricFor } from './indicators'
const pages = ['關係地圖', '議題索引', '事件年表', '知識筆記', '複習中心', '我的書庫']
const allYears = stories.flatMap(years)
const start = Math.min(...allYears),
  end = Math.max(...allYears)
function Modal({ children, close, label, initialFocus }: {
  children: ReactNode
  close: () => void
  label: string
  initialFocus?: RefObject<HTMLInputElement | null>
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const el = ref.current!
    showDialog(el, initialFocus?.current)
    return () => el.close()
  }, [initialFocus])
  return (
    <dialog
      className="atlas-pop"
      ref={ref}
      aria-label={label}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="pop-in">
        <div className="row between">
          <b className="eyebrow">{label}</b>
          <button className="icon" onClick={close} aria-label="關閉">
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
const today = (time: number) => new Date(time).toLocaleDateString('zh-TW')
const filterStory = (s: Story, v: View) =>
  (v.kind === '全部' || (s.n ? chapter(s.n) === v.kind : topicOf(s).includes(v.kind))) && byScope(s, v)
const pill = (s: Story) => (s.n ? chapter(s.n) : shortName(s.id))
function App() {
  const [v, setV] = useState<View>(() => readView(location.hash))
  const [pop, popup] = useState(''),
    [query, setQuery] = useState(''),
    [keyword, setKeyword] = useState('')
  const searchInput = useRef<HTMLInputElement>(null)
  const openSearch = useCallback(() => {
    setQuery('')
    popup('search')
    // Repeating the shortcut while search is open does not remount the dialog.
    searchInput.current?.focus()
  }, [])
  const [msg, say] = useState(''),
    timer = useRef<number>(0)
  const toast = useCallback((s: string) => {
    say(s)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => say(''), 3000)
  }, [])
  const { data, patch, personal, identity, show, panel } = useAccount(toast)
  const [selected, select] = useState('')
  const expand = (drawer: number) => setV((s) => ({ ...s, drawer }))
  const [pageNo, setPageNo] = useState(0)
  const [featureStart, setFeatureStart] = useState(0)
  const pane = useRef<HTMLElement>(null),
    touch = useRef(0)

  const topicsKey = v.tab + '-' + v.id + '-' + v.place + '-' + v.mode
  const sourceStory = findStory(v.id),
    place = v.place
  const metric = metricFor(v.metric)
  const active = useMemo(
    () =>
      stories
        .filter((s) => filterStory(s, v))
        .map((s) => productMap(s, v.product))
        .filter((s) => !v.place || v.tab === 0 || !!s.places[v.place]),
    [v.tab, v.place, v.kind, v.lo, v.hi, v.layers, v.books, v.product, v.undated],
  )
  const combined = useMemo(() => combineEvents(active), [active])
  const story = combined.find((s) => s.id === v.id) || sourceStory
  const home = !place && !story && !v.memory && !metric && !scopeParams(v).size
  const local = place ? combined.filter((s) => s.places[place]) : combined
  const mapStories = story ? [story] : place ? local : active
  const bookPlaces = useMemo(
    () =>
      v.lo || v.hi || v.memory || v.layers.length || v.product || (v.books.length && !v.books.includes('w'))
        ? []
        : unique(reading.filter((r) => matchesSection(r, v.kind)).flatMap((r) => r.places)),
    [v.lo, v.hi, v.kind, v.memory, v.layers, v.product, v.books],
  )
  // Text matches can remain in the reading index without adding unrelated
  // places to a commodity map. Only the book's product-specific roles are drawn.
  const supply = v.product && !metric && !v.memory && v.tab === 0
    ? supplyChain(v.product, '', new Set(mapStories.map((s) => s.id)))
    : undefined
  const visible =
    metric && !v.memory
      ? Object.keys(metric.values)
      : supply
        ? keys(supply.colors)
        : unique(mapStories.flatMap((s) => keys(s.places)).concat(place ? [place] : story ? [] : bookPlaces))
  const eventLinks = supply
    ? supplyLinks(mapStories, supply.colors)
    : (metric ? [] : story ? [story] : place ? local : v.product ? combined : []).flatMap((s) =>
        s.links.map(([from, to, type]) => ({ from, to, type, id: s.id })),
      )
  const [expandedLinks, showLinks] = useState(false)
  useEffect(() => showLinks(false), [place, v.id])
  const directLinks = mapLinks(eventLinks, place)
  const links = expandedLinks ? eventLinks : directLinks
  const linkControl =
    place && eventLinks.length > directLinks.length ? (
      <div className="link-control">
        <span>
          {expandedLinks ? '事件連線' : '直接連線'} · {links.length} 條
        </span>
        <button
          role="switch"
          aria-checked={expandedLinks}
          aria-label="顯示事件中其他地點的連線"
          onClick={() => showLinks(!expandedLinks)}
        >
          <i aria-hidden="true" />
          含其他地點間的連線
        </button>
      </div>
    ) : null
  const cards = useMemo(() => personalCards(data).filter((c) => !data['hide:' + c.id]), [data])
  const activeIds = new Set(active.map((s) => s.id))
  const scope = cards.filter((c) => !c.story || activeIds.has(c.story) || c.refs?.some((r) => activeIds.has(r)))
  const memory = v.memory
    ? Object.fromEntries(visible.map((p) => [p, status(scope, data, p).grade]))
    : undefined
  const current = status(scope, data, place)
  const notes = notesOf(data)
  const notesFor = (id: string) => notes.filter((n) => n.story === id || n.body.includes('[[事件/' + id + ']]'))
  const publicPath = location.pathname + viewHash(v)
  const { back, replace } = useAtlasHistory(v, setV, pane, identity, () => {
    popup('')
    select('')
    setPageNo(0)
  })
  function go(changes: Partial<View>, reset = false) {
    const next = {
      ...(reset ? init : v),
      offset: 0,
      timelineWindow: undefined,
      drawer: 0,
      shelfQuery: '',
      shelfKind: '',
      crossRegion: '',
      differences: false,
      selection: [],
      ...changes,
    }
    setV(next)
    popup('')
    select('')
    setPageNo(0)
    if (personal && next.mode === 'book' && next.volumeId) {
      const id = next.volumeId
      patch({
        ['read:' + id]: true,
        ['trail:' + id]: {
          tab: 1,
          mode: 'book',
          id,
          volumeId: id,
          figure: next.figure,
          place: '',
          date: Date.now(),
        },
        last: id,
      })
    }
    if (personal && next.tab === 0 && (next.id || next.place)) {
      const key = next.id || next.place
      patch({
        ['trail:' + key]: { ...next, date: Date.now() },
        ...(next.id ? { last: next.id, ['read:' + next.id]: true } : {}),
      })
    }
  }
  const tab = (i: number) =>
    go(
      {
        tab: i,
        ...(i === 0 || i === 1 || i === 2
          ? {
              place: v.tab <= 2 && !v.id && (i !== 0 || v.tab !== 0) ? v.place : '',
              kind: v.kind,
              lo: v.lo,
              hi: v.hi,
              books: v.books,
              layers: v.layers,
              product: v.product,
              undated: v.undated,
              metric: i === 0 ? v.metric : '',
            }
          : {}),
      },
      true,
    )
  const openStory = (id: string, when = '') => {
    const s = findStory(id)
    if (!s) return toast('找不到這個事件。')
    if (!s.n && !keys(s.places).length) return go({ tab: 1, mode: 'book', volumeId: id }, true)
    go({
      tab: 0,
      id,
      place: (combined.find((x) => x.id === s.id) || s).places[place] ? place : '',
      pageFilter: clearPages,
      paper: 0,
      detail: !!when,
      when,
      memory: false,
      mode: '',
      ...(filterStory(s, v) ? {} : noFilter),
      metric: '',
    })
  }
  const openPlace = (name: string, reset = false) =>
    go({
      tab: 0,
      place: name,
      pageFilter: clearPages,
      paper: 0,
      id: '',
      detail: false,
      mode: '',
      focus: '',
      when: '',
      ...(reset ? noFilter : {}),
    })
  const word = (name: string) => {
    if (!hasDetails(name)) return toast('這個詞暫無釋義。')
    setKeyword(canonicalTerm(name))
    popup('term')
  }
  const names = termNames(keyword)
  const otherDefinitions = unique(names.slice(1).map((name) => defs[name])).filter(
    (text) => text && text !== defs[keyword],
  )
  const needed = (fn: () => void) => {
    if (!personal) {
      popup('')
      show()
    } else fn()
  }
  const write = (id = 'new', storyId = '') =>
    needed(() => go({ tab: 3, mode: 'mine', note: id, story: storyId }, true))
  const seeCards = (storyId = '', p = '', needle = '', id = '') =>
    go({ tab: 4, story: storyId, place: p, needle, card: id }, true)
  const readPage = (paper = 0, filter: Partial<PageFilter> = {}) => {
    const pageFilter = { ...clearPages, ...filter }
    const list = findPages(pageFilter)
    go(
      {
        tab: 1,
        mode: 'pages',
        paper: list.find((r) => r.page === paper)?.page || list[0]?.page || 0,
        pageFilter,
      },
      true,
    )
  }
  const updatePage = (changes: Partial<PageFilter>, paper?: number) => {
    if (changes.needle !== undefined) replace()
    const pageFilter = { ...v.pageFilter, ...changes }
    const list = findPages(pageFilter)
    select('')
    setV({ ...v, pageFilter, paper: list.find((r) => r.page === paper)?.page || list[0]?.page || 0 })
  }
  const graph = (id: string) => go({ tab: 1, mode: 'graph', focus: id }, true)
  const memoryView = () => needed(() => go({ tab: 0, memory: true }, true))
  const makeCard = (text: string, storyId: string, prompt = '', citation = '', ref = '') =>
    needed(() => {
      const old = cards.find((c) => c.story === storyId && c.a === text && (!ref || c.refs?.includes(ref)))
      if (old) {
        seeCards('', '', '', old.id)
        toast('這段內容已在你的卡庫')
        return
      }
      const id = stamp(),
        s = findStory(storyId)
      const item: Card = {
        id,
        story: storyId,
        kind: '問答',
        q: prompt || (s ? s.title + '｜' : '') + '這段的重點是什麼？',
        ...(citation ? { citation } : {}),
        ...(ref ? { refs: [ref] } : {}),
        a: text,
        place: '',
        tag: '選文',
      }
      patch({ ['card:' + id]: item })
      select('')
      toast('已加入卡庫，可以直接修改題目。')
      seeCards('', '', '', id)
    })
  const nav: Navigate = {
    back,
    map: openStory,
    volumeScope: (code, tab) => go({ books: [code], tab }, true),
    place: (p) => (v.mode === 'supply' ? go({ product: v.commodity, place: p }, true) : openPlace(p, true)),
    state: v,
    adjust: (changes) => setV((prev) => ({ ...prev, ...changes })),
    source: (id, figure = -1) => {
      if (id.includes('@')) {
        const [key, n] = id.split('@')
        id = key
        figure = Number(n)
      }
      if (/^p\d+$/.test(id)) return readPage(Number(id.slice(1)))
      if (id === v.volumeId && v.mode === 'book' && v.figure === figure && figure >= 0)
        return document.getElementById('figure-' + figure)?.scrollIntoView({ block: 'start' })
      if (entries.has(id)) return go({ tab: 1, mode: 'book', volumeId: id, figure }, true)
      openStory(id)
    },
    cross: (key) => go({ tab: 1, mode: 'cross', cross: key }, true),
    products: (name = '') =>
      go(
        { tab: 1, mode: 'supply', commodity: name || products.find((x) => x === '黃豆') || products[0] || '' },
        true,
      ),
    charts: () =>
      go({ tab: 1, mode: 'figures', id: '', place: '', metric: '', shelfQuery: pop === 'search' ? query : '' }),
    library: () => tab(5),
    version: () => popup('compare'),
    write: (id) => write('new', id),
    metric: (id, n) => go({ metric: id + '.' + n }, true),
    card: (key) => seeCards('', '', '', 'cross-' + key),
  }
  const saved = (key: string) => !!data['star:' + key]
  const star = (key: string) => (
    <button
      className={'icon ' + (saved(key) ? 'on' : '')}
      aria-label={saved(key) ? '取消收藏' : '收藏'}
      title={saved(key) ? '取消收藏' : '收藏'}
      onClick={() =>
        needed(() => {
          patch({ ['star:' + key]: !saved(key) })
          toast(saved(key) ? '已取消收藏' : '已加入我的書庫')
        })
      }
    >
      {saved(key) ? <BookmarkCheck /> : <Bookmark />}
    </button>
  )
  useEffect(() => {
    if (!personal) {
      if (v.memory || v.mode === 'mine') {
        replace()
        setV({ ...init, tab: v.mode === 'mine' ? 3 : 0 })
      }
    }
  }, [identity, personal])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isSearchShortcut(e)) {
        e.preventDefault()
        openSearch()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [openSearch])
  useEffect(() => {
    document.title =
      ((v.mode === 'book' && entries.get(v.volumeId)?.title) ||
        (v.mode === 'cross' && '跨書對讀') ||
        (v.mode === 'supply' && v.commodity + '供應鏈') ||
        (v.mode === 'pages' && pageIndex.get(v.paper)?.title) ||
        story?.title ||
        (v.tab ? pages[v.tab] : place) ||
        'JT Atlas') + '｜世界知識圖誌'
    pane.current?.scrollTo(0, v.offset || 0)
  }, [topicsKey, publicPath])
  const choose = (e: React.SyntheticEvent) => {
    const sel = window.getSelection()
    select(
      sel && !sel.isCollapsed && e.currentTarget.contains(sel.anchorNode)
        ? sel.toString().trim().slice(0, 2500)
        : '',
    )
  }
  function rich(text: string, seen = new Set<string>()) {
    return <GlossaryText parts={glossParts(text, seen)} />
  }
  function pageText(text: string) {
    const seen = new Set<string>()
    const sentences = text.split(/(?<=。)/)
    return sentences.map((part, i) =>
      markedSentences.has(part.trim()) ? (
        <mark key={i}>{rich(part, seen)}</mark>
      ) : (
        <Fragment key={i}>{rich(part, seen)}</Fragment>
      ),
    )
  }
  const slice = (s: Story) => (
    <button className="story-item" key={s.id} onClick={() => openStory(s.id)}>
      <span>
        <small>
          {pill(s)}　{period(s)} · {byline(s.id)}
        </small>
        <b>{countries(s.title, v.tab === 2 ? 'timeline' : undefined)}</b>
        <span className="muted">{countries(keys(s.places).join(' · '))}</span>
      </span>
      <ChevronRight size={18} />
    </button>
  )
  const lens = (
    <button
      className={'map-option lens-toggle' + (scopeParams(v).size ? ' active' : '')}
      onClick={() => popup('filters')}
      aria-label="書籍、圖層與時間"
    >
      <Layers size={17} />{' '}
      <span className="lens-wide">
        {metric ? '地圖指標' : scopeParams(v).size ? scopeLabel(v) : '圖層與時間'}
      </span>
      <span className="lens-narrow">
        {metric
          ? '地圖指標'
          : v.lo && v.lo === v.hi
            ? formatYear(v.lo) + ' 年'
            : scopeParams(v).size
              ? '篩選中'
              : '篩選'}
      </span>
    </button>
  )
  const filter = (
    <div className="row">
      {lens}
      {(v.tab !== 1 || !!v.mode) && (
        <button className="btn compact" onClick={() => nav.products(v.product)}>
          <Compass size={16} />
          商品供應鏈
        </button>
      )}
    </div>
  )
  function searchModal() {
    const q = normalize(query)
    const groups = searchCatalog(query)
    const legacyBook = normalize('圖解簡明世界局勢 易博士 2020 年版').includes(q)
    const foundBooks = volumes.filter((b) => normalize(b.title + b.author + b.edition).includes(q))
    const privateList = personal && q ? notes.filter((n) => normalize(n.body + n.title + n.tag).includes(q)) : []
    const personalMatches = personal && q
      ? cards.filter((c) => data['card:' + c.id] && normalize(c.q + c.a).includes(q))
      : []
    return (
      <>
        <label className="search-field">
          <Search />
          <input
            ref={searchInput}
            aria-label="搜尋地點、事件、書名、書頁、圖表或筆記"
            placeholder="搜尋地點、書名或事件"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        {!q ? (
          <>
            <h3>從六大洲出發</h3>
            <div className="world-shortcuts">
              {worldPicks.map(({ region, place }) => (
                <button key={place} className="btn" onClick={() => openPlace(place, true)}>
                  <small>{region}</small>
                  {countries(place)}
                </button>
              ))}
            </div>
            <h3>從書中探索</h3>
            <AtlasDoors nav={nav} />
            <button className="story-item" onClick={() => readPage()}>
              <span>
                書頁與圖表 <small>可輸入書頁或 PDF 頁序，例如 PDF 37</small>
              </span>
              <ChevronRight />
            </button>
            <h3>世界選讀</h3>
            {worldPicks.map(({ region, story }) => (
              <button className="story-item world-pick" key={story.id} onClick={() => openStory(story.id)}>
                <span>
                  <small>
                    {region} · {countries(keys(story.places)[0])}　／　{countries(shortName(story.id))}
                  </small>
                  {countries(story.title)}
                </span>
                <ChevronRight size={16} />
              </button>
            ))}
          </>
        ) : (
          <>
            {groups.map(({ kind, hits }) => (
              <Fragment key={kind}>
                <div className="row between">
                  <h3>{kind} · {hits.length}</h3>
                  {kind === '書頁' && hits.length > 4 && (
                    <button className="text-btn" onClick={() => readPage(0, { needle: query })}>
                      查看全部 <ArrowUpRight />
                    </button>
                  )}
                </div>
                {kind === '地點' && (
                  <div className="row">
                    {hits.map((p) => (
                      <button key={p} className="btn" onClick={() => openPlace(p, true)}>
                        {countries(p)}
                      </button>
                    ))}
                  </div>
                )}
                {kind === '書中事件' && hits.map(slice)}
                {kind === '跨書對讀' && hits.map((p) => (
                  <button key={p.key} className="story-item" onClick={() => nav.cross(p.key)}>
                    <span>
                      <small>{p.relation} · {countries(p.place)}</small>
                      {countries(p.title)}
                    </span>
                    <ChevronRight size={16} />
                  </button>
                ))}
                {kind === '商品' && (
                  <div className="row">
                    {hits.map((p) => (
                      <button className="chip" key={p} onClick={() => nav.products(p)}>
                        {countries(p)}
                      </button>
                    ))}
                  </div>
                )}
                {kind === '書頁' && hits.slice(0, 4).map((r) => (
                  <button key={r.page} className="story-item" onClick={() => readPage(r.page)}>
                    <span>
                      {countries(r.title)}
                      <small>
                        書頁 {r.page} · PDF {r.page + 4}
                        {r.plot ? ' · ' + r.plot.kind : r.table ? ' · 比較表' : ''}
                        {r.check ? ' · 校註' : ''}
                      </small>
                    </span>
                    <ChevronRight />
                  </button>
                ))}
                {kind === '圖表' && (
                  <>
                    {hits.slice(0, 8).map(({ entry, citation, index, title }) => (
                      <button className="story-item" key={entry.id + '@' + index} onClick={() => nav.source(entry.id, index)}>
                        <span>
                          {countries(title)}
                          <small>{shortName(entry.id)}{citation && countries(' · ' + citation)}</small>
                        </span>
                        <ChevronRight size={16} />
                      </button>
                    ))}
                    {hits.length > 8 && (
                      <button className="text-btn" onClick={nav.charts}>開啟跨書圖表集</button>
                    )}
                  </>
                )}
                {kind === '詞條' && (
                  <div className="row">
                    {hits.map((t) => (
                      <button className={isName(t) ? 'chip violet' : 'chip'} key={t} onClick={() => word(t)}>
                        {countries(bilingual(t))}
                      </button>
                    ))}
                  </div>
                )}
              </Fragment>
            ))}
            {(legacyBook || foundBooks.length > 0) && <h3>書籍</h3>}
            {legacyBook && (
              <button className="story-item" onClick={() => tab(5)}>
                《圖解簡明世界局勢》2020 年版
                <ChevronRight />
              </button>
            )}
            {foundBooks.map((b) => (
              <button key={b.code} className="story-item" onClick={() => nav.source(b.entries[0].id)}>
                《{b.title}》　{b.author}
                <ChevronRight />
              </button>
            ))}
            {personal && privateList.length + personalMatches.length > 0 && (
              <>
                <h3>我的筆記與卡片</h3>
                {privateList.map((n) => (
                  <button key={n.id} className="story-item" onClick={() => write(n.id)}>
                    {countries(n.title || '未命名筆記')}
                  </button>
                ))}
                {personalMatches.map((c) => (
                  <button className="story-item" key={c.id} onClick={() => seeCards('', '', '', c.id)}>
                    {countries(c.q)}
                  </button>
                ))}
              </>
            )}
            {!groups.length && !legacyBook && !foundBooks.length && !privateList.length && !personalMatches.length && (
              <p className="empty">沒有符合的資料，試試地名或議題關鍵字。</p>
            )}
          </>
        )}
      </>
    )
  }

  function detail(s: Story) {
    const defined = unique(s.terms.map(canonicalTerm)).filter(hasDetails)
    if (!s.n)
      return (
        <>
          <div className="s-meta">
            {shortName(s.id)}　／　{period(s)} · {byline(s.id)}
          </div>
          <h1><GlossaryText text={s.title} context="timeline" /></h1>
          <div className="role-list">
            {Object.entries(s.places).map(([name, role]) => (
              <button key={name} onClick={() => openPlace(name)}>
                <strong>{countries(name)}</strong>
                <span>{countries(role)}</span>
                <ArrowUpRight size={15} />
              </button>
            ))}
          </div>
          <h3>書中整理</h3>
          <section className="editorial" onMouseUp={choose} onTouchEnd={choose}>
            <p>{pageText(s.summary)}</p>
          </section>
          <div className="row reader-tools">
            <button className="text-btn" onClick={() => write('new', s.id)}>
              <NotebookPen />
              筆記
            </button>
            <button
              className="text-btn"
              onClick={() => makeCard(selected || s.summary, s.id, s.title, source(s))}
            >
              <Plus />
              {selected ? '選文製卡' : '製卡'}
            </button>
            <button className="text-btn" onClick={() => graph(s.id)}>
              <Network />
              關聯圖
            </button>
          </div>
          {s.id === 'a-09-2' && (
            <button className="sheet-ref" onClick={() => openPlace('荷蘭', true)}>
              <span>
                {countries('荷蘭')} · 受禁運影響的市場
                <small>《圖解簡明世界局勢》書頁 132 · 延伸到溫室與玫瑰貿易</small>
              </span>
              <ArrowUpRight />
            </button>
          )}
          <Afterword id={s.id} />
          <NewDetail id={s.id} nav={nav} />
          <PlateNote id={s.id} />
          <div className="row smallspace">
            {defined.map((t) => (
              <button className={isName(t) ? 'chip violet' : 'chip'} key={t} onClick={() => word(t)}>
                {countries(bilingual(t))}
              </button>
            ))}
          </div>
          {personal &&
            notesFor(s.id).map((n) => (
              <button key={n.id} className="story-item" onClick={() => write(n.id)}>
                {countries(n.title || n.body.slice(0, 32))}
                <ChevronRight />
              </button>
            ))}
        </>
      )
    const figures = findPages({ topic: s.n, group: '圖表集' })
    const entry = guide[s.n - 1]
    const extra = stories
      .filter(
        (o) =>
          o.id !== s.id &&
          (o.n === s.n ||
            o.terms.some((t) => defined.includes(canonicalTerm(t))) ||
            keys(o.places).filter((k) => s.places[k]).length > 1),
      )
      .slice(0, 5)
    const seen = new Set<string>()
    const paragraphs = s.summary.split(/(?<=。)/).filter(Boolean)
    return (
      <>
        <div className="s-meta">
          {chapter(s.n)}篇　{num(s.n)}　／　{period(s)}
        </div>
        <h1><GlossaryText text={s.title} context="timeline" /></h1>
        <div className="role-list">
          {Object.entries(s.places).map(([p, r]) => (
            <button key={p} onClick={() => openPlace(p)}>
              <strong>{countries(p)}</strong>
              <span>{countries(r)}</span>
              <ArrowUpRight size={15} />
            </button>
          ))}
        </div>
        <div className="row between smallspace">
          <h3>書中整理</h3>
          <small>出版時觀點</small>
        </div>
        <section className="editorial" onMouseUp={choose} onTouchEnd={choose}>
          <p>
            {paragraphs.map((p, i) =>
              markedSentences.has(p.trim()) ? (
                <mark key={i}>{rich(p, seen)}</mark>
              ) : (
                <Fragment key={i}>{rich(p, seen)}</Fragment>
              ),
            )}
          </p>
          {v.detail && (
            <>
              <h3>背景與影響</h3>
              <p>{rich(s.detail)}</p>
              <h3>議題導讀 · {countries(topics[s.n - 1])}</h3>
              <p>{rich(entry.intro)}</p>
              <ul>
                {entry.highlights.map((line, i) => (
                  <li key={i}>{rich(line)}</li>
                ))}
              </ul>
              <small>導讀參照書頁 {entry.pages.join('、')}</small>
              <h3>事件時間線</h3>
              <div className="time-list">
                {s.time.map(([t, txt, page], i) => (
                  <div className={v.when === t ? 'hot' : ''} key={i}>
                    <b>{countries(t)}</b>
                    <span>
                      <GlossaryText text={txt} context="timeline" />{' '}
                      <button className="text-btn" onClick={() => readPage(page)}>
                        書頁 {page}
                        <ArrowUpRight />
                      </button>
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
        <small className="source">{countries(source(s))}</small>
        <Afterword id={s.id} />
        <div className="row reader-tools">
          <button className="btn primary grow" onClick={() => setV({ ...v, detail: !v.detail })}>
            {v.detail ? '收合脈絡' : '展開完整脈絡'} {v.detail ? <ArrowUp /> : <ChevronDown />}
          </button>
          <button className="btn" onClick={() => write('new', s.id)}>
            <NotebookPen />
            筆記
          </button>
          <button className="btn" onClick={() => makeCard(selected || s.summary, s.id)}>
            <Plus />
            {selected ? '選文製卡' : '製卡'}
          </button>
        </div>
        <button className="sheet-ref" onClick={() => readPage(s.page, { topic: s.n })}>
          <BookOpen size={19} />
          <span className="grow">書頁與圖表 · 第 {s.page} 頁</span>
          <ChevronRight size={18} />
        </button>
        {!!figures.length && (
          <button className="text-btn" onClick={() => readPage(s.page, { topic: s.n, group: '圖表集' })}>
            <ChartNoAxesCombined />
            本題圖表 · {figures.length} 張<ArrowUpRight />
          </button>
        )}
        <Trails id={s.id} nav={nav} />
        <Trails id={'p' + s.page} nav={nav} />
        {!!defined.length && <h3>延伸補充 · 詞解</h3>}
        <div className="row">
          {defined.map((t) => (
            <button className={'chip ' + (isName(t) ? 'violet' : '')} key={t} onClick={() => word(t)}>
              {countries(bilingual(t))}
            </button>
          ))}
        </div>
        <div className="row smallspace">
          <button className="text-btn" onClick={() => graph(s.id)}>
            <Network />
            知識關聯圖
          </button>
          <button className="text-btn" onClick={() => seeCards(s.id)}>
            <Layers />
            相關卡片
          </button>
        </div>
        {v.detail && (
          <>
            <h3>關係依據</h3>
            {s.links.length ? (
              s.links.map(([a, b, t], i) => (
                <div className="ref-line row" key={i}>
                  <span className={'swatch k' + t}>{countries(t)}</span>
                  <b>
                    {countries(a)} {t === '影響' ? '→' : '與'} {countries(b)}
                  </b>
                  <small>
                    {countries(s.places[a])} · {countries(s.places[b])}
                  </small>
                </div>
              ))
            ) : (
              <span>此為單一地點的事件。</span>
            )}
            <small>關係與詞解依本書相關段落整理，時間先後不代表因果。</small>
            <h3>書籍與版本</h3>
            <button className="text-btn" onClick={() => tab(5)}>
              《圖解簡明世界局勢》 2020 年版 <ArrowUpRight />
            </button>
            <p>
              <button className="btn" onClick={() => popup('compare')}>
                選擇版本對讀
              </button>
            </p>
          </>
        )}
        {personal && (
          <>
            <h3>我的筆記 · {notesFor(s.id).length}</h3>
            {notesFor(s.id).map((n) => (
              <button className="story-item" key={n.id} onClick={() => write(n.id)}>
                {countries(n.title || n.body.slice(0, 26) || '草稿')}
                <ChevronRight />
              </button>
            ))}
            <button className="text-btn" onClick={() => patch({ ['read:' + s.id]: !data['read:' + s.id] })}>
              {data['read:' + s.id] ? '標記未讀' : '標記已讀'}
            </button>
          </>
        )}
        {extra.length > 0 && (
          <>
            <h3>接著讀</h3>
            {extra.map(slice)}
          </>
        )}
      </>
    )
  }
  function region() {
    const others = unique(local.flatMap((s) => keys(s.places))).filter((p) => p !== place)
    const placeFilter = { bookPlace: place, section: v.kind === '全部' ? '' : v.kind }
    const refs =
      v.lo || v.hi || v.product || v.layers.length || (v.books.length && !v.books.includes('w'))
        ? []
        : findPages(placeFilter)
    const samePage = !local.length ? unique(refs.flatMap((r) => r.places)).filter((p) => p !== place) : []
    const atHome = local.filter((s) => keys(s.places).length === 1)
    const list = Object.fromEntries(others.map((p) => [p, local.filter((s) => s.places[p])]))
    return (
      <>
        <div className="s-meta">
          {v.memory ? '記憶地圖' : '關係地圖'}　／　{local.length} 件事
          {scopeParams(v).size > 0 && !metric ? ' · ' + scopeLabel(v) : ''}
        </div>
        <h1>{countries(place)}</h1>
        {linkControl}
        {followUps
          .filter((f) => local.some((it) => it.id === f.id))
          .map((f) => (
            <button className="latest-link" key={f.id} onClick={() => openStory(f.id)}>
              <small>後來怎麼了 · {f.date.slice(0, 4)}</small>
              <span>{countries(f.title)}</span>
              <ArrowUpRight size={16} />
            </button>
          ))}
        {v.product && (
          <button className="text-btn" onClick={() => nav.products(v.product)}>
            回看{v.product}供應鏈 · 箭頭表示書中流向，線寬不代表交易量
          </button>
        )}
        {metric && (
          <button className="sheet-ref" onClick={() => nav.source(metric.id, metric.figure)}>
            <span>
              {countries(metric.title)}
              <br />
              <b>
                {metric.values[place] ?? '未列'} {metric.unit}
              </b>
            </span>
            <ArrowUpRight />
          </button>
        )}
        {v.memory && (
          <section className="memory">
            <b>
              {current.grade || '尚無自評'}
              {current.manual ? ' · 手動' : ''}
            </b>
            　已評 {current.seen} / {current.total}，忘記 {current.fails}
            <div className="row">
              {grades.map((g, i) => (
                <button
                  key={g}
                  className={'btn g' + i}
                  aria-pressed={g === current.manual}
                  onClick={() => patch({ ['override:' + place]: g })}
                >
                  {g}
                </button>
              ))}
              <button className="text-btn" onClick={() => patch({ ['override:' + place]: null })}>
                重設
              </button>
            </div>
            <button className="btn primary" onClick={() => seeCards('', place)}>
              查看考點卡片
            </button>
          </section>
        )}
        {others.length > 0 && (
          <>
            <h3>相關地點 · {others.length}</h3>
            <div className="row">
              {others
                .sort((a, b) => list[b].length - list[a].length)
                .map((p) => (
                  <button
                    key={p}
                    className="btn compact"
                    onClick={() => setV({ ...v, focus: v.focus === p ? '' : p })}
                    aria-pressed={v.focus === p}
                  >
                    {countries(p)} <small>{list[p].length}</small>
                  </button>
                ))}
            </div>
          </>
        )}
        {!!refs.length && (
          <>
            <button className="sheet-ref" onClick={() => readPage(0, placeFilter)}>
              <BookOpen size={19} />
              <span className="grow">
                {countries(place)}的書頁與圖表 · {refs.length} 頁
              </span>
              <ChevronRight size={18} />
            </button>
            {!local.length && (
              <>
                {refs.slice(0, 5).map((r) => (
                  <button className="story-item" key={r.page} onClick={() => readPage(r.page, placeFilter)}>
                    <span>
                      <small>書頁 {r.page}</small>
                      {countries(r.title)}
                    </span>
                    <ArrowUpRight size={18} />
                  </button>
                ))}
                {!!samePage.length && (
                  <>
                    <h3>同頁地點</h3>
                    <p className="muted">這些地點在同一頁出現，尚未標示事件連線。</p>
                    <div className="row">
                      {samePage.map((p) => (
                        <button key={p} className="btn compact" onClick={() => openPlace(p, true)}>
                          {countries(p)}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </>
            )}
          </>
        )}
        {list[v.focus] ? (
          <>
            <div className="row between">
              <h3>
                {countries(place)}與{countries(v.focus)}
              </h3>
              <button className="text-btn" onClick={() => openPlace(v.focus)}>
                前往{countries(v.focus)}
                <ArrowUpRight />
              </button>
              {star('pair:' + place + '|' + v.focus)}
            </div>
            {list[v.focus].map((s) => (
              <div key={s.id}>
                <small>
                  {countries(s.places[place])} · {countries(s.places[v.focus])}
                </small>
                {slice(s)}
              </div>
            ))}
          </>
        ) : (
          <>
            {local.length > atHome.length && (
              <>
                <h3>跨地關係</h3>
                {local.filter((s) => !atHome.includes(s)).map(slice)}
              </>
            )}
            {atHome.length > 0 && (
              <>
                <h3>在地事件</h3>
                {atHome.map(slice)}
              </>
            )}
            {!local.length && !refs.length && (
              <p className="empty">
                這個範圍尚無事件。
                <button className="text-btn" onClick={() => openPlace(place, true)}>
                  清除篩選
                </button>
              </p>
            )}
          </>
        )}
      </>
    )
  }
  const toolbar = (
    <div className="atlas-controls">
      {lens}
      <button aria-label="跨書對讀" className="map-option map-pair" onClick={() => nav.cross('')}>
        <BookOpen size={17} />
        <span>跨書對讀</span>
      </button>
      <button
        className={'map-option ' + (v.memory ? 'active' : '')}
        aria-label={v.memory ? '關係地圖' : '記憶地圖'}
        onClick={() => needed(() => setV({ ...v, metric: '', memory: !v.memory }))}
        title={v.memory ? '切換關係地圖' : '切換記憶地圖'}
      >
        <MapPinned size={17} />
        <span>{v.memory ? '關係地圖' : '記憶地圖'}</span>
      </button>
      {scopeParams(v).size > 0 && (
        <button className="map-option map-reset" aria-label="清除篩選" onClick={() => go({}, true)}>
          <X size={15} />
        </button>
      )}
    </div>
  )
  const atlas = (
    <div
      className={
        'atlas-board ' +
        (place || story ? 'split' : '') +
        (v.drawer > 0 ? ' tall' : v.drawer < 0 ? ' folded' : '')
      }
    >
      <section className={'mapstage' + (metric ? ' metric-active' : '')}>
        <AtlasMap
          places={locations}
          visible={visible}
          center={place}
          links={links}
          selected={v.id}
          supplyRoles={supply?.colors}
          memory={memory}
          indicator={v.memory ? undefined : metric?.values}
          onPlace={(p) => openPlace(p)}
          onStory={(id) => openStory(id)}
        />
        {toolbar}
        {metric && (
          <button className="metric-key" onClick={() => nav.source(metric.id, metric.figure)}>
            <b>{countries(metric.title)}</b>
            <span>
              {Math.min(...Object.values(metric.values))}
              <i />
              {Math.max(...Object.values(metric.values))} {metric.unit}
            </span>
            <small>斜紋為未列資料 · 回到圖表 ↗</small>
          </button>
        )}
        <div
          className={'map-legend' + (supply ? ' supply-legend' : '')}
          hidden={!!metric}
          style={metric ? { display: 'none' } : undefined}
        >
          {v.memory ? (
            grades.map((g, i) => (
              <span className={'g' + i} key={g}>
                {['！', '△', '✓'][i]} {g}
              </span>
            ))
          ) : supply ? (
            <>
              {stages.map((stage) => (
                <span key={stage.key}>
                  <i style={{ background: stage.color }} />{stage.short}
                </span>
              ))}
              {links.length > 0 && <span className="swatch k供應">供應</span>}
            </>
          ) : story || place ? (
            ['互動', '影響', '地點', '比較', ...(links.some((l) => l.type === '供應') ? ['供應'] : [])].map((t) => (
              <span className={'swatch k' + t} key={t}>
                {countries(t)}
              </span>
            ))
          ) : (
            <>
              <span>
                <i />
                書中地點
              </span>
            </>
          )}
        </div>
        <button className="map-credit" aria-label="地點清單" title="地點清單" onClick={() => popup('places')}>
          <List size={16} /> 地點清單
        </button>
      </section>
      {place || story ? (
        <aside
          className="reader"
          ref={pane}
          onTouchStart={(e) => {
            touch.current = e.touches[0].clientY
          }}
          onTouchEnd={(e) => {
            if (e.currentTarget.scrollTop <= 3 && Math.abs(e.changedTouches[0].clientY - touch.current) > 65)
              expand(
                Math.max(-1, Math.min(1, v.drawer + (e.changedTouches[0].clientY < touch.current ? 1 : -1))),
              )
          }}
        >
          <div className="reader-bar row between">
            <button className="text-btn" onClick={back}>
              <ArrowLeft />
              返回
            </button>
            <button
              className="icon mobile-only"
              aria-label={v.drawer > 0 ? '收合閱讀面板' : v.drawer === 0 ? '展開閱讀面板' : '半高閱讀面板'}
              onClick={() => expand(v.drawer > 0 ? -1 : v.drawer + 1)}
            >
              {v.drawer > 0 ? <ArrowDown /> : <ArrowUp />}
            </button>
            <div className="row">
              {star(story ? 'story:' + story.id : 'place:' + place)}
              <button
                className="icon"
                title="複製公開網址"
                aria-label="複製公開網址"
                onClick={() =>
                  navigator.clipboard
                    .writeText(location.origin + publicPath)
                    .then(() => toast('已複製公開網址'))
                    .catch(() => toast('請從網址列複製連結'))
                }
              >
                <Share2 />
              </button>
              <button
                className="icon"
                aria-label="返回全圖"
                onClick={() => go({ id: '', place: '', focus: '' })}
              >
                <X />
              </button>
            </div>
          </div>
          <div className="reader-in">
            {story ? (
              <>
                {linkControl}
                {detail(story)}
              </>
            ) : (
              region()
            )}
          </div>
        </aside>
      ) : (
        <>
          {home ? (
            <footer className="home-intro">
              <div className="home-copy">
                <h1>從世界地圖探索六大洲</h1>
                <p>
                  {volumes.length + 1} 本書 · {layers.length} 個主題 · {visible.length} 個地點
                  <span className="desktop-how">
                    <br />
                    點選地點，看看各地的事件如何彼此影響。
                  </span>
                </p>
              </div>
              <section className="home-cross" aria-label="跨書對讀精選">
                <div className="cross-head">
                  <button onClick={() => nav.cross('')} aria-label="查看全部跨書對讀">
                    <b>跨書對讀</b>
                  </button>
                  <button
                    className="swap-picks"
                    onClick={() => setFeatureStart((i) => (i + 2) % worldFeatures.length)}
                  >
                    <RefreshCw size={14} aria-hidden="true" /> 換一組
                  </button>
                  <button onClick={() => nav.cross('')}>
                    全部 {pairs.length} 題 <ChevronRight size={15} />
                  </button>
                </div>
                <div aria-live="polite" aria-atomic="true">
                  {worldFeatures.slice(featureStart, featureStart + 2).map(({ key, headline }) => (
                    <button className="cross-tease" key={key} onClick={() => nav.cross(key)}>
                      <span>{countries(headline)}</span>
                      <ArrowUpRight size={15} />
                    </button>
                  ))}
                </div>
              </section>
              <button className="btn primary home-start" onClick={() => popup('places')}>
                <Globe2 size={19} aria-hidden="true" />
                按洲探索
              </button>
            </footer>
          ) : (
            <div className="atlas-foot" style={metric ? { display: 'none' } : undefined}>
              <h1>
                {v.memory
                  ? '我的記憶地圖'
                  : !active.length
                    ? '查無符合的資料'
                    : v.product
                      ? v.product + ' · ' + visible.length + ' 個地點'
                      : '從一個地方，讀懂它與世界的關係。'}
              </h1>
              <p>
                {v.memory
                  ? '有自評才會著色，閱讀進度另計。'
                  : supply
                    ? '多色表示兼具多種角色。' + (links.length ? '箭頭只標書中記載的供應方向。' : '書中未列雙邊流向。')
                    : visible.length + ' 個地點 · ' + active.length + ' 篇　選地點或沿連線探索'}
              </p>
              {!active.length ? (
                <button className="btn primary start" onClick={() => go({}, true)}>
                  清除篩選
                </button>
              ) : v.product && !v.memory ? (
                <button className="btn primary start" onClick={() => nav.products(v.product)}>
                  <Compass size={20} /> 查看供應鏈
                </button>
              ) : (
                <button className="btn primary start" onClick={() => go({}, true)}>
                  返回世界全圖
                </button>
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
  function graphView() {
    const s = findStory(v.focus) || stories[0]
    const terms = unique(s.terms.map(canonicalTerm))
    const items = [
      ...terms.filter(hasDetails).map((name) => ({ name, type: '詞條', action: () => word(name) })),
      ...keys(s.places).map((name) => ({ name, type: '地點', action: () => openPlace(name, true) })),
      ...notesFor(s.id).map((n) => ({ name: n.title || '我的筆記', type: '筆記', action: () => write(n.id) })),
    ]
    const related = stories.filter(
      (o) =>
        o.id !== s.id &&
        (o.terms.some((t) => terms.includes(canonicalTerm(t))) ||
          keys(s.places).some((t) => o.places[t]) ||
          (s.n > 0 && s.n === o.n)),
    )
    const chosen = items.slice(pageNo * 8, pageNo * 8 + 8)
    return (
      <>
        <div className="row between">
          <button className="text-btn" onClick={back}>
            <ArrowLeft />
            返回
          </button>
          <button className="btn" onClick={() => openStory(s.id)}>
            閱讀事件
          </button>
        </div>
        <h1>知識關聯圖</h1>
        <select
          value={s.id}
          className="field"
          onChange={(e) => {
            setPageNo(0)
            setV({ ...v, focus: e.target.value })
          }}
        >
          {stories.map((o) => (
            <option key={o.id} value={o.id}>
              {o.title}
            </option>
          ))}
        </select>
        <div className="network">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none">
            {chosen.map((_, i) => (
              <line
                key={i}
                x1="50"
                y1="50"
                x2={50 + 38 * Math.sin((i * Math.PI * 2) / chosen.length)}
                y2={50 - 40 * Math.cos((i * Math.PI * 2) / chosen.length)}
                stroke="#91aaa0"
                strokeWidth=".3"
              />
            ))}
          </svg>
          <button className="node hub" onClick={() => openStory(s.id)}>
            {countries(s.title)}
          </button>
          {chosen.map((item, i) => (
            <button
              key={i}
              className={'node ' + (item.type === '地點' ? 'geo' : '')}
              style={{
                left: 50 + 38 * Math.sin((i * Math.PI * 2) / chosen.length) + '%',
                top: 50 - 40 * Math.cos((i * Math.PI * 2) / chosen.length) + '%',
              }}
              aria-label={item.type === '詞條' ? bilingual(item.name) : undefined}
              onClick={item.action}
            >
              <small>{item.type}</small>
              {countries(item.name)}
            </button>
          ))}
        </div>
        {chosen.some((item) => item.type === '詞條') && (
          <div className="row graph-terms" role="group" aria-label="圖中詞條">
            {chosen.filter((item) => item.type === '詞條').map((item) => (
              <button key={item.name} className="chip" onClick={item.action}>
                <GlossaryLabel term={item.name} />
              </button>
            ))}
          </div>
        )}
        {items.length > 8 && (
          <button className="btn" onClick={() => setPageNo((pageNo + 1) % Math.ceil(items.length / 8))}>
            其他關聯 {pageNo + 1}/{Math.ceil(items.length / 8)}
          </button>
        )}
        <p className="muted">連線表示事件提到的地點、詞條及個人回鏈。{countries(source(s))}</p>
        <h3>轉向其他相關事件</h3>
        <div className="story-grid">
          {related.map((o) => (
            <button className="story-item" key={o.id} onClick={() => graph(o.id)}>
              <span>
                <small>
                  {countries(
                    unique([
                      ...o.terms.map(canonicalTerm).filter((t) => terms.includes(t)).map(bilingual),
                      ...keys(s.places).filter((t) => o.places[t]),
                    ]).join('、') || '同一章節',
                  )}
                </small>
                <b>{countries(o.title)}</b>
              </span>
              <Network />
            </button>
          ))}
        </div>
      </>
    )
  }

  const range = (
    <div className="row between">
      {filter}
      {v.place && (
        <button className="chip" onClick={() => setV({ ...v, place: '' })}>
          {countries(v.place)}
          <X size={14} />
        </button>
      )}
      <button className="text-btn" onClick={() => setV({ ...v, place: '', ...noFilter })}>
        <RotateCcw size={15} />
        重設
      </button>
    </div>
  )
  function catalogue() {
    return (
      <>
        <div className="heading row between">
          <h1 className="grow">議題索引</h1>
          <button className="btn primary" onClick={() => readPage()}>
            <BookOpen />
            書頁與圖表
          </button>
          <button className="btn" onClick={() => graph(active[0]?.id || 'fisheries')}>
            <Network />
            知識關聯圖
          </button>
        </div>
        <AtlasDoors nav={nav} />
        {range}
        <div className="shelf-folds">
          {volumes.map((b) => {
            const group = active.filter((s) => bookOf(s.id) === b.code)
            return group.length ? (
              <details key={b.code} className={'shelf-' + b.code} open={v.books.length === 1}>
                <summary>
                  {b.title}
                  <small>{group.length} 篇</small>
                </summary>
                {b.packs.map((p) => {
                  const set = group.filter((s) => entries.get(s.id)?.chapter === p.chapter)
                  return set.length ? (
                    <section key={p.key}>
                      <h3>{countries(p.chapter)}</h3>
                      {set.map((s) => (
                        <div key={s.id} className="shelf-topic">
                          <button onClick={() => nav.source(s.id)}>
                            {countries(s.title)}
                            <small>{countries(entries.get(s.id)?.ref)}</small>
                          </button>
                          {keys(s.places).length > 0 && (
                            <button className="text-btn" onClick={() => openStory(s.id)}>
                              <MapPinned size={15} />
                              地圖
                            </button>
                          )}
                        </div>
                      ))}
                    </section>
                  ) : null
                })}
              </details>
            ) : null
          })}
        </div>
        {!active.length && <p className="empty">沒有符合的內容。試著放寬年份或重設篩選。</p>}
        {!!active.some((s) => s.n) && (
          <p className="muted">
            《圖解簡明世界局勢》2020 年版　／　{unique(active.filter((s) => s.n).map((s) => s.n)).length} 題 ·{' '}
            {active.filter((s) => s.n).length} 則事件
          </p>
        )}
        <div className="index-grid">
          {topics.map((topic, i) => {
            const group = active.filter((s) => s.n === i + 1)
            return group.length ? (
              <section className="index-entry" key={i}>
                <div className="row between">
                  <span className="eyebrow">
                    {chapter(i + 1)}　/　{num(i + 1)}
                  </span>
                  {star('chapter:' + (i + 1))}
                </div>
                <h2>{countries(topic)}</h2>
                <p>{countries(guide[i].intro)}</p>
                <button className="text-btn" onClick={() => readPage(0, { topic: i + 1 })}>
                  <BookOpen />
                  本題書頁與圖表
                  <ArrowUpRight />
                </button>
                <details className="guide-detail">
                  <summary>導讀重點</summary>
                  <ul>
                    {guide[i].highlights.map((line, j) => (
                      <li key={j}>{countries(line)}</li>
                    ))}
                  </ul>
                  <small>書頁 {guide[i].pages.join('、')}</small>
                </details>
                {group.map((s) => (
                  <button key={s.id} className="story-item" onClick={() => openStory(s.id)}>
                    <span>
                      {countries(s.title)}
                      <small>
                        {period(s)} · {countries(keys(s.places).slice(0, 3).join('、'))}
                      </small>
                    </span>
                    <ArrowUpRight />
                  </button>
                ))}
              </section>
            ) : null
          })}
        </div>
      </>
    )
  }
  function timeline() {
    const recap = v.mode === 'annual'
    const months = annual.filter(
      (e) =>
        (!v.place || pageIndex.get(e.page)?.places.includes(v.place)) &&
        (!v.books.length || v.books.includes('w')) &&
        (!v.layers.length || v.layers.some((t) => t === e.kind || themesFor(annualKey(e)).includes(t))) &&
        !v.product &&
        (v.kind === '全部' || v.kind === e.kind) &&
        +e.month.slice(0, 4) >= (v.lo || start) &&
        +e.month.slice(0, 4) <= (v.hi || end),
    )
    const ts = timelineRows(active, v.lo, v.hi)
    const listing = {
      scope: viewHash(v) + v.kind,
      saved: v.timelineWindow,
      change: (timelineWindow: TimelineWindow) => setV((prev) => ({ ...prev, timelineWindow })),
    }
    return (
      <>
        <div className="row between heading">
          <h1>事件年表</h1>
          <button className="btn" onClick={() => tab(0)}>
            <MapIcon />
            在地圖檢視
          </button>
        </div>
        {range}
        <div className="row smallspace">
          <button
            className="btn compact"
            onClick={() => setV({ ...v, mode: '', timelineWindow: undefined, offset: 0 })}
            aria-pressed={!recap}
          >
            議題年表 · {ts.length}
          </button>
          <button
            className="btn compact"
            onClick={() => setV({ ...v, mode: 'annual', timelineWindow: undefined, offset: 0 })}
            aria-pressed={recap}
          >
            卷首大事 · {months.length}
          </button>
        </div>
        {recap ? (
          <>
            <p className="muted">2018 年 11 月至 2019 年 11 月 · 依卷首大事表按月整理</p>
            <TimelineList {...listing} rows={months}>
              {(e, i) => (
                <div className="chron chron-annual" key={i}>
                  <b>
                    {e.month.slice(0, 4)}
                    <small className="month-tag">{Number(e.month.slice(5))} 月</small>
                  </b>
                  <span>
                    <small>
                      {e.kind} ／ 卷首大事 · 書頁 {e.page}
                      {themesFor(annualKey(e)).map((t) => '　' + themeLabel(t))}
                    </small>
                    <GlossaryText text={e.summary} context="timeline" />
                  </span>
                  <button
                    type="button"
                    className="chron-page"
                    aria-label={e.month + ' ' + e.kind + ' · 閱讀書頁 ' + e.page}
                    onClick={() => readPage(e.page)}
                  >
                    <ChevronRight />
                  </button>
                </div>
              )}
            </TimelineList>
            {!months.length && <p className="empty">目前篩選範圍內沒有卷首大事。</p>}
          </>
        ) : (
          <>
            <p className="muted">
              按事件或觀察期間排列 · {ts.length} 筆 · {countries(scopeLabel(v))}
            </p>
            <TimelineList {...listing} rows={ts} targets={eraTargets(ts)}>
              {({ s, t, desc, p, paired }, i) => (
                <button
                  className={t.length > 5 ? 'chron chron-span' : 'chron'}
                  key={i}
                  onClick={() => openStory(s.id, t)}
                >
                  <b>{countries(t)}</b>
                  <span>
                    <small>
                      {countries(
                        s.n ? chapter(s.n) + ' ' + num(s.n) + ' ／ ' + s.title + ' · 書頁 ' + p : source(s),
                        'timeline',
                      )}{' '}
                      {paired ? ' · ' + byline(s.id) : ''}
                    </small>
                    {countries(desc, 'timeline')}
                  </span>
                  <ChevronRight />
                </button>
              )}
            </TimelineList>
            {active.some((s) => !s.time.length) && (
              <details className="guide-detail">
                <summary>年代未定</summary>
                {active.filter((s) => !s.time.length).map(slice)}
              </details>
            )}
            {!ts.length && <p className="empty">範圍內沒有單獨列出的時間點，可擴大查詢年份。</p>}
          </>
        )}
      </>
    )
  }
  function notebook() {
    return (
      <>
        <div className="row heading between">
          <h1>知識筆記</h1>
          <button className="btn primary" onClick={() => write('', '')}>
            <NotebookPen />
            我的筆記 {personal ? notes.length : ''}
          </button>
        </div>
        <div className="row">
          {['書中整理', '術語與人物', '知識關聯圖'].map((t, i) => (
            <button
              className="btn"
              key={t}
              aria-pressed={(v.mode === 'lex' ? 1 : 0) === i}
              onClick={() => (i === 2 ? graph('fisheries') : setV({ ...v, mode: i === 1 ? 'lex' : '' }))}
            >
              {countries(t)}
            </button>
          ))}
          <button className="btn" onClick={() => readPage(0, { needle: v.needle })}>
            <BookOpen />
            書頁與圖表
          </button>
        </div>
        <input
          className="field smallspace"
          value={v.needle}
          onChange={(e) => setV({ ...v, needle: e.target.value })}
          placeholder="找一段知識或一個詞條"
          aria-label="搜尋知識筆記"
        />
        {v.mode === 'lex' ? (
          <div className="index-grid">
            {findTerms(v.needle).map((k) => (
              <GlossaryEntry key={k} term={k} open={word}>
                <b className={isName(k) ? 'violet' : 'term'}><GlossaryLabel term={k} /></b>
                <GlossaryAliases term={k} />
                {defs[k] && <p>{countries(defs[k])}</p>}
              </GlossaryEntry>
            ))}
          </div>
        ) : (
          <div className="index-grid">
            {stories
              .filter((s) => searchStory(s, v.needle))
              .map((s) => (
                <section className="index-entry" key={s.id}>
                  <small>{countries(source(s))}</small>
                  <h2>{rich(s.title)}</h2>
                  <p>{rich(s.summary)}</p>
                  <div className="row between">
                    <button className="text-btn" onClick={() => openStory(s.id)}>
                      閱讀脈絡
                      <ArrowUpRight />
                    </button>
                    <button className="text-btn" onClick={() => write('new', s.id)}>
                      <Plus />
                      寫筆記
                    </button>
                  </div>
                </section>
              ))}
          </div>
        )}
      </>
    )
  }
  function library() {
    const list = keys(data).filter((k) => /^star:[^:]+:.+/.test(k) && data[k])
    const footprints = keys(data)
      .filter((k) => k.startsWith('trail:') && data[k])
      .map((k) => ({ ...(data[k] as View & { date: number }), k }))
      .sort((a, b) => b.date - a.date)
    const read = originalStories.filter((s) => data['read:' + s.id]).length
    const resume = findStory(String(data.last || ''))
    function openItem(key: string) {
      const [, type, name] = key.split(':')
      if (type === 'place') openPlace(name, true)
      else if (type === 'story') openStory(name)
      else if (type === 'term') word(name)
      else if (type === 'pair') go({ place: name.split('|')[0], focus: name.split('|')[1] }, true)
      else if (type === 'card') seeCards('', '', '', name)
      else if (type === 'chapter') {
        const s = stories.find((s) => s.n === Number(name))
        if (s) openStory(s.id)
      }
    }
    return (
      <>
        <div className="row between heading">
          <h1>我的書庫</h1>
          <button className="btn" onClick={show}>
            <UserRound />
            帳號與備份
          </button>
        </div>
        <AtlasDoors nav={nav} />
        <div className="library-book">
          <div className="book-jacket">
            <Globe2 />
            <b>
              圖解簡明
              <br />
              世界局勢
            </b>
            <span>2020</span>
          </div>
          <div>
            <div className="eyebrow">政治　／　經濟　／　社會</div>
            <h2>圖解簡明世界局勢</h2>
            <p>
              2020 年版 · 張道宜、劉燕婷等著 · 易博士
              <br />
              67 題 · {originalStories.length} 則事件
            </p>
            <small>全書 420 頁中，{reading.length} 頁含知識內容，依原書改寫。書頁與 PDF 頁序分列。</small>
            <details className="guide-detail">
              <summary>版本與校對說明</summary>
              <p>
                版權頁的預行編目為 2019 年 12 月，初版一刷欄另印 2020 年 12 月 5 日。本站以封面標示的 2020
                年版為準。預測與統計保留書中時點，資料有出入時另附校註。
              </p>
            </details>
            <div className="row smallspace">
              <button className="btn primary" onClick={() => go({ tab: 1, books: ['w'] }, true)}>
                打開目錄
              </button>
              <button className="btn" onClick={() => readPage()}>
                <BookOpen />
                書頁與圖表
              </button>
              {resume?.n ? (
                <button className="btn" onClick={() => openStory(resume.id)}>
                  接續閱讀
                </button>
              ) : null}
              <button className="btn" onClick={() => popup('compare')}>
                版本對讀
              </button>
            </div>
            {personal && (
              <p className="muted">
                閱讀進度　{read} / {originalStories.length}{' '}
                <progress max={originalStories.length} value={read} />
              </p>
            )}
          </div>
        </div>
        <Stacks nav={nav} data={data} personal={personal} />
        <h2>離線書庫</h2>
        <Offline />
        <div className="row between heading">
          <h2>我的收藏</h2>
          <button className="btn" onClick={memoryView}>
            <MapPinned />
            記憶地圖
          </button>
        </div>
        {personal ? (
          <>
            {!list.length && <p className="muted">在事件、地點、關係、卡片或詞條上按收藏，就會出現在這裡。</p>}
            {list.map((k) => {
              const [, type, id = ''] = k.split(':')
              const label =
                type === 'story'
                  ? findStory(id)?.title
                  : type === 'card'
                    ? cards.find((c) => c.id === id)?.q
                    : type === 'chapter'
                      ? topics[+id - 1]
                      : id.replace('|', '・')
              return (
                <div key={k} className="row favorite">
                  <button className="text-btn grow" onClick={() => openItem(k)}>
                    {type === 'term' ? <GlossaryLabel term={id} /> : countries(label || '已移除的項目')}
                  </button>
                  <input
                    aria-label="收藏標籤"
                    value={(data['label:' + k] as string) || ''}
                    onChange={(e) => patch({ ['label:' + k]: e.target.value })}
                    placeholder="新增標籤"
                  />
                  {star(k.slice(5))}
                </div>
              )
            })}
            <div className="row between heading">
              <h2>探索紀錄</h2>
              {footprints.length > 0 && (
                <button
                  className="text-btn"
                  onClick={() => {
                    if (confirm('清除所有探索紀錄？'))
                      patch(Object.fromEntries(footprints.map((t) => [t.k, null])))
                  }}
                >
                  清空紀錄
                </button>
              )}
            </div>
            {footprints.map(({ date, k, ...item }) => (
              <div className="row favorite" key={k}>
                <small>{today(date)}</small>
                <button
                  className="text-btn grow"
                  onClick={() =>
                    item.mode === 'book' ? nav.source(item.id, item.figure ?? -1) : go(item, true)
                  }
                >
                  {countries(findStory(item.id)?.title || item.place)}
                </button>
                <button aria-label="移除此足跡" className="icon" onClick={() => patch({ [k]: null })}>
                  <X />
                </button>
              </div>
            ))}
          </>
        ) : (
          <button className="btn" onClick={show}>
            開啟個人空間，管理收藏與足跡
          </button>
        )}
        <hr />
        <p className="muted">
          <a href="./privacy.html" target="_blank" rel="noreferrer">
            隱私權與資料管理
          </a>
          　·　底圖採用{' '}
          <a href="https://www.naturalearthdata.com/" target="_blank" rel="noreferrer">
            Natural Earth
          </a>{' '}
          與{' '}
          <a href="https://github.com/topojson/world-atlas" target="_blank" rel="noreferrer">
            World Atlas
          </a>
          。以現代位置示意，事件關係不代表國界主張。
        </p>
      </>
    )
  }
  return (
    <OpenGlossary.Provider value={word}>
      <div className="app">
        <header className="mast">
          <button className="brand" onClick={() => go({}, true)} title="回到世界全圖">
            <svg
              width="38"
              height="38"
              viewBox="0 0 40 40"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.55"
              aria-hidden="true"
            >
              <g transform="rotate(12 20 20)">
                <circle cx="20" cy="20" r="18" />
                <ellipse cx="20" cy="20" rx="8.5" ry="18" />
                <path d="M2 20H38 M5 10Q20 17 35 10 M5 30Q20 23 35 30" />
              </g>
              <circle cx="29" cy="12" r="4.7" fill="#bc4928" stroke="#fff8e9" />
            </svg>
            <span>JT Atlas</span>
            <strong>世界知識圖誌</strong>
          </button>
          <nav>
            {pages.map((p, i) => (
              <button key={p} onClick={() => tab(i)} aria-current={v.tab === i ? 'page' : undefined}>
                {countries(p)}
              </button>
            ))}
          </nav>
          <button className="find-btn" onClick={openSearch} aria-label="搜尋">
            <Search size={20} />
            <span>搜尋地點、事件或書名</span>
          </button>
          <button className={'icon acct ' + (personal ? 'on' : '')} onClick={show} aria-label="帳號與備份">
            <UserRound size={22} />
            {personal && <i />}
          </button>
        </header>
        {v.tab === 0 ? (
          atlas
        ) : (
          <main ref={pane} className="scroll-page" key={topicsKey}>
            <div className="container">
              {v.tab === 1 ? (
                v.mode === 'cross' ? (
                  <Duplex nav={nav} pair={pairs.find((p) => p.key === v.cross)} key={v.cross} />
                ) : v.mode === 'book' && entries.has(v.volumeId) ? (
                  <BookReader
                    id={v.volumeId}
                    figure={v.figure}
                    nav={nav}
                    rich={pageText}
                    progress={
                      personal ? (
                        <button
                          className="text-btn"
                          onClick={() => patch({ ['read:' + v.volumeId]: !data['read:' + v.volumeId] })}
                        >
                          {data['read:' + v.volumeId] ? '標記未讀' : '標記已讀'}
                        </button>
                      ) : null
                    }
                    star={star('story:' + v.volumeId)}
                    make={(a, q, c, ref) => makeCard(a, v.volumeId, q, c, ref)}
                  />
                ) : v.mode === 'figures' ? (
                  <CombinedCharts nav={nav} scope={v} controls={lens} />
                ) : v.mode === 'supply' ? (
                  <Supply
                    nav={nav}
                    product={v.commodity}
                    select={(commodity) => {
                      pane.current?.scrollTo(0, 0)
                      setV((prev) => ({ ...prev, commodity, shelfKind: '', offset: 0 }))
                    }}
                    onMap={() => go({ product: v.commodity }, true)}
                  />
                ) : v.mode === 'graph' ? (
                  graphView()
                ) : v.mode === 'pages' ? (
                  <Reading
                    nav={nav}
                    filter={v.pageFilter}
                    paper={v.paper}
                    update={updatePage}
                    openPlace={openPlace}
                    openStory={openStory}
                    back={back}
                    readPage={readPage}
                    rich={pageText}
                    choose={choose}
                    selection={selected}
                    makeCard={makeCard}
                  />
                ) : (
                  catalogue()
                )
              ) : v.tab === 2 ? (
                timeline()
              ) : v.tab === 3 ? (
                v.mode === 'mine' && personal ? (
                  <>
                    <button className="text-btn" onClick={() => tab(3)}>
                      <ArrowLeft />
                      知識筆記
                    </button>
                    <Notes
                      key={identity + v.note + v.story}
                      data={data}
                      patch={patch}
                      openStory={openStory}
                      term={word}
                      initialId={v.note}
                      initialStory={v.story}
                      toast={toast}
                      onCard={makeCard}
                    />
                  </>
                ) : (
                  notebook()
                )
              ) : v.tab === 4 ? (
                <Cards
                  rich={pageText}
                  openSource={nav.source}
                  key={identity + v.needle + v.story + v.place + v.card}
                  data={data}
                  patch={patch}
                  openStory={openStory}
                  initialPlace={v.place}
                  initialSearch={v.needle}
                  initialStory={v.story}
                  initialCard={v.card}
                  toast={toast}
                  onMemory={memoryView}
                  personal={personal}
                  requirePersonal={show}
                />
              ) : (
                library()
              )}
            </div>
          </main>
        )}
        <nav className="mobile-nav">
          {[MapIcon, Compass, NotebookPen, Layers, BookOpen].map((Icon, i) => (
            <button
              key={i}
              onClick={() => (i === 1 ? popup('explore') : tab(i > 1 ? i + 1 : i))}
              aria-current={(v.tab === 0 ? 0 : v.tab <= 2 ? 1 : v.tab - 1) === i ? 'page' : undefined}
            >
              <Icon size={20} />
              {['地圖', '探索', '筆記', '複習', '書庫'][i]}
            </button>
          ))}
        </nav>
        {pop && (
          <Modal
            initialFocus={pop === 'search' ? searchInput : undefined}
            label={
              pop === 'filters'
                ? '書籍、圖層與時間'
                : pop === 'term'
                  ? '知識詞條'
                  : pop === 'search'
                    ? '搜尋圖誌'
                    : pop === 'explore'
                      ? '探索'
                      : pop === 'compare'
                        ? '版本對讀'
                        : '地點清單'
            }
            close={() => popup('')}
          >
            {pop === 'filters' ? (
              <Filters
                scope={v}
                metricChoices={metricChoices}
                apply={(s) => {
                  popup('')
                  go({
                    ...noFilter,
                    ...s,
                    shelfQuery: v.shelfQuery,
                    shelfKind: v.shelfKind,
                    ...(s.metric ? { tab: 0, mode: '', memory: false } : {}),
                    id: story && byScope(story, s) && !s.metric ? story.id : '',
                    place: s.metric ? '' : v.place,
                    focus: '',
                    detail: false,
                  })
                }}
              />
            ) : pop === 'term' ? (
              <>
                <div className="gloss-title">
                  <h1 className={isName(keyword) ? 'violet' : 'term'}><GlossaryLabel term={keyword} /></h1>
                  {star('term:' + (names.find((name) => saved('term:' + name)) ?? keyword))}
                </div>
                <GlossaryAliases term={keyword} />
                {Object.hasOwn(defs, keyword) && <p className="gloss-definition">{countries(defs[keyword])}</p>}
                {otherDefinitions.length > 0 && (
                  <details className="guide-detail">
                    <summary>別名的原有釋義</summary>
                    {otherDefinitions.map((text) => (
                      <p key={text}>
                        <b>{names.filter((name) => defs[name] === text).map(bilingual).join('、')}</b>　{countries(text)}
                      </p>
                    ))}
                  </details>
                )}
                {glossarySources.filter((entry) => entry.terms.some((term) => names.includes(term))).map((entry) => (
                  <a key={entry.url} className="gloss-source" href={entry.url} target="_blank" rel="noreferrer">
                    {entry.source}
                  </a>
                ))}
                <GlossaryPicture term={keyword} />
                {stories
                  .filter(
                    (s) =>
                      s.terms.some((t) => names.includes(t)) ||
                      [s.title, s.summary, s.detail].some((t) => mentionsTerm(t, keyword)),
                  )
                  .map((s) => (
                    <div key={s.id}>
                      {slice(s)}
                      <small>{countries(source(s))}</small>
                    </div>
                  ))}
                {reading
                  .filter((p) => [p.title, p.body, p.fig].some((t) => mentionsTerm(t, keyword)))
                  .slice(0, 8)
                  .map((p) => (
                    <button key={p.page} className="story-item" onClick={() => readPage(p.page)}>
                      <span>
                        {countries(p.title)}
                        <small>書頁 {p.page}</small>
                      </span>
                      <ChevronRight />
                    </button>
                  ))}
                <h3>相關筆記</h3>
                {notes
                  .filter((n) => mentionsTerm(n.body, keyword))
                  .map((n) => (
                    <button className="text-btn" key={n.id} onClick={() => write(n.id)}>
                      {countries(n.title || '筆記')}
                    </button>
                  ))}
                <button className="btn" onClick={() => write()}>
                  新增筆記
                </button>
              </>
            ) : pop === 'search' ? (
              searchModal()
            ) : pop === 'explore' ? (
              <div>
                <AtlasDoors nav={nav} />
                <button className="story-item" onClick={() => readPage()}>
                  書頁與圖表
                  <ChevronRight />
                </button>
                {['議題索引', '事件年表', '知識關聯圖', '記憶地圖'].map((t, i) => (
                  <button
                    className="story-item"
                    key={t}
                    onClick={() => (i < 2 ? tab(i + 1) : i === 2 ? graph('fisheries') : memoryView())}
                  >
                    {countries(t)}
                    <ChevronRight />
                  </button>
                ))}
              </div>
            ) : pop === 'compare' ? (
              <Compare initial={story?.n ? story.id : ''} openStory={openStory} />
            ) : (
              <PlaceList places={visible} openPlace={openPlace} />
            )}
          </Modal>
        )}
        {panel}
        {msg && (
          <div className="atlas-toast" role="status">
            {msg}
          </div>
        )}
      </div>
    </OpenGlossary.Provider>
  )
}
import Compare from './Compare'
import Offline, { registerOffline } from './Offline'
import { watchSiteUpdates } from './siteUpdates'
createRoot(document.getElementById('root')!).render(<App />)
registerOffline()
if (import.meta.env.PROD) watchSiteUpdates(window)
function GlossaryEntry({
  term,
  open,
  children,
}: {
  term: string
  open: (t: string) => void
  children: ReactNode
}) {
  return hasDetails(term) ? (
    <button className="index-entry left" onClick={() => open(term)}>
      {children}
    </button>
  ) : (
    <div className="index-entry">{children}</div>
  )
}
