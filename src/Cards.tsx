import { countries } from './CountryText'
import { labelFor, items, bookOf, titles } from './shelf'
import { defaultPracticeSize, isCrossBook, practiceBatch, practiceSizes } from './practice'
import type { ReactNode } from 'react'
import { reading } from './readingIndex'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  BookOpen,
  ChartNoAxesColumn,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  EyeOff,
  Filter,
  Map as MapIcon,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react'
import {
  fullDeck as baseCards,
  cardKinds,
  categories,
  chapter,
  findStory,
  grades,
  locations,
  normalize,
  num,
  personalCards,
  source,
  stamp,
  allStories as stories,
  topics,
  unique,
  years,
} from './model'
import type { Answer, Card, Doc, Grade } from './model'
import AtlasMap from './Map'
import './Cards.css'

type Props = {
  rich?: (text: string) => ReactNode
  data: Doc
  patch: (changes: Doc) => void
  openStory: (id: string) => void
  openSource: (id: string) => void
  initialPlace: string
  initialSearch: string
  initialStory: string
  initialCard: string
  toast: (message: string) => void
  onMemory: () => void
  personal: boolean
  requirePersonal: () => void
}
type StudyCard = Card & { explanation?: string; citation?: string }
type Session = { cards: StudyCard[]; index: number; ratings: Grade[] }
const modes = ['自由翻卡', '地圖盲測', '看地點想事件', '只查答案']
const folders = ['全部卡片', '跨書卡片', '收藏', '錯題庫', '我的卡片', '已隱藏', '已刪除']
const symbols = ['！', '△', '✓']
const placeNames = Object.keys(locations).sort((a, b) => a.localeCompare(b, 'zh-TW'))
const pairs = unique(stories.flatMap((s) => s.links.map(([a, b]) => [a, b].sort().join('・')))).sort((a, b) =>
  a.localeCompare(b, 'zh-TW'),
)
const refChoices = [
  ...stories.map((s) => [s.id, s.title]),
  ...reading.map((r) => ['p' + r.page, r.title]),
  ...items.flatMap((e) => e.figures.map((f, i) => [e.id + '@' + i, f.title])),
].map(([id, title]) => ({ id, title: labelFor(id) + (id.includes('@') ? '' : '　' + title) }))
const original = new Map(baseCards.map((c) => [c.id, c]))
const pageSize = 24
const blank = () => ({
  q: '',
  book: '',
  chapter: '',
  topic: '',
  story: '',
  kind: '',
  grade: '',
  place: '',
  related: '',
  pair: '',
  tag: '',
  folder: '全部卡片',
  mode: modes[0],
  star: false,
  wrong: false,
})
type Filters = ReturnType<typeof blank>
const gradeOf = (data: Doc, c: Card) => (data['rate:' + c.id] as Answer | undefined)?.grade
const tags = (text: string) => text.split(/[，,、\s]+/).filter(Boolean)
const categoryOf = (card: Card) => findStory(card.story)?.n
const ratio = (n: number, total: number) => (total ? Math.round((n / total) * 100) : 0)
const mark = (g?: Grade) =>
  g ? (
    <span className="jc-grade" data-rating={g}>
      {symbols[grades.indexOf(g)]} {g}
    </span>
  ) : null

function selectField(
  label: string,
  value: string,
  values: (string | string[])[],
  change: (s: string) => void,
  any = '不限',
) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => change(e.target.value)}>
        {any && <option value="">{any}</option>}
        {values.map((v) =>
          typeof v === 'string' ? (
            <option key={v}>{v}</option>
          ) : (
            <option value={v[0]} key={v[0]}>
              {v[1]}
            </option>
          ),
        )}
      </select>
    </label>
  )
}

function answerBody(card: StudyCard, answer: string, rich: (text: string) => ReactNode = countries) {
  const parts = answer.split('\n').filter(Boolean)
  if (card.kind === '比較' && parts.length === 2) {
    return (
      <div className="jc-compare">
        {parts.map((part, i) => {
          const [label, ...desc] = part.split(' · ')
          return (
            <div key={i}>
              {desc.length > 0 ? (
                <>
                  <strong>{countries(label)}</strong>
                  <p>{rich(desc.join(' · '))}</p>
                </>
              ) : (
                rich(part)
              )}
            </div>
          )
        })}
      </div>
    )
  }
  return <p className="jc-answer">{rich(answer)}</p>
}

function Stats({
  cards,
  data,
  toMistakes,
}: {
  cards: StudyCard[]
  data: Doc
  toMistakes: (topic: string) => void
}) {
  const counts = grades.map((g) => cards.filter((c) => gradeOf(data, c) === g).length)
  const assessed = counts.reduce((a, b) => a + b, 0)
  const ids = unique(cards.map((c) => c.story).filter((id) => findStory(id)))
  const read = ids.filter((id) => data['read:' + id]).length
  const mistakes = new Map<number, number>()
  for (const c of cards)
    if (gradeOf(data, c) === '忘記') {
      const key = categoryOf(c) || 0
      mistakes.set(key, (mistakes.get(key) || 0) + 1)
    }
  return (
    <div className="jc-stats">
      <h3>目前範圍的學習統計</h3>
      <div className="jc-numbers">
        <div>
          <strong>
            {read} / {ids.length}
          </strong>
          已讀事件
        </div>
        <div>
          <strong>
            {assessed} / {cards.length}
          </strong>
          已評卡片 ({ratio(assessed, cards.length)}%)
        </div>
        {grades.map((g, i) => (
          <div key={g}>
            <strong>{counts[i]}</strong>
            {mark(g)}
          </div>
        ))}
      </div>
      <div className="jc-bar" aria-hidden="true">
        {counts.map((n, i) => (
          <span key={i} data-rating={grades[i]} style={{ width: (100 * n) / (cards.length || 1) + '%' }} />
        ))}
      </div>
      <p className="muted">自評採每張卡最近一次的紀錄。隱藏及刪除的卡片不列入統計。</p>
      <h3>錯題分布</h3>
      {mistakes.size ? (
        <div className="jc-errors">
          {[...mistakes]
            .sort((a, b) => b[1] - a[1])
            .map(([n, count]) => (
              <button key={n} type="button" onClick={() => toMistakes(n ? String(n) : 'personal')}>
                <span>{countries(n ? num(n) + '　' + topics[n - 1] : '跨書、新書與自訂卡')}</span>
                <b>{count} 張</b>
              </button>
            ))}
        </div>
      ) : (
        <p className="muted">此範圍沒有最近一次評為「忘記」的卡片。</p>
      )}
    </div>
  )
}

function Editor({
  initial,
  save,
  cancel,
}: {
  initial: StudyCard
  save: (card: StudyCard) => void
  cancel: () => void
}) {
  const [draft, setDraft] = useState(initial)
  const [refQuery, queryRef] = useState('')
  const [gap, setGap] = useState('')
  const [error, setError] = useState('')
  const [before, setBefore] = useState<StudyCard | null>(null)
  const book = findStory(draft.story)
  const base = original.get(draft.id)
  const update = (change: Partial<StudyCard>) => {
    setDraft((c) => ({ ...c, ...change }))
    setError('')
  }
  function makeGap() {
    const word = gap.trim()
    if (!word || !draft.a.includes(word)) {
      setError('請輸入答案中出現的文字。')
      return
    }
    setBefore(draft)
    update({
      kind: '填空',
      q: draft.a.replaceAll(word, '＿＿'),
      a: word,
      explanation: draft.explanation || draft.a,
    })
    setGap('')
  }
  function submit() {
    if (!draft.q.trim() || !draft.a.trim()) {
      setError('請填寫題目和答案。')
      return
    }
    if (draft.kind === '地圖' && !locations[draft.place]) {
      setError('地圖卡需要選擇一個可定位的地點作為考點。')
      return
    }
    save({ ...draft, q: draft.q.trim(), a: draft.a.trim(), tag: draft.tag.trim() })
  }
  return (
    <div className="jc-editor">
      <div className="jc-between">
        <h2>{initial.id ? '編輯卡片' : '新增卡片'}</h2>
        <button className="btn" onClick={cancel}>
          <X size={16} />
          取消
        </button>
      </div>
      <div className="jc-edit-layout">
        <div className="jc-fields">
          {selectField('題型', draft.kind, cardKinds, (kind) => update({ kind }), '')}
          {selectField('地點考點', draft.place, placeNames, (place) => update({ place }), '不指定地點')}
          <label className="jc-wide">
            正面・題目
            <textarea rows={3} value={draft.q} onChange={(e) => update({ q: e.target.value })} />
          </label>
          <label className="jc-wide">
            背面・答案
            <textarea rows={4} value={draft.a} onChange={(e) => update({ a: e.target.value })} />
          </label>
          <div className="jc-wide jc-gap">
            <input
              aria-label="挖空詞"
              placeholder="輸入答案中的字詞"
              value={gap}
              onChange={(e) => setGap(e.target.value)}
            />
            <button className="btn" onClick={makeGap}>
              製成填空
            </button>
            {before && (
              <button
                className="btn"
                onClick={() => {
                  setDraft(before)
                  setBefore(null)
                  setError('')
                }}
              >
                復原
              </button>
            )}
          </div>
          <label className="jc-wide">
            註解
            <textarea
              rows={2}
              value={draft.explanation || ''}
              onChange={(e) => update({ explanation: e.target.value })}
            />
          </label>
          <label>
            標籤
            <input
              value={draft.tag}
              placeholder="多個以逗號分隔"
              onChange={(e) => update({ tag: e.target.value })}
            />
          </label>
          {selectField(
            '來源事件',
            draft.story,
            stories.map((s) => [s.id, s.title]),
            (story) => update({ story }),
            '無關聯事件',
          )}
          <details className="jc-wide jc-compare-source">
            <summary>管理書段與圖表來源（{draft.refs?.length || 0}）</summary>
            {(draft.refs || []).map((id) => (
              <button
                type="button"
                className="jc-source"
                key={id}
                onClick={() => update({ refs: draft.refs?.filter((i) => i !== id) })}
              >
                <X size={15} />
                移除　{countries(labelFor(id))}
              </button>
            ))}
            <input
              type="search"
              aria-label="查找書段、事件或圖表"
              placeholder="輸入書名、書頁、篇名或圖號"
              value={refQuery}
              onChange={(e) => queryRef(e.target.value)}
            />
            {refQuery &&
              refChoices
                .filter((r) => !draft.refs?.includes(r.id) && normalize(r.title).includes(normalize(refQuery)))
                .slice(0, 12)
                .map((r) => (
                  <button
                    type="button"
                    className="jc-source"
                    key={r.id}
                    onClick={() => {
                      update({ refs: [...(draft.refs || []), r.id] })
                      queryRef('')
                    }}
                  >
                    <Plus size={15} />
                    {countries(r.title)}
                  </button>
                ))}
          </details>
          <label className="jc-wide">
            補充出處
            <input
              placeholder="書名、頁次、筆記段落等"
              value={draft.citation || ''}
              onChange={(e) => update({ citation: e.target.value })}
            />
          </label>
        </div>
        <div>
          <div className="jc-paper jc-preview">
            <div className="jc-small">
              預覽　·　{draft.kind}
              {draft.place && countries('　·　' + draft.place)}
            </div>
            <h3>{countries(draft.q || '輸入題目後在此預覽')}</h3>
            <div className="jc-reveal">
              {answerBody(draft, draft.a || '答案將顯示在這裡')}
              {draft.explanation && <p className="muted">{countries(draft.explanation)}</p>}
            </div>
            {book && <p className="jc-small">{countries(source(book))}</p>}
            {draft.citation && <p className="jc-small">{countries(draft.citation)}</p>}
          </div>
          {base && (
            <details className="jc-compare-source">
              <summary>對照原版</summary>
              <p>{countries(base.q)}</p>
              <p>{countries(base.a)}</p>
              <button
                className="btn"
                onClick={() => {
                  setDraft(base)
                  setBefore(null)
                }}
              >
                使用原版內容
              </button>
            </details>
          )}
          {error && (
            <p role="alert" className="jc-red">
              {error}
            </p>
          )}
          <div className="jc-actions">
            <button className="btn primary" onClick={submit}>
              <Check size={17} />
              儲存卡片
            </button>
            <button className="btn" onClick={cancel}>
              取消
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function Cards({
  rich = countries,
  openSource,
  data,
  patch,
  openStory,
  initialPlace,
  initialSearch,
  initialStory,
  initialCard,
  toast,
  onMemory,
  personal,
  requirePersonal,
}: Props) {
  const entry = () =>
    initialCard
      ? blank()
      : { ...blank(), place: initialPlace || '', q: initialSearch || '', story: initialStory || '' }
  const [filter, setFilter] = useState<Filters>(entry)
  const [chosen, setChosen] = useState(initialCard || '')
  const [show, setShow] = useState(!!initialCard)
  const [more, setMore] = useState(!!(initialPlace || initialStory))
  const [stats, setStats] = useState(false)
  const [guess, setGuess] = useState('')
  const [page, setPage] = useState(0)
  const [edit, setEdit] = useState<StudyCard | null>(null)
  const [confirm, setConfirm] = useState('')
  const [session, setSession] = useState<Session | null>(null)
  const [batchSize, setBatchSize] = useState(defaultPracticeSize)
  const [summary, setSummary] = useState<{ done: number; skipped: number; counts: number[] } | null>(null)
  const pane = useRef<HTMLDivElement>(null)
  const main = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const deck = useMemo(() => personalCards(data) as StudyCard[], [data])
  const deleted = useMemo(() => personalCards(data, true) as StudyCard[], [data])
  const visible = useMemo(() => deck.filter((c) => !data['hide:' + c.id]), [deck, data])
  const hidden = deck.filter((c) => data['hide:' + c.id])
  const wrong = visible.filter((c) => gradeOf(data, c) === '忘記')
  const starred = visible.filter((c) => data['star:card:' + c.id])
  const mine = visible.filter((c) => !!data['card:' + c.id])
  const archived = filter.folder === '已隱藏' || filter.folder === '已刪除'
  const foldersByName: Record<string, StudyCard[]> = {
    全部卡片: visible,
    跨書卡片: visible.filter(isCrossBook),
    收藏: starred,
    錯題庫: wrong,
    我的卡片: mine,
    已隱藏: hidden,
    已刪除: deleted,
  }
  const pool = foldersByName[filter.folder] || visible
  const searched = pool.filter((c) => {
    if (filter.kind && c.kind !== filter.kind) return false
    if (
      filter.book &&
      !c.refs?.some((r) => bookOf(r) === filter.book) &&
      !(findStory(c.story) && bookOf(c.story) === filter.book)
    )
      return false
    if (filter.mode === modes[1] && (c.kind !== '地圖' || !locations[c.place])) return false
    if (filter.mode === modes[2] && (c.kind !== '關係' || !c.place || !findStory(c.story)?.places[c.place]))
      return false
    if (filter.place && c.place !== filter.place) return false
    if (filter.grade && gradeOf(data, c) !== filter.grade) return false
    if (filter.tag && !tags(c.tag).includes(filter.tag)) return false
    if (filter.story && c.story !== filter.story && !c.refs?.some((r) => r.split('@')[0] === filter.story))
      return false
    if (filter.star && !data['star:card:' + c.id]) return false
    if (filter.wrong && gradeOf(data, c) !== '忘記') return false
    const s = findStory(c.story)
    if (filter.chapter && (!s?.n || chapter(s.n) !== filter.chapter)) return false
    if (filter.topic && (filter.topic === 'personal' ? !!s?.n : s?.n !== Number(filter.topic))) return false
    if (filter.related && !s?.places[filter.related] && filter.related !== c.place) return false
    if (filter.pair && !s?.links.some(([a, b]) => [a, b].sort().join('・') === filter.pair)) return false
    if (
      filter.q &&
      !normalize(
        [
          c.q,
          c.a,
          c.tag,
          c.place,
          c.explanation,
          c.citation,
          s?.title,
          s?.terms.join(' '),
          s && topics[s.n - 1],
          s &&
            Object.keys(s.places)
              .map((p) => p + ' ' + (locations[p]?.[3] || ''))
              .join(' '),
          s && years(s).join(' '),
        ].join(' '),
      ).includes(normalize(filter.q))
    )
      return false
    return true
  })
  const activeIndex = Math.max(
    0,
    searched.findIndex((c) => c.id === chosen),
  )
  const card = session ? session.cards[session.index] : searched[activeIndex]
  const index = session?.index ?? activeIndex
  const total = session?.cards.length ?? searched.length
  const story = card && findStory(card.story)
  const grade = card && gradeOf(data, card)
  const flip = filter.mode === modes[3] || show
  const reverse = filter.mode === modes[2]
  const mapQuestion = card?.kind === '地圖' && !!locations[card.place]
  const answer = reverse && story ? story.title + '。' + story.summary : card?.a || ''
  const question =
    reverse && story
      ? card.place +
        '在這件事中' +
        (story.places[card.place] ? '的角色是「' + story.places[card.place] + '」' : '曾經出現') +
        '。你想到了哪一件事？'
      : card?.q
  const selectedPage =
    initialCard && chosen === initialCard
      ? Math.floor(activeIndex / pageSize)
      : Math.min(page, Math.max(0, Math.ceil(searched.length / pageSize) - 1))
  const counts = (ratings: Grade[]) => grades.map((g) => ratings.filter((r) => r === g).length)
  function top() {
    requestAnimationFrame(() => main.current?.scrollIntoView({ block: 'start' }))
  }
  function resetCard(id = '') {
    setChosen(id)
    setGuess('')
    setShow(false)
    setConfirm('')
  }
  function apply(change: Partial<Filters>) {
    setFilter((f) => ({ ...f, ...change }))
    resetCard()
    setPage(0)
    setSummary(null)
  }
  function pick(i: number, bringIntoView = false) {
    const c = searched[i]
    if (!c) return
    resetCard(c.id)
    setPage(Math.floor(i / pageSize))
    if (bringIntoView) requestAnimationFrame(() => pane.current?.scrollIntoView({ block: 'nearest' }))
  }
  function checkPersonal(fn: () => void) {
    if (!personal) {
      requirePersonal()
      return
    }
    fn()
  }
  useEffect(() => {
    setFilter(entry())
    setChosen(initialCard || '')
    setShow(!!initialCard)
    setMore(!!(initialPlace || initialStory))
    setGuess('')
    setEdit(null)
    setSession(null)
    setStats(false)
    setSummary(null)
    setPage(0)
    setConfirm('')
  }, [initialPlace, initialSearch, initialStory, initialCard])
  useEffect(() => {
    if (!personal) {
      setEdit(null)
      setConfirm('')
      setSession(null)
      setSummary(null)
    }
  }, [personal])
  useEffect(() => {
    const box = list.current
    const item = box?.querySelector('button[aria-pressed=true]')
    if (!box || !item) return
    const area = box.getBoundingClientRect(),
      rect = item.getBoundingClientRect()
    if (rect.bottom > area.bottom) box.scrollTop += rect.bottom - area.bottom
    else if (rect.top < area.top) box.scrollTop += rect.top - area.top
  }, [selectedPage, card?.id, edit, session, stats])
  function store(draft: StudyCard) {
    checkPersonal(() => {
      const duplicate = deck.find(
        (c) =>
          c.id !== draft.id &&
          c.story === draft.story &&
          c.place === draft.place &&
          normalize(c.q) === normalize(draft.q) &&
          normalize(c.a) === normalize(draft.a) &&
          [...(c.refs || [])].sort().join() === [...(draft.refs || [])].sort().join(),
      )
      if (duplicate) {
        toast('同一來源、題目與答案的卡片已在卡庫中。')
        return
      }
      const id = draft.id || stamp()
      const base = original.get(id)
      const saved = {
        ...draft,
        id,
        origin: base?.a ?? draft.origin,
        ...(base?.explanation ? { sourceVersion: base.explanation } : {}),
      }
      patch({ ['card:' + id]: saved })
      setFilter(blank())
      setChosen(id)
      setShow(true)
      setMore(false)
      setEdit(null)
      setStats(false)
      setGuess('')
      setPage(
        Math.floor(
          (draft.id
            ? Math.max(
                0,
                visible.findIndex((c) => c.id === id),
              )
            : visible.length) / pageSize,
        ),
      )
      toast('已儲存到我的卡庫')
      top()
    })
  }
  function toggleFlag(key: string, value: boolean, message: string) {
    checkPersonal(() => {
      patch({ [key]: value })
      setConfirm('')
      if (!key.startsWith('star:') || filter.folder === '收藏' || filter.star) resetCard()
      toast(message)
    })
  }
  function start() {
    if (!searched.length || archived || filter.mode === modes[3]) return
    const ordered = practiceBatch(searched, batchSize, chosen)
    setSession({ cards: ordered, index: 0, ratings: [] })
    resetCard(ordered[0].id)
    setStats(false)
    setSummary(null)
    top()
  }
  function finish(ratings: Grade[], attempted: number) {
    setSummary({ done: ratings.length, skipped: attempted - ratings.length, counts: counts(ratings) })
    setSession(null)
    resetCard()
    setPage(0)
    top()
  }
  function advance(rating?: Grade) {
    if (!session || !card) return
    if (rating && !personal) {
      requirePersonal()
      return
    }
    const ratings = rating ? [...session.ratings, rating] : session.ratings
    if (rating)
      patch({ ['rate:' + card.id]: { grade: rating, date: Date.now(), card: card.id } satisfies Answer })
    const next = session.index + 1
    if (next >= session.cards.length) {
      finish(ratings, next)
      return
    }
    setSession({ ...session, index: next, ratings })
    resetCard(session.cards[next].id)
    top()
  }
  const adv = [
    filter.book,
    filter.chapter,
    filter.topic,
    filter.story,
    filter.place,
    filter.related,
    filter.pair,
    filter.tag,
    filter.grade,
    filter.star,
    filter.wrong,
  ].filter(Boolean).length
  const tagList = unique(pool.flatMap((c) => tags(c.tag)))
  const base = card && original.get(card.id)
  const updated =
    base &&
    data['card:' + card.id] &&
    card.origin &&
    (base.a !== card.origin || (!!card.sourceVersion && card.sourceVersion !== base.explanation))
  const beginEdit = (draft: StudyCard) =>
    checkPersonal(() => {
      setEdit(draft)
      top()
    })
  const newCard = () =>
    beginEdit({
      id: '',
      kind: filter.kind || '問答',
      story: filter.story,
      place: filter.place,
      q: '',
      a: '',
      tag: filter.tag,
    })
  const star = card && !!data['star:card:' + card.id]
  const empty = (
    <div className="empty jc-empty">
      <h3>{filter.folder === '錯題庫' ? '這個範圍沒有錯題' : '目前沒有符合的卡片'}</h3>
      <p>
        {filter.folder === '錯題庫'
          ? '最近一次自評為「忘記」的卡片會出現在這裡。'
          : '可更換題型、模式或查詢條件。'}
      </p>
      <button className="btn" onClick={() => apply(blank())}>
        查看全部卡片
      </button>
    </div>
  )
  return (
    <div className="jt-cards" ref={main}>
      {edit ? (
        <Editor initial={edit} save={store} cancel={() => setEdit(null)} />
      ) : (
        <>
          <div className="jc-between jc-header">
            <h2>{session ? '練習中' : '複習中心'}</h2>
            {session ? (
              <button className="btn" onClick={() => finish(session.ratings, session.index)}>
                結束練習
              </button>
            ) : (
              <div className="jc-actions">
                <button className="btn" onClick={() => checkPersonal(onMemory)}>
                  <MapIcon size={16} />
                  記憶地圖
                </button>
                <button
                  className="btn"
                  onClick={() => {
                    if (archived) apply({ folder: '全部卡片' })
                    setStats(!stats)
                  }}
                  aria-pressed={stats}
                >
                  <ChartNoAxesColumn size={16} />
                  {stats ? '回到卡庫' : '學習統計'}
                </button>
                <button className="btn primary" onClick={newCard}>
                  <Plus size={16} />
                  新增卡片
                </button>
              </div>
            )}
          </div>
          {summary && (
            <div role="status" className="jc-between jc-summary">
              <div>
                <b>本次練習已結束</b>　已評 {summary.done} 張，跳過 {summary.skipped} 張
                <div className="jc-actions">
                  {grades.map((g, i) => (
                    <span key={g}>
                      {mark(g)} {summary.counts[i]}
                    </span>
                  ))}
                </div>
              </div>
              <button className="btn" aria-label="關閉本次統計" onClick={() => setSummary(null)}>
                <X size={15} />
              </button>
            </div>
          )}
          {!session && (
            <>
              <div className="jc-tabs" aria-label="分類">
                {folders.map((f) => (
                  <button
                    key={f}
                    aria-pressed={filter.folder === f}
                    onClick={() => {
                      const archive = f === '已隱藏' || f === '已刪除'
                      apply(archive ? { folder: f, mode: modes[0] } : { folder: f })
                      if (archive) setStats(false)
                    }}
                  >
                    {f} <small>{foldersByName[f].length}</small>
                  </button>
                ))}
              </div>
              <div className="jc-controls">
                <label className="jc-search">
                  <Search size={17} />
                  <input
                    type="search"
                    aria-label="查卡"
                    placeholder="搜尋題目、答案、地點或標籤"
                    value={filter.q}
                    onChange={(e) => apply({ q: e.target.value })}
                  />
                </label>
                {selectField(
                  '題型',
                  filter.kind,
                  cardKinds,
                  (kind) =>
                    apply({
                      kind,
                      mode:
                        kind &&
                        ((filter.mode === modes[1] && kind !== '地圖') ||
                          (filter.mode === modes[2] && kind !== '關係'))
                          ? modes[0]
                          : filter.mode,
                    }),
                  '全部題型',
                )}
                <button className="btn" aria-expanded={more} onClick={() => setMore(!more)}>
                  <Filter size={15} />
                  {more ? '收起篩選' : '更多篩選'} {adv || ''}
                </button>
                {(adv > 0 || filter.kind || filter.q || filter.mode !== modes[0]) && (
                  <button className="jc-link" onClick={() => apply({ ...blank(), folder: filter.folder })}>
                    清除條件
                  </button>
                )}
              </div>
              {more && (
                <div className="jc-fields jc-filters">
                  {selectField('來源書籍', filter.book, Object.entries(titles), (book) => apply({ book }))}
                  {selectField('篇章', filter.chapter, categories.slice(1), (chapter) => apply({ chapter }))}
                  {selectField(
                    '原書議題',
                    filter.topic,
                    [
                      ...topics.map((t, i) => [String(i + 1), num(i + 1) + ' ' + t]),
                      ['personal', '無原書議題'],
                    ],
                    (topic) => apply({ topic }),
                  )}
                  {selectField(
                    '來源事件',
                    filter.story,
                    stories.map((s) => [s.id, s.title]),
                    (story) => apply({ story }),
                  )}
                  {selectField('地點考點', filter.place, placeNames, (place) => apply({ place }))}
                  {selectField('關聯國家或地區', filter.related, placeNames, (related) => apply({ related }))}
                  {selectField('兩地關係', filter.pair, pairs, (pair) => apply({ pair }))}
                  {selectField('標籤', filter.tag, tagList, (tag) => apply({ tag }))}
                  {selectField('最近自評', filter.grade, [...grades], (grade) => apply({ grade }))}
                  <div className="jc-actions">
                    <label>
                      <input
                        type="checkbox"
                        checked={filter.star}
                        onChange={(e) => apply({ star: e.target.checked })}
                      />
                      只看收藏
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={filter.wrong}
                        onChange={(e) => apply({ wrong: e.target.checked })}
                      />
                      只看錯題
                    </label>
                  </div>
                </div>
              )}
              {!stats && !archived && (
                <div className="jc-between jc-ribbon">
                  <div className="jc-modes" aria-label="複習模式">
                    {modes.map((m) => (
                      <button
                        key={m}
                        aria-pressed={filter.mode === m}
                        onClick={() =>
                          apply({ mode: m, kind: m === modes[1] || m === modes[2] ? '' : filter.kind })
                        }
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                  <div className="jc-actions jc-session-options">
                    <b>共 {searched.length} 張</b>
                    {filter.mode !== modes[3] && (
                      <>
                        <label>
                          每次
                          <select
                            aria-label="每次練習張數"
                            value={batchSize}
                            onChange={(e) => setBatchSize(+e.target.value)}
                          >
                            {practiceSizes.map((n) => (
                              <option key={n} value={n}>
                                {n} 張
                              </option>
                            ))}
                          </select>
                        </label>
                        <button className="btn primary" disabled={!searched.length} onClick={start}>
                          開始練習
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}
              {!stats && !archived && filter.mode !== modes[3] && searched.length > 0 && (
                <p className="jc-small jc-batch-note">
                  本次練習 {Math.min(batchSize, searched.length)} 張。
                  {searched.length > batchSize
                    ? '依目前篩選交替抽取不同事件、題型與書籍。'
                    : '符合條件的卡片會各出現一次。'}
                </p>
              )}
              {archived && <p className="jc-small">{searched.length} 張 · 不列入練習和統計，可逐張還原。</p>}
            </>
          )}
          {stats ? (
            <Stats
              cards={searched}
              data={data}
              toMistakes={(topic) => {
                apply({ folder: '錯題庫', topic })
                setStats(false)
                setMore(true)
              }}
            />
          ) : !card ? (
            empty
          ) : (
            <div className={'jc-layout' + (session ? ' jc-solo' : '')}>
              {!session && (
                <div className="jc-list">
                  <div className="jc-between">
                    <b>卡片索引</b>
                    <span className="jc-small">
                      {selectedPage * pageSize + 1}–{Math.min((selectedPage + 1) * pageSize, total)} / {total}
                    </span>
                  </div>
                  <div className="jc-items" ref={list} key={selectedPage}>
                    {searched.slice(selectedPage * pageSize, (selectedPage + 1) * pageSize).map((c, i) => (
                      <button
                        key={c.id}
                        aria-pressed={card.id === c.id}
                        onClick={() => pick(selectedPage * pageSize + i, true)}
                      >
                        <span className="jc-small">
                          {c.kind}　{mark(gradeOf(data, c))}
                          {!!data['star:card:' + c.id] && <Star size={13} fill="currentColor" />}
                        </span>
                        <span>
                          {countries(
                            reverse
                              ? c.place + ' · ' + (findStory(c.story)?.places[c.place] || '事件回想')
                              : c.q,
                          )}
                        </span>
                      </button>
                    ))}
                  </div>
                  {total > pageSize && (
                    <div className="jc-between jc-pagination">
                      <button
                        className="btn"
                        disabled={!selectedPage}
                        onClick={() => pick((selectedPage - 1) * pageSize)}
                      >
                        上一頁
                      </button>
                      <small>
                        {selectedPage + 1} / {Math.ceil(total / pageSize)}
                      </small>
                      <button
                        className="btn"
                        disabled={(selectedPage + 1) * pageSize >= total}
                        onClick={() => pick((selectedPage + 1) * pageSize)}
                      >
                        下一頁
                      </button>
                    </div>
                  )}
                </div>
              )}
              <div className="jc-detail" ref={pane}>
                <article className="jc-paper">
                  <div className="jc-between">
                    <div className="jc-actions">
                      <span className="jc-type">
                        {reverse ? '事件回想' : (isCrossBook(card) ? '跨書 · ' : '') + card.kind}
                      </span>
                      <span className="jc-small">
                        {index + 1} / {total}
                      </span>
                      {mark(grade)}
                    </div>
                    {!archived && (
                      <button
                        className="jc-link"
                        aria-pressed={star}
                        onClick={() =>
                          toggleFlag('star:card:' + card.id, !star, star ? '已取消收藏' : '已收藏卡片')
                        }
                      >
                        <Star size={18} fill={star ? 'currentColor' : 'none'} />
                        {star ? '已收藏' : '收藏'}
                      </button>
                    )}
                  </div>
                  {session && <progress max={total} value={index + 1} aria-label="本次練習進度" />}
                  <h3>{countries(question)}</h3>
                  {mapQuestion && (
                    <div className="jc-blind">
                      <div className="jc-map">
                        <AtlasMap
                          key={card.id}
                          places={locations}
                          visible={placeNames}
                          center={guess}
                          selected=""
                          links={[]}
                          onPlace={(name) => {
                            if (!flip) setGuess(name)
                          }}
                          onStory={() => {}}
                          blind
                          focus={flip ? card.place : ''}
                        />
                      </div>
                      {!flip && (
                        <div className="jc-between">
                          <label>
                            地名清單
                            <select
                              aria-label="從地名清單選擇位置"
                              value={guess}
                              onChange={(e) => setGuess(e.target.value)}
                            >
                              <option value="">在圖上點選或改用清單</option>
                              {placeNames.map((name) => (
                                <option key={name}>{name}</option>
                              ))}
                            </select>
                          </label>
                          {guess && (
                            <button className="jc-link" onClick={() => setGuess('')}>
                              重新選擇
                            </button>
                          )}
                        </div>
                      )}
                      {flip && guess && (
                        <p className="jc-small">
                          你選擇了{countries(guess)}，
                          {guess === card.place ? '與答案相符。' : countries('正確位置是' + card.place + '。')}
                        </p>
                      )}
                    </div>
                  )}
                  {flip && (
                    <div className="jc-reveal" aria-live="polite">
                      <b className="jc-small">答案</b>
                      {answerBody(card, answer, rich)}
                      {card.explanation && <p className="jc-explanation">{rich(card.explanation)}</p>}
                      {story && !reverse && story.summary !== answer && (
                        <details>
                          <summary>事件說明</summary>
                          <p>{rich(story.summary)}</p>
                        </details>
                      )}
                      {story && !card.refs?.length && (
                        <button className="jc-source" onClick={() => openStory(story.id)}>
                          <BookOpen size={16} />
                          {countries(story.title)} · {countries(source(story))}
                        </button>
                      )}
                      {card.refs?.map((id) => (
                        <button key={id} className="jc-source" onClick={() => openSource(id)}>
                          <BookOpen size={16} />
                          {countries(labelFor(id))}
                        </button>
                      ))}
                      {card.citation && !card.refs?.length && (!story || card.citation !== source(story)) && (
                        <p className="jc-small">{countries(card.citation)}</p>
                      )}
                      {card.tag && (
                        <p className="jc-small">
                          {countries(
                            tags(card.tag)
                              .map((t) => '#' + t)
                              .join('　'),
                          )}
                        </p>
                      )}
                    </div>
                  )}
                  {session && flip ? (
                    <div className="jc-rating">
                      <b>這張卡記得如何？</b>
                      <div>
                        {grades.map((g, i) => (
                          <button type="button" key={g} data-rating={g} onClick={() => advance(g)}>
                            {symbols[i]} {g}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    filter.mode !== modes[3] && (
                      <button className="btn primary jc-flip" onClick={() => setShow(!show)}>
                        {show ? '回到題目' : mapQuestion ? '揭曉位置與答案' : '查看答案'}
                      </button>
                    )
                  )}
                  <div className="jc-between jc-next">
                    {session ? (
                      <>
                        <span className="jc-small">本次已評 {session.ratings.length} 張</span>
                        <button className="btn" onClick={() => advance()}>
                          跳過，不計分
                        </button>
                      </>
                    ) : (
                      <>
                        <button className="btn" disabled={!index} onClick={() => pick(index - 1)}>
                          <ChevronLeft size={16} />
                          上一張
                        </button>
                        <span className="jc-small">查卡不計分</span>
                        <button className="btn" disabled={index + 1 >= total} onClick={() => pick(index + 1)}>
                          下一張
                          <ChevronRight size={16} />
                        </button>
                      </>
                    )}
                  </div>
                </article>
                {!session && (
                  <>
                    {!!updated && (
                      <div className="jc-summary">
                        <p>原書整理有更新。你的修改仍保留，可在編輯時對照原版。</p>
                      </div>
                    )}
                    <div className="jc-actions jc-card-tools">
                      {archived ? (
                        <button
                          className="btn"
                          onClick={() =>
                            toggleFlag(
                              (filter.folder === '已隱藏' ? 'hide:' : 'delete:') + card.id,
                              false,
                              '已還原卡片',
                            )
                          }
                        >
                          <RotateCcw size={15} />
                          還原卡片
                        </button>
                      ) : (
                        <>
                          <button className="btn" onClick={() => beginEdit(card)}>
                            <Pencil size={15} />
                            編輯
                          </button>
                          <button className="btn" onClick={() => beginEdit({ ...card, id: '' })}>
                            <Copy size={15} />
                            複製
                          </button>
                          <button
                            className="btn"
                            onClick={() => toggleFlag('hide:' + card.id, true, '已隱藏，可在已隱藏中還原')}
                          >
                            <EyeOff size={15} />
                            隱藏
                          </button>
                          <button
                            className="btn jc-red"
                            onClick={() => checkPersonal(() => setConfirm(card.id))}
                          >
                            <Trash2 size={15} />
                            刪除
                          </button>
                        </>
                      )}
                    </div>
                    {confirm === card.id && (
                      <div className="jc-summary" role="alert">
                        <p>從個人卡庫刪除這張卡？你可以到「已刪除」還原。</p>
                        <div className="jc-actions">
                          <button
                            className="btn jc-red"
                            onClick={() => toggleFlag('delete:' + card.id, true, '卡片已移至已刪除')}
                          >
                            確認刪除
                          </button>
                          <button className="btn" onClick={() => setConfirm('')}>
                            取消
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
