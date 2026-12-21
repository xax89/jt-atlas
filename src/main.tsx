import { useEffect, useState, useRef, useMemo, useCallback, Fragment } from 'react'
import type { ReactNode } from 'react'
import guide from './guide.json'
import { createRoot } from 'react-dom/client'
import {
  BookOpen,
  MapPinned,
  LibraryBig,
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
  BookMarked,
  Plus,
  Clock3,
  Compass,
  GraduationCap,
  Download,
  Check,
  Share2,
  Copy,
  History,
  RotateCcw,
  CalendarRange,
  ChartNoAxesCombined,
  Globe2,
  Highlighter,
  List,
} from 'lucide-react'
import {
  keys,
  stories,
  locations,
  defs,
  topics,
  period,
  normalize,
  grades,
  num,
  chapter,
  source,
  categories,
  years,
  unique,
  searchStory,
  status,
  notesOf,
  stamp,
  personalCards,
  findStory,
} from './model'
import type { Story, Card, Doc } from './model'
import './style.css'
import AtlasMap from './Map'
import Reading from './Reading'
import { reading, clearPages, findPages, pageIndex, annual, matchesSection } from './readingIndex'
import type { PageFilter } from './readingIndex'
import Notes from './Notes'
import Cards from './Cards'
import { useAccount } from './account'

const pages = ['關係地圖', '議題索引', '事件年表', '知識筆記', '複習中心', '我的書庫']
const noFilter = { kind: '全部', lo: 0, hi: 0 }
const init = {
  ...noFilter,
  tab: 0,
  place: '',
  id: '',
  detail: false,
  memory: false,
  needle: '',
  topic: 0,
  paper: 0,
  pageFilter: clearPages,
  card: '',
  story: '',
  note: '',
  mode: '',
  focus: '',
  when: '',
}
type View = typeof init
const allYears = stories.flatMap(years)
const start = Math.min(...allYears),
  end = Math.max(...allYears)
function initial() {
  const url = new URLSearchParams(location.hash.slice(1))
  if (url.has('charts')) {
    const pageFilter = { ...clearPages, group: '圖表集' }
    const target = Number(url.get('charts'))
    const paper = pageIndex.get(target)?.plot ? target : findPages(pageFilter)[0]?.page || 0
    return { ...init, tab: 1, mode: 'pages', pageFilter, paper }
  }
  const paper = Number(url.get('page'))
  if (pageIndex.has(paper) || url.has('pages'))
    return { ...init, tab: 1, mode: 'pages', paper: paper || reading[0].page }
  const story = findStory(url.get('event') || '')
  const place = url.get('place') || ''
  return {
    ...init,
    id: story?.id || '',
    place: locations[place] && Object.hasOwn(locations, place) ? place : '',
  }
}
const purple = new Set(
  '馬哈地 朴槿惠 尤努斯 鄉村銀行 UnLtd 安川電機 加加林 阿姆斯壯 APEC 彭斯 柯林頓 全球反恐論壇 聯合國 塔利班 胡塞武裝 哈迪 南方過渡委員會 蔡英文 馬英九 習近平 歐洲議會 達賴喇嘛 流亡政府 洛桑森格 文在寅 金正恩 川普 穆巴拉克 青年黨 歐亞經濟聯盟 馬杜洛 威廉森 二十國集團 亞洲基礎設施投資銀行 亞投行 石油輸出國組織 Uber 世界貿易組織 國際貨幣基金 歐洲央行 日本央行 安倍晉三 KakaoBank 雷曼兄弟 豐田汽車 哈紹吉 華盛頓郵報 梅克爾 全球基金 史諾登 羅賽芙 KKBOX Spotify 無國界醫生 大誌 麻省理工學院 李世乭 SpaceX 太空總署 歐盟 北約'.split(
    ' ',
  ),
)
function Modal({ children, close, label }: { children: ReactNode; close: () => void; label: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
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
const properNames = new Set(
  '諾德豪斯 羅默 羅斯福 蘇貞昌 賴清德 李明博 蘇丹總統巴席爾 阿薩德 穆罕默德 雷默 薩達姆 尼克森 伯格斯坦 普丁 澤倫斯基 歐巴馬 英國下議院 金正日 金日成 卡達菲 阿塞德 葉爾欽 戈巴契夫 雷根 尼克森 毛澤東 鄧小平 蔣介石 陳水扁 李登輝 納坦雅胡 默克爾 歐盟執委會 日本銀行 聯準會 世界銀行 東協 美聯準會 中國人民銀行 世界資源研究所 SIPRI WTO OECD OPEC 微軟 蘋果 亞馬遜公司 高通 華為 臉書 馬斯克 桑柏格 柯文哲 孟晚舟 德仁 梅伊 高盛 ABB 華碩 日本發那科 通用汽車'.split(
    ' ',
  ),
)
const allTerms = new Set([...keys(defs), ...properNames])
const today = (time: number) => new Date(time).toLocaleDateString('zh-TW')
const filterStory = (s: Story, v: View) =>
  (v.kind === '全部' || chapter(s.n) === v.kind) &&
  (!(v.lo || v.hi) ||
    (years(s).length > 0 && Math.max(...years(s)) >= (v.lo || start) && Math.min(...years(s)) <= (v.hi || end)))
function App() {
  const [v, setV] = useState<View>(initial)
  const [pop, popup] = useState(''),
    [query, setQuery] = useState(''),
    [keyword, setKeyword] = useState('')
  const [msg, say] = useState(''),
    timer = useRef<number>(0)
  const toast = useCallback((s: string) => {
    say(s)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => say(''), 3000)
  }, [])
  const { data, patch, personal, identity, show, panel } = useAccount(toast)
  const [selected, select] = useState(''),
    [tall, expand] = useState(false)
  const [pageNo, setPageNo] = useState(0)
  const pane = useRef<HTMLElement>(null),
    touch = useRef(0)

  const topicsKey = v.tab + '-' + v.id + '-' + v.place + '-' + v.mode
  const story = findStory(v.id),
    place = v.place
  const active = useMemo(() => stories.filter((s) => filterStory(s, v)), [v.kind, v.lo, v.hi])
  const picks = useMemo(() => {
    const featured = ['ma-xi', 'yen', 'long-term-care']
      .map((id) => active.find((s) => s.id === id))
      .filter((s): s is Story => !!s)
    return unique([...featured, ...active]).slice(0, 3)
  }, [active])
  const local = place ? active.filter((s) => s.places[place]) : active
  const mapStories = story ? [story] : place ? local : active
  const bookPlaces = useMemo(
    () =>
      v.lo || v.hi || v.memory
        ? []
        : unique(reading.filter((r) => matchesSection(r, v.kind)).flatMap((r) => r.places)),
    [v.lo, v.hi, v.kind, v.memory],
  )
  const visible = unique(
    mapStories.flatMap((s) => keys(s.places)).concat(place ? [place] : story ? [] : bookPlaces),
  )
  const links = (story ? [story] : place ? local : []).flatMap((s) =>
    s.links.map(([from, to, type]) => ({ from, to, type, id: s.id })),
  )
  const cards = useMemo(() => personalCards(data).filter((c) => !data['hide:' + c.id]), [data])
  const scope = cards.filter((c) => !c.story || active.some((s) => s.id === c.story))
  const memory = v.memory
    ? Object.fromEntries(visible.map((p) => [p, status(scope, data, p).grade]))
    : undefined
  const current = status(scope, data, place)
  const notes = notesOf(data)
  const notesFor = (id: string) => notes.filter((n) => n.story === id || n.body.includes('[[事件/' + id + ']]'))
  const [route, setRoute] = useState<View[]>([])
  function go(changes: Partial<View>, reset = false, push = true) {
    const next = { ...(reset ? init : v), ...changes }
    if (push) setRoute((prev) => [...prev.slice(-48), v])
    setV(next)
    popup('')
    select('')
    expand(false)
    setPageNo(0)
    if (personal && next.tab === 0 && (next.id || next.place) && push) {
      const key = next.id || next.place
      patch({
        ['trail:' + key]: { ...next, date: Date.now() },
        ...(next.id ? { last: next.id, ['read:' + next.id]: true } : {}),
      })
    }
  }
  const back = () => {
    if (!route.length) return go({}, true, false)
    setRoute((a) => a.slice(0, -1))
    go(route.at(-1)!, true, false)
  }
  const tab = (i: number) =>
    go({ tab: i, ...(i === 0 || i === 1 || i === 2 ? { kind: v.kind, lo: v.lo, hi: v.hi } : {}) }, true)
  const openStory = (id: string, when = '') => {
    const s = findStory(id)
    if (!s) return toast('找不到這個事件。')
    go({
      tab: 0,
      id,
      place: s.places[place] ? place : '',
      pageFilter: clearPages,
      paper: 0,
      detail: !!when,
      when,
      memory: false,
      mode: '',
      ...(filterStory(s, v) ? {} : noFilter),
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
    setKeyword(name)
    popup('term')
  }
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
    const pageFilter = { ...v.pageFilter, ...changes }
    const list = findPages(pageFilter)
    select('')
    setV({ ...v, pageFilter, paper: list.find((r) => r.page === paper)?.page || list[0]?.page || 0 })
  }
  const graph = (id: string) => go({ tab: 1, mode: 'graph', focus: id }, true)
  const memoryView = () => needed(() => go({ tab: 0, memory: true }, true))
  const makeCard = (text: string, storyId: string, prompt = '', citation = '') =>
    needed(() => {
      const old = cards.find((c) => c.story === storyId && c.a === text)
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
        a: text,
        place: '',
        tag: '選文',
      }
      patch({ ['card:' + id]: item })
      select('')
      toast('已加入卡庫，可以直接修改題目。')
      seeCards('', '', '', id)
    })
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
      setRoute([])
      if (v.memory || v.mode === 'mine') setV({ ...init })
    }
  }, [identity, personal])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setQuery('')
        popup('search')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const publicPath =
    location.pathname +
    (v.mode === 'pages'
      ? v.paper
        ? (v.pageFilter.group === '圖表集' ? '#charts=' : '#page=') + v.paper
        : '#pages'
      : story
        ? '#' + new URLSearchParams({ event: story.id })
        : v.tab === 0 && place
          ? '#' + new URLSearchParams({ place })
          : '')
  useEffect(() => {
    if (!location.hash.includes('access_token') && !location.search.includes('code='))
      history.replaceState(null, '', publicPath)
    document.title =
      ((v.mode === 'pages' && pageIndex.get(v.paper)?.title) ||
        story?.title ||
        (v.tab ? pages[v.tab] : place) ||
        'JT Atlas') + '｜世界知識圖誌'
    pane.current?.scrollTo(0, 0)
  }, [topicsKey, publicPath])
  useEffect(() => {
    const navigate = () => {
      if (/^#(?:page=\d+|pages|charts(?:=\d+)?|event=.+|place=.+)$/.test(location.hash)) {
        setRoute((prev) => [...prev.slice(-48), v])
        setV(initial())
        select('')
        popup('')
      }
    }
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [v])
  const choose = (e: React.SyntheticEvent) => {
    const sel = window.getSelection()
    select(
      sel && !sel.isCollapsed && e.currentTarget.contains(sel.anchorNode)
        ? sel.toString().trim().slice(0, 2500)
        : '',
    )
  }
  function rich(text: string, s?: Story) {
    const parts = (s ? unique(s.terms) : [...allTerms].filter((t) => text.includes(t))).sort(
      (a, b) => b.length - a.length,
    )
    if (!parts.length) return text
    const escaped = parts.map((t) => t.replace(/[.*+?^$()|[\]\\{}]/g, '\\$&'))
    return text.split(new RegExp('(' + escaped.join('|') + ')', 'g')).map((t, i) =>
      properNames.has(t) && !defs[t] ? (
        <strong className="violet" key={i}>
          {t}
        </strong>
      ) : parts.includes(t) ? (
        <button key={i} className={purple.has(t) ? 'term violet' : 'term'} onClick={() => word(t)}>
          {t}
        </button>
      ) : (
        t
      ),
    )
  }
  function pageText(text: string) {
    const sentences = text.split(/(?<=。)/)
    return sentences.map((part, i) =>
      i === sentences.length - 1 && sentences.length > 1 && part.length <= 48 ? (
        <mark key={i}>{rich(part)}</mark>
      ) : (
        <Fragment key={i}>{rich(part)}</Fragment>
      ),
    )
  }
  const slice = (s: Story) => (
    <button className="story-item" key={s.id} onClick={() => openStory(s.id)}>
      <span>
        <small>
          {chapter(s.n)}　{period(s)}
        </small>
        <b>{s.title}</b>
        <span className="muted">{keys(s.places).join(' · ')}</span>
      </span>
      <ChevronRight size={18} />
    </button>
  )
  const filter = (
    <div className="atlas-tabs">
      {categories.map((c) => (
        <button
          key={c}
          aria-pressed={c === v.kind}
          onClick={() => setV({ ...v, kind: c, id: '', detail: false })}
        >
          {c}
        </button>
      ))}
    </div>
  )
  function searchModal() {
    const q = normalize(query)
    const foundPages = q ? findPages({ needle: query }) : []
    const places = keys(locations).filter((p) => normalize(p + ' ' + locations[p][3]).includes(q))
    const results = stories.filter(
      (s) =>
        searchStory(s, q) || normalize(guide[s.n - 1].intro + guide[s.n - 1].highlights.join(' ')).includes(q),
    )
    const terms = keys(defs).filter((t) => normalize(t + defs[t]).includes(q)),
      privateList = notes.filter((n) => normalize(n.body + n.title + n.tag).includes(q)),
      personalMatches = cards.filter((c) => data['card:' + c.id] && normalize(c.q + c.a).includes(q))
    return (
      <>
        <label className="search-field">
          <Search />
          <input
            autoFocus
            placeholder="搜尋地點、事件、書頁、圖表或筆記"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        {!q ? (
          <>
            <h3>選一個地方開始</h3>
            <div className="row">
              {['台灣', '日本', '美國', '中國', '新加坡', '烏克蘭', '巴西', '南韓', '南非']
                .filter((p) => locations[p])
                .map((p) => (
                  <button className="btn" key={p} onClick={() => openPlace(p, true)}>
                    {p}
                  </button>
                ))}
            </div>
            <h3>從書中探索</h3>
            <button className="story-item" onClick={() => readPage()}>
              <span>
                書頁與圖表 <small>可輸入書頁或 PDF 頁序，例如 PDF 37</small>
              </span>
              <ChevronRight />
            </button>
            {['fisheries', 'ma-xi', 'yen']
              .map(findStory)
              .filter(Boolean)
              .map((s) => slice(s!))}
          </>
        ) : (
          <>
            {places.length > 0 && (
              <>
                <h3>地點</h3>
                <div className="row">
                  {places.map((p) => (
                    <button key={p} className="btn" onClick={() => openPlace(p, true)}>
                      {p}
                    </button>
                  ))}
                </div>
              </>
            )}
            {normalize('圖解簡明世界局勢 易博士 2020 年版').includes(q) && (
              <button className="story-item" onClick={() => tab(5)}>
                《圖解簡明世界局勢》2020 年版
                <ChevronRight />
              </button>
            )}
            {personal && privateList.length + personalMatches.length > 0 && (
              <>
                <h3>我的筆記與卡片</h3>
                {privateList.map((n) => (
                  <button key={n.id} className="story-item" onClick={() => write(n.id)}>
                    {n.title || '未命名筆記'}
                  </button>
                ))}
                {personalMatches.map((c) => (
                  <button className="story-item" key={c.id} onClick={() => seeCards('', '', '', c.id)}>
                    {c.q}
                  </button>
                ))}
              </>
            )}
            {!!foundPages.length && (
              <>
                <div className="row between">
                  <h3>書頁與圖表 · {foundPages.length}</h3>
                  {foundPages.length > 4 && (
                    <button className="text-btn" onClick={() => readPage(0, { needle: query })}>
                      查看全部
                      <ArrowUpRight />
                    </button>
                  )}
                </div>
                {foundPages.slice(0, 4).map((r) => (
                  <button key={r.page} className="story-item" onClick={() => readPage(r.page)}>
                    <span>
                      {r.title}
                      <small>
                        書頁 {r.page} · PDF {r.page + 4}
                        {r.plot ? ' · ' + r.plot.kind : r.table ? ' · 比較表' : ''}
                        {r.check ? ' · 校註' : ''}
                      </small>
                    </span>
                    <ChevronRight />
                  </button>
                ))}
              </>
            )}
            <h3>書中事件 · {results.length}</h3>
            {results.map(slice)}
            {terms.length > 0 && (
              <>
                <h3>詞條</h3>
                <div className="row">
                  {terms.map((t) => (
                    <button className="btn" key={t} onClick={() => word(t)}>
                      {t}
                    </button>
                  ))}
                </div>
              </>
            )}
            {!terms.length &&
              !places.length &&
              !results.length &&
              !foundPages.length &&
              !privateList.length &&
              !personalMatches.length && <p className="empty">沒有符合的資料，試試地名或議題關鍵字。</p>}
          </>
        )}
      </>
    )
  }

  function detail(s: Story) {
    const figures = findPages({ topic: s.n, group: '圖表集' })
    const entry = guide[s.n - 1]
    const extra = stories
      .filter(
        (o) =>
          o.id !== s.id &&
          (o.n === s.n ||
            o.terms.some((t) => s.terms.includes(t)) ||
            keys(o.places).filter((k) => s.places[k]).length > 1),
      )
      .slice(0, 5)
    const paragraphs = s.summary.split(/(?<=。)/).filter(Boolean)
    return (
      <>
        <div className="s-meta">
          {chapter(s.n)}篇　{num(s.n)}　／　{period(s)}
        </div>
        <h1>{s.title}</h1>
        <div className="role-list">
          {Object.entries(s.places).map(([p, r]) => (
            <button key={p} onClick={() => openPlace(p)}>
              <strong>{p}</strong>
              <span>{r}</span>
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
              i === paragraphs.length - 1 ? (
                <mark key={i}>{rich(p, s)}</mark>
              ) : (
                <Fragment key={i}>{rich(p, s)}</Fragment>
              ),
            )}
          </p>
          {v.detail && (
            <>
              <h3>背景與影響</h3>
              <p>{rich(s.detail, s)}</p>
              <h3>議題導讀 · {topics[s.n - 1]}</h3>
              <p>{rich(entry.intro, s)}</p>
              <ul>
                {entry.highlights.map((line, i) => (
                  <li key={i}>{rich(line, s)}</li>
                ))}
              </ul>
              <small>導讀參照書頁 {entry.pages.join('、')}</small>
              <h3>事件時間線</h3>
              <div className="time-list">
                {s.time.map(([t, txt, page], i) => (
                  <div className={v.when === t ? 'hot' : ''} key={i}>
                    <b>{t}</b>
                    <span>
                      {rich(txt, s)}{' '}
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
        <small className="source">{source(s)}</small>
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
        <h3>延伸補充 · 詞解</h3>
        <div className="row">
          {s.terms.map((t) => (
            <button className={'chip ' + (purple.has(t) ? 'violet' : '')} key={t} onClick={() => word(t)}>
              {t}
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
                  <span className={'swatch k' + t}>{t}</span>
                  <b>
                    {a} {t === '影響' ? '→' : '與'} {b}
                  </b>
                  <small>
                    {s.places[a]} · {s.places[b]}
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
                {n.title || n.body.slice(0, 26) || '草稿'}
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
    const refs = v.lo || v.hi ? [] : findPages(placeFilter)
    const samePage = !local.length ? unique(refs.flatMap((r) => r.places)).filter((p) => p !== place) : []
    const atHome = local.filter((s) => keys(s.places).length === 1)
    const list = Object.fromEntries(others.map((p) => [p, local.filter((s) => s.places[p])]))
    return (
      <>
        <div className="s-meta">
          {v.memory ? '記憶地圖' : '關係地圖'}　／　{local.length} 件事
        </div>
        <h1>{place}</h1>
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
                    {p} <small>{list[p].length}</small>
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
                {place}的書頁與圖表 · {refs.length} 頁
              </span>
              <ChevronRight size={18} />
            </button>
            {!local.length && (
              <>
                {refs.slice(0, 5).map((r) => (
                  <button className="story-item" key={r.page} onClick={() => readPage(r.page, placeFilter)}>
                    <span>
                      <small>書頁 {r.page}</small>
                      {r.title}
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
                          {p}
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
                {place}與{v.focus}
              </h3>
              <button className="text-btn" onClick={() => openPlace(v.focus)}>
                前往{v.focus}
                <ArrowUpRight />
              </button>
              {star('pair:' + place + '|' + v.focus)}
            </div>
            {list[v.focus].map((s) => (
              <div key={s.id}>
                <small>
                  {s.places[place]} · {s.places[v.focus]}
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
      {filter}
      <button
        className={'map-option ' + (v.memory ? 'active' : '')}
        onClick={() => needed(() => setV({ ...v, memory: !v.memory }))}
        title={v.memory ? '切換關係地圖' : '切換記憶地圖'}
      >
        <MapPinned size={17} />
        <span>{v.memory ? '關係地圖' : '記憶地圖'}</span>
      </button>
      {!!(v.lo || v.hi) && (
        <button className="map-option" onClick={() => setV({ ...v, lo: 0, hi: 0 })}>
          {v.lo || start}–{v.hi || end}
          <X size={14} />
        </button>
      )}
    </div>
  )
  const atlas = (
    <div className={'atlas-board ' + (place || story ? 'split' : '') + (tall ? ' tall' : '')}>
      <section className="mapstage">
        <AtlasMap
          places={locations}
          visible={visible}
          center={place}
          links={links}
          selected={v.id}
          memory={memory}
          onPlace={(p) => openPlace(p)}
          onStory={(id) => openStory(id)}
        />
        {toolbar}
        <div className="map-legend">
          {v.memory ? (
            grades.map((g, i) => (
              <span className={'g' + i} key={g}>
                {['！', '△', '✓'][i]} {g}
              </span>
            ))
          ) : story || place ? (
            ['互動', '影響', '地點', '比較'].map((t) => (
              <span className={'swatch k' + t} key={t}>
                {t}
              </span>
            ))
          ) : (
            <>
              <span>
                <i />
                書中地點
              </span>
              <span>
                <i className="accent" />
                台灣
              </span>
            </>
          )}
        </div>
        <button className="map-credit" onClick={() => popup('places')}>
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
              expand(e.changedTouches[0].clientY < touch.current)
          }}
        >
          <div className="reader-bar row between">
            <button className="text-btn" onClick={back}>
              <ArrowLeft />
              返回
            </button>
            <button className="icon mobile-only" aria-label="調整閱讀面板" onClick={() => expand(!tall)}>
              {tall ? <ArrowDown /> : <ArrowUp />}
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
          <div className="reader-in">{story ? detail(story) : region()}</div>
        </aside>
      ) : (
        <>
          <div className="atlas-foot">
            <h1>{v.memory ? '我的記憶地圖' : '從一個地方，讀懂它與世界的關係。'}</h1>
            <p>{v.memory ? '有自評才會著色，閱讀進度另計。' : '點選地圖上的標記，或選擇右側的起點。'}</p>
            <button className="btn primary start" onClick={() => openPlace('台灣', true)}>
              <Compass size={22} />
              從台灣出發
            </button>
          </div>
          {!v.memory && picks.length > 0 && (
            <section className="mobile-picks" aria-label="從事件出發">
              <div className="row between">
                <h2>從事件出發</h2>
                <button className="text-btn" onClick={() => tab(1)}>
                  查看全部 {active.length} 則 <ChevronRight size={16} />
                </button>
              </div>
              {picks.map((s) => (
                <button key={s.id} className="pick" onClick={() => openStory(s.id)}>
                  <span data-kind={chapter(s.n)}>{chapter(s.n)}</span>
                  <strong>{s.title}</strong>
                  <ArrowUpRight size={18} />
                </button>
              ))}
            </section>
          )}
        </>
      )}
    </div>
  )
  function graphView() {
    const s = findStory(v.focus) || stories[0]
    const items = [
      ...s.terms.map((name) => ({ name, type: '詞條', action: () => word(name) })),
      ...keys(s.places).map((name) => ({ name, type: '地點', action: () => openPlace(name, true) })),
      ...notesFor(s.id).map((n) => ({ name: n.title || '我的筆記', type: '筆記', action: () => write(n.id) })),
    ]
    const related = stories.filter(
      (o) =>
        o.id !== s.id &&
        (s.terms.some((t) => o.terms.includes(t)) || keys(s.places).some((t) => o.places[t]) || s.n === o.n),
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
            {s.title}
          </button>
          {chosen.map((item, i) => (
            <button
              key={i}
              className={'node ' + (item.type === '地點' ? 'geo' : '')}
              style={{
                left: 50 + 38 * Math.sin((i * Math.PI * 2) / chosen.length) + '%',
                top: 50 - 40 * Math.cos((i * Math.PI * 2) / chosen.length) + '%',
              }}
              onClick={item.action}
            >
              <small>{item.type}</small>
              {item.name}
            </button>
          ))}
        </div>
        {items.length > 8 && (
          <button className="btn" onClick={() => setPageNo((pageNo + 1) % Math.ceil(items.length / 8))}>
            其他關聯 {pageNo + 1}/{Math.ceil(items.length / 8)}
          </button>
        )}
        <p className="muted">連線表示事件提到的地點、詞條及個人回鏈。{source(s)}</p>
        <h3>轉向其他相關事件</h3>
        <div className="story-grid">
          {related.map((o) => (
            <button className="story-item" key={o.id} onClick={() => graph(o.id)}>
              <span>
                <small>
                  {unique(
                    [...s.terms, ...keys(s.places)].filter((t) => o.terms.includes(t) || o.places[t]),
                  ).join('、') || '同一章節'}
                </small>
                <b>{o.title}</b>
              </span>
              <Network />
            </button>
          ))}
        </div>
      </>
    )
  }

  const range = (
    <div className="row years">
      {filter}
      <label>
        起始{' '}
        <input
          aria-label="開始年份"
          type="range"
          min={start}
          max={end}
          value={v.lo || start}
          onChange={(e) => setV({ ...v, lo: Math.min(+e.target.value, v.hi || end) })}
        />{' '}
        {v.lo || start}
      </label>
      <label>
        結束{' '}
        <input
          aria-label="結束年份"
          type="range"
          min={start}
          max={end}
          value={v.hi || end}
          onChange={(e) => setV({ ...v, hi: Math.max(+e.target.value, v.lo || start) })}
        />{' '}
        {v.hi || end}
      </label>
      <button className="text-btn" onClick={() => setV({ ...v, ...noFilter })}>
        <RotateCcw />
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
          <button className="btn" onClick={() => readPage(0, { group: '圖表集' })}>
            <ChartNoAxesCombined />
            圖表集
          </button>
          <button className="btn" onClick={() => graph(active[0]?.id || 'fisheries')}>
            <Network />
            知識關聯圖
          </button>
        </div>
        {range}
        <p className="muted">
          《圖解簡明世界局勢》2020 年版　／　{unique(active.map((s) => s.n)).length} 題 · {active.length} 則事件
        </p>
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
                <h2>{topic}</h2>
                <p>{guide[i].intro}</p>
                <button className="text-btn" onClick={() => readPage(0, { topic: i + 1 })}>
                  <BookOpen />
                  本題書頁與圖表
                  <ArrowUpRight />
                </button>
                <details className="guide-detail">
                  <summary>導讀重點</summary>
                  <ul>
                    {guide[i].highlights.map((line, j) => (
                      <li key={j}>{line}</li>
                    ))}
                  </ul>
                  <small>書頁 {guide[i].pages.join('、')}</small>
                </details>
                {group.map((s) => (
                  <button key={s.id} className="story-item" onClick={() => openStory(s.id)}>
                    <span>
                      {s.title}
                      <small>
                        {period(s)} · {keys(s.places).slice(0, 3).join('、')}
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
        (v.kind === '全部' || v.kind === e.kind) &&
        +e.month.slice(0, 4) >= (v.lo || start) &&
        +e.month.slice(0, 4) <= (v.hi || end),
    )
    const ts = active
      .flatMap((s) => s.time.map(([t, desc, p]) => ({ s, t, desc, p })))
      .filter((a) => +a.t.slice(0, 4) >= (v.lo || start) && +a.t.slice(0, 4) <= (v.hi || end))
      .sort((a, b) => a.t.localeCompare(b.t))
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
          <button className="btn compact" onClick={() => setV({ ...v, mode: '' })} aria-pressed={!recap}>
            議題年表 · {ts.length}
          </button>
          <button className="btn compact" onClick={() => setV({ ...v, mode: 'annual' })} aria-pressed={recap}>
            卷首大事 · {months.length}
          </button>
        </div>
        {recap ? (
          <>
            <p className="muted">2018 年 11 月至 2019 年 11 月 · 依卷首大事表按月整理</p>
            {months.map((e, i) => (
              <button className="chron" key={i} onClick={() => readPage(e.page)}>
                <b>
                  {e.month.slice(0, 4)}
                  <small className="month-tag">{Number(e.month.slice(5))} 月</small>
                </b>
                <span>
                  <small>
                    {e.kind} ／ 卷首大事 · 書頁 {e.page}
                  </small>
                  {e.summary}
                </span>
                <ChevronRight />
              </button>
            ))}
            {!months.length && <p className="empty">目前篩選範圍內沒有卷首大事。</p>}
          </>
        ) : (
          <>
            <p className="muted">按事件發生時間排列 · {ts.length} 個時間點 · 資料來自 2020 年版</p>
            {ts.map(({ s, t, desc, p }, i) => (
              <button className="chron" key={i} onClick={() => openStory(s.id, t)}>
                <b>{t}</b>
                <span>
                  <small>
                    {chapter(s.n)}　{num(s.n)} ／ {s.title} · 書頁 {p}
                  </small>
                  {desc}
                </span>
                <ChevronRight />
              </button>
            ))}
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
              {t}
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
            {keys(defs)
              .filter((k) => normalize(k + defs[k]).includes(normalize(v.needle)))
              .map((k) => (
                <button className="index-entry left" key={k} onClick={() => word(k)}>
                  <b className={purple.has(k) ? 'violet' : 'term'}>{k}</b>
                  <p>{defs[k]}</p>
                </button>
              ))}
          </div>
        ) : (
          <div className="index-grid">
            {stories
              .filter((s) => searchStory(s, v.needle))
              .map((s) => (
                <section className="index-entry" key={s.id}>
                  <small>{source(s)}</small>
                  <h2>{s.title}</h2>
                  <p>{rich(s.summary, s)}</p>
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
    const list = keys(data).filter((k) => k.startsWith('star:') && data[k])
    const footprints = keys(data)
      .filter((k) => k.startsWith('trail:') && data[k])
      .map((k) => ({ ...(data[k] as View & { date: number }), k }))
      .sort((a, b) => b.date - a.date)
    const read = stories.filter((s) => data['read:' + s.id]).length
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
              67 題 · {stories.length} 則事件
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
              <button className="btn primary" onClick={() => tab(1)}>
                打開目錄
              </button>
              <button className="btn" onClick={() => readPage()}>
                <BookOpen />
                書頁與圖表
              </button>
              {resume && (
                <button className="btn" onClick={() => openStory(resume.id)}>
                  接續閱讀
                </button>
              )}
              <button className="btn" onClick={() => popup('compare')}>
                版本對讀
              </button>
            </div>
            {personal && (
              <p className="muted">
                閱讀進度　{read} / {stories.length} <progress max={stories.length} value={read} />
              </p>
            )}
          </div>
        </div>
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
              const [, type, id] = k.split(':')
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
                    {label || '已移除的項目'}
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
                <button className="text-btn grow" onClick={() => go(item, true)}>
                  {findStory(item.id)?.title || item.place}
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
  useEffect(() => {
    const update = () => {
      if (!location.hash.includes('access_token')) setV(initial())
    }
    addEventListener('hashchange', update)
    return () => removeEventListener('hashchange', update)
  }, [])
  return (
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
              {p}
            </button>
          ))}
        </nav>
        <button
          className="find-btn"
          onClick={() => {
            setQuery('')
            popup('search')
          }}
          aria-label="搜尋"
        >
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
              v.mode === 'graph' ? (
                graphView()
              ) : v.mode === 'pages' ? (
                <Reading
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
          label={
            pop === 'term'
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
          {pop === 'term' ? (
            <>
              <div className="row between">
                <h1 className={purple.has(keyword) ? 'violet' : 'term'}>{keyword}</h1>
                {star('term:' + keyword)}
              </div>
              <p>{Object.hasOwn(defs, keyword) ? defs[keyword] : '這個詞尚未收錄。可在私人筆記中補充定義。'}</p>
              <small>編者依下列案例及相關章節整理</small>
              {stories
                .filter((s) => s.terms.includes(keyword))
                .map((s) => (
                  <div key={s.id}>
                    {slice(s)}
                    <small>{source(s)}</small>
                  </div>
                ))}
              <h3>相關筆記</h3>
              {notes
                .filter((n) => n.body.includes(keyword))
                .map((n) => (
                  <button className="text-btn" key={n.id} onClick={() => write(n.id)}>
                    {n.title || '筆記'}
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
                  {t}
                  <ChevronRight />
                </button>
              ))}
            </div>
          ) : pop === 'compare' ? (
            <Compare initial={story?.id || ''} openStory={openStory} />
          ) : (
            <div className="row">
              {visible
                .sort((a, b) => a.localeCompare(b, 'zh-TW'))
                .map((p) => (
                  <button className="btn" key={p} onClick={() => openPlace(p)}>
                    {p}
                  </button>
                ))}
            </div>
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
  )
}
import Compare from './Compare'
import Offline from './Offline'
createRoot(document.getElementById('root')!).render(<App />)
if (import.meta.env.PROD && 'serviceWorker' in navigator)
  navigator.serviceWorker.register('./sw.js').catch(() => console.info('此瀏覽器無法啟用離線閱讀。'))
