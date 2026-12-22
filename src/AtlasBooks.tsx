import { GlossaryText, OpenGlossary, hasDetails, isName } from './GlossaryText'
import { bilingual, canonicalTerm, matchesGloss } from './glossary'
import { useContext } from 'react'
import { themesFor, themeLabel, themeInfo } from './themes'
import { Afterword, PlateNote } from './Afterword'
import { countries } from './CountryText'
import { Fragment, useEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  ChevronDown,
  ListFilter,
  Wheat,
  BookOpen,
  BookOpenCheck,
  ChartNoAxesCombined,
  MapPin,
  Route,
  BookMarked,
  Globe2,
  Split,
  Search,
  NotebookPen,
  Plus,
} from 'lucide-react'
import {
  bookOf,
  owner,
  entries,
  volumes,
  displayDate,
  edition,
  shortName,
  chapterOf,
  products,
  labelFor,
  excerpt,
  goodsName,
  goodsFor,
  byScope,
} from './shelf'
import type { Scope, ReadingBody } from './shelf'
import { connections } from './connections'
import { findPairs, pairRegions, worldPairs } from './worldDiscovery'
import type { Pairing } from './connections'
import { indexedFigures } from './search'
import { matchesObservation, legacyPeriod } from './figureModel'
import { BookFigure, CopyRef } from './BookFigure'
import { findStory, normalize, unique, period } from './model'
import type { Doc } from './model'
import { pageIndex, reading } from './readingIndex'
import { productGroups, sourceNote, supplyChain } from './supply'
import { BookPath, bookPaths, PacificSection, IndicatorComparison } from './BookPaths'
import { HistoryRoutes } from './HistoryRoutes'
import './AtlasBooks.css'
import './Supply.css'

type ReaderState = {
  shelfQuery: string
  shelfKind: string
  crossRegion: string
  selection: string[]
  differences: boolean
}
export type Navigate = {
  state: ReaderState
  adjust: (change: Partial<ReaderState>) => void
  source: (id: string, figure?: number) => void
  cross: (key: string) => void
  products: (name?: string) => void
  map: (id: string) => void
  volumeFigures: (code: string) => void
  volumeScope: (code: string, tab: 0 | 2) => void
  place: (name: string) => void
  charts: () => void
  library: () => void
  metric: (id: string, n: number) => void
  back: () => void
  version: () => void
  card: (key: string) => void
  write: (id: string) => void
}
const nameOf = (id: string) => findStory(id)?.title || pageIndex.get(+id.slice(1))?.title || ''
export function useBody(id: string) {
  const [value, setValue] = useState<{ id: string; data?: ReadingBody; failed?: boolean }>({ id: '' })
  const [attempt, retry] = useState(0)
  const pack = chapterOf(id)
  useEffect(() => {
    if (!pack) return
    let live = true
    fetch('./chapters/' + pack.path, { credentials: 'omit' })
      .then((r) => {
        if (!r.ok) throw Error()
        return r.json()
      })
      .then((entries: ReadingBody[]) => {
        const data = entries.find((e) => e.id === id)
        if (!data) throw Error()
        if (live) setValue({ id, data })
      })
      .catch(() => {
        if (live) setValue({ id, failed: true })
      })
    return () => {
      live = false
    }
  }, [id, attempt, pack])
  return {
    ...(id === value.id ? value : {}),
    retry: () => {
      setValue({ id: '' })
      retry((n) => n + 1)
    },
  }
}
export function AtlasDoors({ nav }: { nav: Navigate }) {
  return (
    <div className="multi-doors">
      <button onClick={() => nav.cross('')}>
        <Split />
        跨書對讀
      </button>
      <button onClick={() => nav.products()}>
        <Route />
        商品供應鏈
      </button>
      <button onClick={nav.charts}>
        <ChartNoAxesCombined />
        跨書圖表集
      </button>
    </div>
  )
}
const icons: Record<string, typeof BookMarked> = {
  a: BookMarked,
  b: ChartNoAxesCombined,
  c: Route,
  d: BookOpen,
  e: ChartNoAxesCombined,
  f: BookMarked,
  g: Globe2,
  h: BookOpen,
  i: BookOpen,
  j: Globe2,
  k: Globe2,
  l: BookOpen,
  m: ChartNoAxesCombined,
}
export function Stacks({ nav, data, personal }: { nav: Navigate; data: Doc; personal: boolean }) {
  return (
    <div className="book-stacks">
      {volumes.map((b, i) => {
        const count = b.entries.filter((e) => data['read:' + e.id]).length
        const resume = b.entries
          .filter((e) => data['trail:' + e.id])
          .sort(
            (a, b) =>
              Number((data['trail:' + b.id] as { date: number }).date) -
              Number((data['trail:' + a.id] as { date: number }).date),
          )[0]
        const figureCount = b.entries.reduce((n, e) => n + e.figures.length, 0)
        const path = bookPaths[b.code]
        const Icon = icons[b.code] || BookMarked
        return (
          <section key={b.code} className={'shelf-' + b.code}>
            <div className="row between">
              <Icon size={22} />
              <small>VOL. {String(i + 2).padStart(2, '0')}</small>
            </div>
            <h2>{b.title}</h2>
            {b.originalTitle && <small lang="en">{b.originalTitle}</small>}
            <p>
              <GlossaryText text={b.author} /> · <GlossaryText text={b.edition} />
            </p>
            <div>
              {path && (
                <button className="book-start" onClick={() => nav.source(path.stops[0][0])}>
                  從{path.title}開始 <ArrowUpRight size={18} />
                </button>
              )}
              <small>
                {b.entries.length} 篇{figureCount > 0 && ' · ' + figureCount + ' 則圖表解讀'}
              </small>
              {personal && <small>　已讀 {count} 篇</small>}
              <div className="row smallspace">
                <button className="btn primary" onClick={() => nav.source(b.entries[0].id)}>
                  打開目錄
                </button>
                {(b.code === 'j' || path) && (
                  <>
                    <button className="text-btn" onClick={() => nav.volumeScope(b.code, 0)}>本書地圖</button>
                    <button className="text-btn" onClick={() => nav.volumeScope(b.code, 2)}>本書年表</button>
                  </>
                )}
                {resume && (
                  <button className="text-btn" onClick={() => nav.source(resume.id)}>
                    接續閱讀
                  </button>
                )}
              </div>
            </div>
          </section>
        )
      })}
    </div>
  )
}
export function Trails({ id, nav }: { id: string; nav: Navigate }) {
  const links = connections(id)
  if (!links.length) return null
  return (
    <div className="related-books">
      <h3 className="row">
        <Split size={17} />
        跨書閱讀
      </h3>
      {links.map((x) => (
        <button className="story-item" key={x.key} onClick={() => nav.cross(x.key)}>
          <span>
            <small>
              {x.relation}　／　{unique(x.refs.map(shortName)).length} 本書
            </small>
            <b>{countries(x.title)}</b>
          </span>
          <ChevronRight size={17} />
        </button>
      ))}
    </div>
  )
}
export function NewDetail({ id, nav }: { id: string; nav: Navigate }) {
  const e = entries.get(id)!
  return (
    <>
      <button className="sheet-ref" onClick={() => nav.source(id)}>
        <BookOpen size={18} />
        <span className="grow">
          完整脈絡{e.figures.length ? '與 ' + e.figures.length + ' 則圖表' : ''}
          <small>{countries(e.ref)}</small>
        </span>
        <ChevronRight size={17} />
      </button>
      <Trails id={id} nav={nav} />
      <div className="row smallspace">
        {goodsFor(e).map((n) => (
          <button className="chip" key={n} onClick={() => nav.products(n)}>
            {n}供應鏈
          </button>
        ))}
      </div>
      <details className="guide-detail">
        <summary>關係依據與來源</summary>
        <p>
          {countries(labelFor(id))} · {edition(id)}
        </p>
        {e.links?.map(([a, b, t], i) => (
          <p key={i}>
            <b>
              {countries(a)}、{countries(b)}
            </b>
            　{countries(t)}
          </p>
        ))}
        {!e.links?.length && <p>本篇按地點索引，未主張地點之間具有直接關係。</p>}
        <CopyRef text={labelFor(id) + ' · ' + edition(id)} />
      </details>
    </>
  )
}
function ChapterError({ retry }: { retry: () => void }) {
  return (
    <div className="shelf-warning" role="status">
      暫時無法載入本章，請確認網路連線後再試。
      <button className="text-btn" onClick={retry}>
        重新載入本章
      </button>
    </div>
  )
}
function ReadingTerms({ terms }: { terms: string[] }) {
  const open = useContext(OpenGlossary)
  return (
    <div className="row smallspace">
      {unique(terms.map(canonicalTerm)).map((term) =>
        !hasDetails(term) ? (
          <span className={isName(term) ? 'term violet' : 'term'} key={term}>
            {countries(bilingual(term))}
          </span>
        ) : (
          <button className={isName(term) ? 'chip violet' : 'chip'} key={term} onClick={() => open(term)}>
            {countries(bilingual(term))}
          </button>
        ),
      )}
    </div>
  )
}
function ChapterGuide({ guide }: { guide: NonNullable<ReadingBody['guide']> }) {
  const { illustrations, years, part } = guide
  return (
    <details className="guide-detail chapter-guide">
      <summary>
        原書定位{illustrations.length > 0 && ' · 插圖索引 ' + illustrations.length + ' 筆'}
      </summary>
      <p>所在篇章　{part}</p>
      {years && <p>書中提及的年份　{years.join('、')} 年</p>}
      {illustrations.length > 0 && (
        <>
          <p>依電子書圖序整理，短標由本站編寫。段號含章標題，略過空白與純圖片段落。請對照原書查閱圖像。</p>
          <ol>
            {illustrations.map(([after, label], i) => (
              <li key={i}>
                <small>第 {after} 段後</small>
                <span>{label}</span>
              </li>
            ))}
          </ol>
        </>
      )}
    </details>
  )
}

type ReaderProps = {
  id: string
  figure: number
  nav: Navigate
  rich: (t: string) => ReactNode
  star: ReactNode
  make: (answer: string, title: string, cite: string, ref?: string) => void
  progress: ReactNode
}
export function BookReader({ id, figure, nav, rich, star, make, progress }: ReaderProps) {
  const b = owner(id)!,
    e = entries.get(id)!
  const i = b.entries.indexOf(e)
  const hasChapterPrefix = e.ref.startsWith(e.chapter + '／')
  const { data, failed, retry } = useBody(id)
  const [filter, set] = useState('')
  const index = useRef<HTMLDivElement>(null)
  const list = b.entries.filter((x) =>
    normalize([x.title, x.chapter, x.ref, x.summary, x.terms.join(' ')].join('')).includes(normalize(filter)) ||
    x.terms.some((term) => matchesGloss(term, filter)),
  )
  const jump = (n: number) => nav.source(b.entries[n].id)
  useEffect(() => {
    const parent = index.current
    const child = parent?.querySelector<HTMLElement>('[aria-current="page"]')
    if (parent && child) parent.scrollTop = child.offsetTop - parent.offsetTop - parent.clientHeight / 3
  }, [id])
  useEffect(() => {
    if (!data || figure < 0) return
    const el = document.getElementById('figure-' + figure)
    if (el) el.scrollIntoView({ block: 'start' })
  }, [data, figure])
  const turn = (
    <div className="row between sheet-turn">
      <button className="text-btn" disabled={!i} onClick={() => jump(i - 1)}>
        <ArrowLeft size={16} />
        上一篇
      </button>
      <small>
        {i + 1} / {b.entries.length}
      </small>
      <button className="text-btn" disabled={i === b.entries.length - 1} onClick={() => jump(i + 1)}>
        下一篇
        <ArrowRight size={16} />
      </button>
    </div>
  )
  const cite = labelFor(id) + ' · ' + edition(id)
  return (
    <>
      <div className="row between heading">
        <button className="text-btn" onClick={nav.back}>
          <ArrowLeft size={17} />
          返回
        </button>
        <b>{b.title}</b>
        <button className="text-btn" onClick={nav.library}>
          <BookOpen size={17} />
          書庫
        </button>
      </div>
      <div className="volume-layout">
        <aside className="volume-index">
          <label className="sheet-query">
            <Search size={18} />
            <input
              type="search"
              placeholder="搜尋本書目錄"
              aria-label="搜尋本書目錄"
              value={filter}
              onChange={(t) => set(t.target.value)}
            />
          </label>
          <select aria-label="跳到章節" value={id} onChange={(ev) => nav.source(ev.target.value)}>
            {b.entries.map((r) => (
              <option key={r.id} value={r.id}>
                {bookPaths[b.code] ? r.title + ' · ' + r.ref : r.ref + ' · ' + r.title}
              </option>
            ))}
          </select>
          <div className={'volume-items' + (filter ? ' searching' : '')} ref={index}>
            {list.map((r, j) => (
              <div key={r.id}>
                {r.chapter !== list[j - 1]?.chapter && <h3>{countries(r.chapter)}</h3>}
                <button
                  aria-current={id === r.id ? 'page' : undefined}
                  onClick={() => {
                    set('')
                    nav.source(r.id)
                  }}
                >
                  {countries(r.title)}
                  <small>
                    {/^j-\d\d$/.test(r.id) && r.id !== 'j-00' && '關鍵 ' + Number(r.id.slice(2)) + ' · '}
                    {r.figures.length ? '圖表 ' + r.figures.length : '閱讀'}
                  </small>
                </button>
              </div>
            ))}
            {!list.length && <p className="muted">沒有符合的篇章。</p>}
          </div>
        </aside>
        <article className="sheet-paper editorial volume-paper" key={id}>
          {turn}
          <div className="sheet-meta">{countries(e.chapter)}</div>
          <BookPath id={id} nav={nav} />
          {b.code === 'j' && (
            <div className="history-shortcuts">
              {id !== 'j-00' && <button onClick={() => nav.source('j-00')}>卷首圖讀</button>}
              <button onClick={() => nav.volumeScope('j', 0)}>本書地圖</button>
              <button onClick={() => nav.volumeScope('j', 2)}>本書年表</button>
              <select aria-label="直達 35 個關鍵" value={id !== 'j-00' && /^j-\d\d$/.test(id) ? id : ''}
                onChange={(ev) => nav.source(ev.target.value)}>
                <option disabled value="">直達 35 個關鍵</option>
                {b.entries.filter((r) => /^j-\d\d$/.test(r.id) && r.id !== 'j-00').map((r) => (
                  <option key={r.id} value={r.id}>{r.id.slice(2)}　{r.title}</option>
                ))}
              </select>
            </div>
          )}
          {themesFor(e.id).length > 0 && (
            <div className="theme-row">
              {themesFor(e.id).map((t) => (
                <span key={t}>{themeLabel(t)}</span>
              ))}
            </div>
          )}
          <h1>
            <GlossaryText text={e.title} />
          </h1>
          <small>
            {countries(hasChapterPrefix ? e.ref.slice(e.chapter.length + 1) : e.ref)}
            {((!hasChapterPrefix && !bookPaths[b.code]) || e.years.length > 0) && '　·　' + displayDate(e)}
          </small>
          <div className="row volume-tools">
            {Object.keys(e.places).length > 0 && (
              <button className="btn compact" onClick={() => nav.map(id)}>
                <MapPin size={17} />
                地圖與角色
              </button>
            )}
            <button className="text-btn" onClick={() => nav.write(id)}>
              <NotebookPen size={17} />
              筆記
            </button>
            <button className="text-btn" onClick={() => make(e.summary, e.title, cite)}>
              <Plus size={17} />
              製卡
            </button>
            {star}
          </div>
          <p>
            <b>書中記載</b>　{rich(e.summary)}
          </p>
          {['j-00', 'k-23', 'l-12'].includes(id) && <HistoryRoutes nav={nav} entry={id} />}
          {id === 'k-27a' && <PacificSection />}
          {(id === 'm-03' || id === 'm-25') && <IndicatorComparison id={id} nav={nav} />}
          <details className="guide-detail">
            <summary>來源與版本</summary>
            <p>{countries(cite)}</p>
            {b.originalTitle && <p lang="en">{b.originalTitle}</p>}
            <p>
              <GlossaryText text={b.author} /> ·{' '}
              {b.code === 'd' || b.code === 'j' || bookPaths[b.code]
                ? '書頁依印刷頁碼，PDF 頁次另列。'
                : b.code === 'f'
                  ? '頁碼沿用電子書內建標記，裝置分頁可能不同。'
                  : b.code === 'e'
                    ? 'E14.04 表示電子書第 14 個文件的第 4 個校讀頁，屬本站索引。原圖分成多個小圖時，分別註明圖號與判讀重點。'
                    : '本站依電子書章節定位，頁數隨裝置改變。'}
              {data?.guide && '段號從章內首個非空文字段落起算，含標題，略過純圖片段落。'}
              改寫與圖表保留原有時點。
            </p>
            <CopyRef text={cite} />
          </details>
          {data ? (
            <>
              <h3>{data.guide ? '延伸案例' : '完整脈絡'}</h3>
              {data.detail.split('\n').map((t, k) => (
                <p key={k}>{rich(t)}</p>
              ))}
              {data.view && (
                <blockquote>
                  <b>作者觀點</b>　<GlossaryText text={data.view} />
                </blockquote>
              )}
              {data.caution && (
                <div className="sheet-note">
                  <b>校註</b>　<GlossaryText text={data.caution} />
                  {data.verification?.map(({ source, url }) => (
                    <a key={url} href={url} target="_blank" rel="noreferrer"> {source} ↗</a>
                  ))}
                  {data.guide?.correctionUrl && (
                    <a href={data.guide.correctionUrl} target="_blank" rel="noreferrer">查核來源 ↗</a>
                  )}
                </div>
              )}
            </>
          ) : failed ? (
            <ChapterError retry={retry} />
          ) : (
            <p role="status">正在讀取本章…</p>
          )}
          {data?.guide && <ChapterGuide guide={data.guide} />}
          <Afterword id={id} />
          <PlateNote id={id} />
          <ReadingTerms terms={e.terms} />
          <Trails id={id} nav={nav} />
          {/^e-0[89]-/.test(id) && (
            <button className="sheet-ref" onClick={() => nav.source('e-07-1', 0)}>
              <ChartNoAxesCombined size={18} />
              比較 48 場債務危機的兩段變化
              <ArrowUpRight size={15} />
            </button>
          )}
          {!!goodsFor(e).length && (
            <div className="row">
              {goodsFor(e).map((x) => (
                <button className="btn compact" key={x} onClick={() => nav.products(x)}>
                  <Route size={15} />
                  {x}供應鏈
                </button>
              ))}
            </div>
          )}
          {!!e.figures.length && (
            <details className="guide-detail">
              <summary>本篇圖表索引 · {e.figures.length}</summary>
              {e.figures.map((f, k) => (
                <button className="story-item" key={k} onClick={() => nav.source(id, k)}>
                  {countries(f.title)}
                  <ChevronRight size={16} />
                </button>
              ))}
            </details>
          )}
          {data?.figures.map((f, k) => (
            <div className="volume-figure" id={'figure-' + k} key={k}>
              <BookFigure item={e} f={f} go={nav.source} metric={() => nav.metric(id, k)} />
              <div className="row between">
                <button
                  className="text-btn"
                  onClick={() => make(f.note, f.title, cite + ' · ' + f.ref, id + '@' + k)}
                >
                  以此圖製卡
                </button>
                <button className="text-btn" onClick={() => nav.write(id + '@' + k)}>
                  引用到筆記
                </button>
              </div>
            </div>
          ))}
          <div className="row smallspace">
            {Object.keys(e.places).map((p) => (
              <button className="chip" key={p} onClick={() => nav.place(p)}>
                {countries(p)}
              </button>
            ))}
          </div>
          {progress}
          <div className="sheet-bottom">{turn}</div>
        </article>
      </div>
    </>
  )
}
function CompareCell({ id, nav, text, only }: { id: string; nav: Navigate; text: string; only: boolean }) {
  const e = entries.get(id)
  const { data, failed, retry } = useBody(id)
  const p = id.startsWith('p') ? pageIndex.get(+id.slice(1)) : undefined
  const s = findStory(id)
  return (
    <section className={'pair-side shelf-' + bookOf(id)}>
      <div className="row between">
        <b>{shortName(id)}</b>
        <small>{e ? displayDate(e) : s ? period(s) : '書頁 ' + p?.page}</small>
      </div>
      <h3>
        <GlossaryText text={nameOf(id)} />
      </h3>
      <p>
        <GlossaryText text={text} />
      </p>
      {!only && (
        <details>
          <summary>書中脈絡與觀點</summary>
          <p>
            <GlossaryText text={excerpt(id)} />
          </p>
          {data?.view ? (
            <p>
              <b>作者觀點</b>　<GlossaryText text={data.view} />
            </p>
          ) : (
            <p>
              <GlossaryText text={data?.detail || s?.detail || p?.body} />
            </p>
          )}
          {data?.caution && (
            <p>
              校註　
              <GlossaryText text={data.caution} />
            </p>
          )}
        </details>
      )}
      <Afterword id={id} />
      {failed && <ChapterError retry={retry} />}
      <small>
        {edition(id)} · {countries(e?.ref || (p ? '書頁 ' + p.page + ' / PDF ' + (p.page + 4) : labelFor(id)))}
      </small>
      <button className="text-btn" onClick={() => nav.source(id)}>
        回到出處
        <ArrowUpRight size={16} />
      </button>
    </section>
  )
}
export function Duplex({ pair, nav }: { pair?: Pairing; nav: Navigate }) {
  const { shelfKind, crossRegion, shelfQuery: q, differences: only, selection: checked } = nav.state
  const filter = shelfKind || '全部'
  const query = (shelfQuery: string) => nav.adjust({ shelfQuery })
  const set = (shelfKind: string) => nav.adjust({ shelfKind })
  const change = (differences: boolean) => nav.adjust({ differences })
  const pick = (selection: string[]) => nav.adjust({ selection })
  const visible = findPairs(q, filter, crossRegion)
  const selected = checked.length ? checked : pair?.refs.slice(0, 2) || []
  if (!pair)
    return (
      <>
        <button className="text-btn" onClick={nav.back}>
          <ArrowLeft size={16} />
          返回
        </button>
        <div className="heading row between">
          <h1>跨書對讀</h1>
          <button className="btn" onClick={nav.version}>
            同書不同版
          </button>
        </div>
        <p>從六大洲的案例出發，對照不同書籍的觀點、年代與統計口徑。</p>
        <div className="lens-row row pair-filters">
          {['全部', '同一事件', '後續發展', '同一議題'].map((s) => (
            <button key={s} className="chip" aria-pressed={filter === s} onClick={() => set(s)}>
              {s}
            </button>
          ))}
          <select
            aria-label="依對讀的主要地點篩選"
            className="atlas-input"
            value={crossRegion}
            onChange={(e) => nav.adjust({ crossRegion: e.target.value })}
          >
            <option value="">全部地區</option>
            {pairRegions.map(({ label }) => (
              <option key={label} value={label}>{label}</option>
            ))}
          </select>
          <input
            className="atlas-input"
            placeholder="搜尋問題、地點或書籍"
            aria-label="搜尋跨書主題"
            value={q}
            onChange={(t) => query(t.target.value)}
          />
        </div>
        <small className="pair-count" role="status">
          共 {visible.length} 題　·　地區依每題的主要地點分類
        </small>
        <div className="pair-grid">
          {visible.map((r) => (
            <button className="pair-tile" key={r.key} onClick={() => nav.cross(r.key)}>
              <small>
                {r.relation}　·　{countries(r.place)}
              </small>
              <h2>{countries(r.title)}</h2>
              <span>{unique(r.refs.map(shortName)).join(' ／ ')}</span>
              <ArrowUpRight size={18} />
            </button>
          ))}
        </div>
        {!visible.length && (
          <p>
            沒有符合的對讀。
            <button
              className="text-btn"
              onClick={() => nav.adjust({ shelfQuery: '', shelfKind: '', crossRegion: '' })}
            >
              重設
            </button>
          </p>
        )}
      </>
    )
  return (
    <article className="pair-article">
      <div className="row between">
        <button className="text-btn" onClick={nav.back}>
          <ArrowLeft size={16} />
          返回
        </button>
        <button className="text-btn" onClick={() => nav.cross('')}>
          全部跨書對讀
        </button>
      </div>
      <div className="eyebrow">
        {pair.relation}　／　{unique(pair.refs.map(shortName)).length} 本書
      </div>
      <h1>
        <GlossaryText text={pair.title} />
      </h1>
      {!only && (
        <div className="shared-point">
          <b>編者補充 · 跨書整理</b>　<GlossaryText text={pair.common} />
        </div>
      )}
      <div className="row between">
        <h3>選擇對讀來源</h3>
        <button className="chip" aria-pressed={only} onClick={() => change(!only)}>
          只看差異
        </button>
      </div>
      <div className="row pair-select">
        {pair.refs.map((id) => (
          <button
            key={id}
            className="btn compact"
            aria-pressed={selected.includes(id)}
            onClick={() => pick(selected.includes(id) ? selected.filter((k) => k !== id) : [...selected, id])}
            disabled={selected.length === 1 && selected.includes(id)}
          >
            {selected.includes(id) ? '✓ ' : ''}
            {shortName(id)}
            {bookOf(id) === 'w'
              ? ' · ' + (findStory(id)?.page || id.slice(1))
              : pair.refs.some((r) => r !== id && r[0] === id[0])
                ? ' · ' + entries.get(id)!.ref
                : ''}
          </button>
        ))}
      </div>
      {selected.length < 2 && <p>再點一個來源就能並列比較。</p>}
      <div className="pair-grid">
        {selected.map((id) => (
          <CompareCell key={id} id={id} nav={nav} only={only} text={pair.evidence[pair.refs.indexOf(id)]} />
        ))}
      </div>
      <div className="sheet-note">
        <b>對讀時留意</b>　<GlossaryText text={pair.limit} />
      </div>
      <div className="row smallspace">
        <button className="btn primary" onClick={() => nav.card(pair.key)}>
          <BookOpenCheck size={17} />
          查看這張跨書卡
        </button>
        <button className="btn" onClick={() => nav.place(pair.place)}>
          <MapPin size={16} />
          {countries(pair.place)}
        </button>
        <button className="text-btn" onClick={() => nav.write(pair.refs.join('|'))}>
          <NotebookPen size={17} />
          寫跨書筆記
        </button>
      </div>
      <h3>沿著線索繼續讀</h3>
      {worldPairs
        .filter((x) => x !== pair && x.refs.some((id) => pair.refs.includes(id)))
        .map((x) => (
          <button className="story-item" key={x.key} onClick={() => nav.cross(x.key)}>
            {countries(x.title)}
            <ChevronRight size={16} />
          </button>
        ))}
      <button className="story-item" onClick={() => nav.cross('')}>
        探索其他問題
        <ArrowRight size={16} />
      </button>
    </article>
  )
}
export function Supply({
  nav,
  product,
  select,
  onMap,
}: {
  nav: Navigate
  product: string
  select: (n: string) => void
  onMap: () => void
}) {
  const { shelfKind: role, shelfQuery: needle } = nav.state
  const [expanded, setExpanded] = useState(false)
  const category = productGroups.find((g) => g.names.includes(product))?.title
  const options = productGroups
    .map((g) => ({ ...g, names: g.names.filter((p) => normalize(p).includes(normalize(needle))) }))
    .filter((g) => g.names.length)
  const { summary, sources, filters, columns } = supplyChain(product, role)
  const shown = columns.filter((c) => !role || c.countries.length)
  const trade = pageIndex.get(215)?.table?.rows.find((r) => goodsName(r[0]) === product)
  const comparisons = unique(sources.flatMap((e) => connections(e.id)))
  return (
    <div className="supply-page">
      <div className="row between supply-nav">
        <button className="text-btn" onClick={nav.back}>
          <ArrowLeft size={16} /> 返回
        </button>
        <button className="text-btn" onClick={() => nav.source('p215')}>
          原料進出口圖 <ArrowUpRight size={15} />
        </button>
      </div>
      <div className="supply-layout">
        <aside className="supply-list" aria-label="商品分類">
          <button
            className="supply-toggle"
            aria-expanded={expanded}
            aria-controls="supply-options"
            onClick={() => setExpanded(!expanded)}
          >
            <span><ListFilter size={16} /> {expanded ? '收合商品' : '選擇商品'} · {products.length} 項</span>
            <ChevronDown size={17} />
          </button>
          <div id="supply-options" data-open={expanded}>
            <label className="sheet-query">
              <Search size={16} />
              <input
                type="search"
                aria-label="搜尋商品"
                placeholder="找商品，例如大豆"
                value={needle}
                onChange={(e) => nav.adjust({ shelfQuery: e.target.value })}
              />
            </label>
            {options.map(({ title, names }) => (
              <section key={title}>
                <h3>{title}</h3>
                <div className="row">
                  {names.map((p) => (
                    <button
                      className="chip"
                      aria-pressed={p === product}
                      key={p}
                      onClick={() => {
                        setExpanded(false)
                        select(p)
                      }}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </section>
            ))}
            {!options.length && <p role="status">查無商品，請換個名稱。</p>}
          </div>
        </aside>
        <article className="supply-content">
          <section className="supply-card" aria-labelledby="supply-title">
            <header>
              <div>
                <div className="supply-kicker"><Wheat size={17} /> 商品供應鏈 · {category}</div>
                <h1 id="supply-title">{product}{product === '黃豆' && <small>（大豆）</small>}</h1>
              </div>
              <button className="btn primary" onClick={onMap}>
                <MapPin size={16} /> 在地圖檢視
              </button>
            </header>
            <p className="supply-summary">{countries(summary)}</p>
            <div className="row supply-filters" role="group" aria-label="篩選供應環節">
              {['', ...filters].map((f) => (
                <button
                  className="chip"
                  key={f}
                  aria-pressed={role === f}
                  onClick={() => nav.adjust({ shelfKind: role === f ? '' : f })}
                >
                  {f || '全部環節'}
                </button>
              ))}
            </div>
            <div className="supply-flow" data-filtered={!!role}>
              {shown.map((column, index) => (
                <Fragment key={column.key}>
                  {index > 0 && <ArrowRight className="flow-next" aria-hidden="true" size={19} />}
                  <section
                    className={'flow-stage flow-' + column.key}
                    aria-label={column.label}
                    style={{ '--stage': column.color } as CSSProperties}
                  >
                    <h2>{column.label}<small>{column.countries.length}</small></h2>
                    <div className="flow-countries">
                      {column.countries.map(({ name, labels, sources: refs }) => (
                        <button
                          className="flow-country"
                          key={name}
                          title={name + ' · ' + labels.join('、') + ' · ' + labelFor(refs[0].id)}
                          onClick={() => nav.source(refs[0].id)}
                        >
                          <span className="flow-name">
                            {countries(name)}
                            {refs.filter((s) => s !== sources[0]).map((s) => (
                              <sup key={s.id}>[{sources.indexOf(s) + 1}]</sup>
                            ))}
                          </span>
                          <small>{labels.join('、')}</small>
                        </button>
                      ))}
                      {!column.countries.length && <small>書中未列此環節</small>}
                    </div>
                  </section>
                </Fragment>
              ))}
            </div>
            <small className="supply-note">
              點國家讀書中原文。同一地點可有多種角色，地圖只標出書中記載的流向。
            </small>
            <footer className="supply-refs" aria-label="出處">
              <strong>出處</strong>
              <div>
                {sources.map((e, i) => (
                  <button key={e.id} onClick={() => nav.source(e.id)} title={e.ref}>
                    {sources.length > 1 && <b>[{i + 1}]</b>}
                    <span>
                      {i > 0 && countries(sourceNote(e, product))}
                      《{countries(shortName(e.id))}》{e.years.length ? displayDate(e) : e.ref}
                    </span>
                    <ArrowUpRight size={13} />
                  </button>
                ))}
              </div>
            </footer>
          </section>
          {trade && (
            <button className="trade-pair" onClick={() => nav.source('p215')}>
              <span>
                <small>全球出口首位</small>
                <b>{countries(trade[1])}</b>
              </span>
              <span>
                <small>全球進口首位</small>
                <b>{countries(trade[2])}</b>
              </span>
              <small>《圖解簡明世界局勢》215 頁 · 統計年未列。兩側分母不同，無法據此推算雙邊交易。↗</small>
            </button>
          )}
          <section className="supply-reading" aria-label="延伸閱讀">
            <h2>延伸閱讀</h2>
            <div>
              {sources.map((e) => (
                <button key={e.id} onClick={() => nav.source(e.id)}>
                  <small><BookOpen size={15} /> {countries(shortName(e.id))}</small>
                  <span>{countries(e.title)}</span>
                </button>
              ))}
              {comparisons.map((r) => (
                <button className="flow-comparison" key={r.key} onClick={() => nav.cross(r.key)}>
                  <small><Split size={15} /> 跨書對讀</small>
                  <span>{countries(r.title)}</span>
                </button>
              ))}
            </div>
          </section>
        </article>
      </div>
    </div>
  )
}
export function CombinedCharts({ nav, scope, controls }: { nav: Navigate; scope: Scope; controls: ReactNode }) {
  const kind = nav.state.shelfKind || '全部類型',
    q = nav.state.shelfQuery
  const set = (shelfKind: string) => nav.adjust({ shelfKind })
  const query = (shelfQuery: string) => nav.adjust({ shelfQuery })
  const w = reading
    .filter((r) => r.table)
    .map((r) => ({
      id: 'p' + r.page,
      idx: 0,
      title: r.table!.caption,
      ref: '書頁 ' + r.page,
      kind: r.plot?.kind || '比較表',
      period: legacyPeriod(r.page, r.table!.rows),
      text: r.text,
    }))
  const expanded = indexedFigures.map(({ entry, figure, index, title, citation, kind }) => ({
    id: entry.id,
    idx: index,
    title,
    ref: citation,
    kind,
    period: figure.observations || figure.period || '',
    text: entry.title + ' ' + entry.ref + ' ' + Object.keys(entry.places).join(' ') + ' ' + entry.terms.join(' '),
  }))
  const options = [...w, ...expanded]
  const results = options.filter((f) => {
    if (scope.books.length && !scope.books.includes(bookOf(f.id))) return false
    if (kind !== '全部類型' && f.kind !== kind) return false
    if (
      q &&
      !normalize(
        [shortName(f.id), f.kind, f.ref, f.title, f.text, f.period, f.kind === '圓環圖' ? '圓餅圖' : ''].join(
          ' ',
        ),
      ).includes(normalize(q))
    )
      return false
    const r = pageIndex.get(+f.id.slice(1)),
      s = findStory(f.id)
    if (s && !byScope(s, { ...scope, lo: 0, hi: 0 })) return false
    if (
      r &&
      scope.layers.length &&
      !scope.layers.some(
        (x) =>
          r.section === x ||
          themesFor(f.id).includes(x) ||
          (!themeInfo(x) && r.text.includes(x)) ||
          (
            {
              能源: /石油|能源|天然氣/,
              人口: /人口|年齡|高齡/,
              產業: /生產|市場|出口|製造|商品/,
              歷史: /戰爭|公約|歷史/,
            } as Record<string, RegExp>
          )[x]?.test(r.text),
      )
    )
      return false
    if (
      r &&
      scope.product &&
      !normalize(r.text).includes(normalize(scope.product)) &&
      !(scope.product === '原油' && r.text.includes('石油'))
    )
      return false
    if (!matchesObservation(f.period, scope.lo, scope.hi, scope.undated)) return false
    return true
  })
  return (
    <>
      <button className="text-btn" onClick={nav.back}>
        <ArrowLeft size={16} />
        返回
      </button>
      <div className="row heading between">
        <h1>跨書圖表集</h1>
        {controls}
      </div>
      <div className="row lens-row">
        <input
          className="atlas-input"
          type="search"
          aria-label="搜尋跨書圖表"
          placeholder="輸入圖號、題目或國家"
          value={q}
          onChange={(e) => query(e.target.value)}
        />
        <select
          className="atlas-input"
          value={kind}
          aria-label="選圖表類型"
          onChange={(e) => set(e.target.value)}
        >
          {['全部類型', ...unique(options.map((f) => f.kind))].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <span className="muted">共 {results.length} 則</span>
      </div>
      <p className="muted">
        一張圖版可能分成多則解讀。未標出精確數值的圖保留趨勢與讀圖限制。
        {(!scope.books.length || scope.books.includes('e')) && (
          <button className="text-btn" onClick={() => nav.source('e-07-1', 0)}>
            比較 48 場債務危機 <ArrowUpRight size={14} />
          </button>
        )}
      </p>
      <div className="figure-index">
        {results.map((f) => (
          <button key={f.id + '-' + f.idx} className="story-item" onClick={() => nav.source(f.id, f.idx)}>
            <span>
              <small>
                {shortName(f.id)}　·　{f.kind}　{countries(f.period)}
              </small>
              <b>{countries(f.title)}</b>
              {f.ref && <small>{countries(f.ref)}</small>}
            </span>
            <ArrowUpRight size={17} />
          </button>
        ))}
      </div>
      {!results.length && <div className="empty">找不到符合的圖表，請清除年份、類型或搜尋文字。</div>}
    </>
  )
}
