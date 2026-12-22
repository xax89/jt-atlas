import { Fragment, useRef, useState } from 'react'
import { ArrowUpRight, Download, FilePlus2, X } from 'lucide-react'
import editions from './editions.json'
import { findStory, normalize, num, period, source, stories } from './model'
import { countries } from './CountryText'
import { bilingual } from './glossary'

type Entry = {
  eventId: string
  period: string
  summary: string
  viewpoint: string
  source: string
  terms?: string[]
}
type Edition = {
  id: string
  title: string
  edition: string
  published: string
  events: Entry[]
}

const original: Edition = {
  id: 'world-2020',
  title: '圖解簡明世界局勢',
  edition: '2020 年版',
  published: '2020 年 12 月 5 日（版權頁初版一刷）',
  events: stories.map((s) => ({
    eventId: s.id,
    period: period(s),
    summary: s.summary,
    viewpoint: s.detail,
    source: source(s),
    terms: s.terms,
  })),
}
const name = (book: Edition) => '《' + book.title + '》' + book.edition
const signature = (book: Edition) => normalize(name(book)).replace(/[《》]/g, '')
const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
function text(obj: Record<string, unknown>, field: string, location: string) {
  const value = obj[field]
  if (typeof value !== 'string' || !value.trim()) throw Error(location + ' 的 ' + field + ' 必須填寫文字。')
  return value.trim()
}

// Shared by the bundled registry and read-only local files. No event matching
// by headline, geography or date: only an explicit stable eventId is accepted.
function decode(raw: unknown, existing: Edition[]) {
  const input: unknown[] = Array.isArray(raw) ? raw : [raw]
  if (!input.length) throw Error('檔案中沒有書籍。')
  const knownIds = new Set(existing.map((book) => book.id))
  const knownBooks = new Set(existing.map(signature))
  return input.map((item, i) => {
    const where = '第 ' + (i + 1) + ' 份書目'
    if (!record(item)) throw Error(where + ' 格式不正確。')
    const meta = (field: string) => text(item, field, where)
    const id = meta('id')
    const title = meta('title')
    const edition = meta('edition')
    const published = meta('published')
    const book: Edition = { id, title, edition, published, events: [] }
    if (knownBooks.has(signature(book))) {
      throw Error(name(book) + ' 已收錄。同一本書的同一版無法作為第二份來源。')
    }
    if (knownIds.has(id)) throw Error(where + ' 的 id 已使用，請為不同版本設定不同的 id。')
    if (!Array.isArray(item.events) || !item.events.length) throw Error(where + ' 缺少 events 事件清單。')
    const included = new Set<string>()
    book.events = item.events.map((entry, j) => {
      const section = where + '第 ' + (j + 1) + ' 筆事件'
      if (!record(entry)) throw Error(section + ' 格式不正確。')
      const value = (field: string) => text(entry, field, section)
      const eventId = value('eventId')
      if (!findStory(eventId))
        throw Error(section + ' 的 eventId「' + eventId + '」找不到對應事件，請查閱範本。')
      if (included.has(eventId)) throw Error(section + ' 的 eventId 重複，請合併同一事件的資料。')
      included.add(eventId)
      const terms = entry.terms
      if (
        terms !== undefined &&
        (!Array.isArray(terms) || !terms.every((t) => typeof t === 'string' && t.trim()))
      ) {
        throw Error(section + ' 的 terms 必須是由文字組成的陣列。')
      }
      return {
        eventId,
        period: value('period'),
        summary: value('summary'),
        viewpoint: value('viewpoint'),
        source: value('source'),
        terms: terms ? Array.from(new Set(terms.map((t) => t.trim()))) : undefined,
      }
    })
    knownIds.add(id)
    knownBooks.add(signature(book))
    return book
  })
}
const library = editions.length ? [original, ...decode(editions, [original])] : [original]

function template() {
  const file = new Blob([JSON.stringify([original], null, 2)], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file)
  a.download = 'JT-Atlas-world-2020.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}

function paragraph(text: string, compared?: string) {
  if (!compared || normalize(text) === normalize(compared)) return countries(text)
  const segments = text.match(/[^。！？\n]+[。！？]?|[。！？\n]/g) || []
  const reference = normalize(compared)
  return segments.map((s, i) =>
    reference.includes(normalize(s)) ? (
      <Fragment key={i}>{countries(s)}</Fragment>
    ) : (
      <mark key={i}>{countries(s)}</mark>
    ),
  )
}

const css = [
  '.atlas-pop:has(.ja-compare.dual){width:min(970px,94vw)}',
  '.ja-compare{container:compare/inline-size;min-width:0;overflow-wrap:anywhere}',
  '.ja-compare .field{display:block;margin:5px 0 10px;max-width:100%;text-overflow:ellipsis}',
  '.ja-compare .ja-line{display:grid;gap:16px;grid-template-columns:minmax(0,1fr)}',
  '.ja-compare.dual .ja-line{grid-template-columns:repeat(2,minmax(0,1fr))}',
  '.ja-compare .ja-line>*{min-width:0}',
  '.ja-compare .ja-pair-text{background:#fffdf6;border-top:2px solid #72978a;padding:13px 16px;line-height:1.85;white-space:pre-line}',
  '.ja-compare .ja-pair-text+.ja-pair-text{border-color:#b5724c}',
  '.ja-compare .ja-switch{display:none}',
  '.ja-compare .ja-file{padding:14px 0;margin-top:16px;border-block:1px solid var(--line)}',
  '.ja-compare .ja-source{font-size:.92rem;line-height:1.6;margin-bottom:12px}',
  '.ja-compare summary{cursor:pointer;color:var(--green);font-weight:600}',
  '.ja-compare [role=alert]{color:var(--rust)}',
  '.ja-compare .ja-line small{display:block;margin-bottom:3px}',
  '@container compare (max-width:600px){',
  '.ja-compare.dual .ja-line{grid-template-columns:minmax(0,1fr);gap:4px}',
  '.ja-compare .ja-switch{display:flex;margin:15px 0 0}',
  '.ja-compare[data-side="A"] .ja-align>:nth-child(2),.ja-compare[data-side="B"] .ja-align>:first-child{display:none}',
  '.ja-compare .ja-pair-text{padding:10px 12px}',
  '}',
].join('\n')

export default function Compare({ initial, openStory }: { initial: string; openStory: (id: string) => void }) {
  const [event, setEvent] = useState(findStory(initial)?.id || stories[0].id)
  const [local, setLocal] = useState<Edition[]>([])
  const [left, setLeft] = useState(original.id)
  const [right, setRight] = useState('')
  const [side, setSide] = useState<'A' | 'B'>('A')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const all = [...library, ...local]
  const covered = new Set(all.slice(1).flatMap((book) => book.events.map((t) => t.eventId)))
  const matches = all.flatMap((book) => {
    const entry = book.events.find((t) => t.eventId === event)
    return entry ? [{ book, entry }] : []
  })
  const a = matches.find((m) => m.book.id === left) || matches[0]
  const b = matches.find((m) => m.book.id === right && m !== a) || matches.find((m) => m !== a)
  const books = b ? [a, b] : [a]
  const current = findStory(event)!
  const fields = [
    ['period', '書中提及的年代'],
    ['summary', '事件摘要'],
    ['viewpoint', '觀點與解讀'],
    ['source', '來源定位'],
  ] as const
  const differing =
    b &&
    fields
      .filter(([field]) => field !== 'source' && normalize(a.entry[field]) !== normalize(b.entry[field]))
      .map(([, label]) => label)
  const bookName = (e: Edition) => name(e) + (local.includes(e) ? ' · 本機' : '')

  async function load(file: File) {
    setLoading(true)
    setError('')
    try {
      const incoming = decode(JSON.parse((await file.text()).replace(/^\uFEFF/, '')), library)
      const target = incoming.find((e) => e.events.some((r) => r.eventId === event)) || incoming[0]
      const match = target.events.find((r) => r.eventId === event) || target.events[0]
      setLocal(incoming)
      setLeft(original.id)
      setRight(target.id)
      setSide('A')
      setEvent(match.eventId)
    } catch (e) {
      setError(
        e instanceof Error && !(e instanceof SyntaxError) ? e.message : '無法讀取 JSON，請依範本檢查格式。',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={'ja-compare' + (b ? ' dual' : '')} data-side={b ? side : 'A'}>
      <style>{css}</style>
      <label className="eyebrow">
        對讀事件
        <select
          className="field"
          value={event}
          onChange={(e) => {
            setEvent(e.target.value)
            setSide('A')
          }}
        >
          {stories.map((s) => (
            <option value={s.id} key={s.id}>
              {num(s.n)}　{s.title}
              {covered.has(s.id) ? ' · 可對讀' : ''}
            </option>
          ))}
        </select>
      </label>
      <div className="row between">
        <small>事件代號　{current.id}</small>
        <button className="text-btn" onClick={() => openStory(event)}>
          回到地圖閱讀
          <ArrowUpRight />
        </button>
      </div>
      {!b && (
        <div role="status">
          <h2>{countries(name(original))}</h2>
          <p>
            {all.length === 1
              ? '目前只有這本書的 2020 年版。也可到「跨書對讀」比較不同作品。'
              : '這件事目前只有一份來源。請改選標有「可對讀」的事件。'}
          </p>
        </div>
      )}

      <section className="ja-file">
        <input
          hidden
          ref={input}
          type="file"
          accept="application/json,.json"
          onChange={(e) => {
            const file = e.currentTarget.files?.[0]
            if (file) void load(file)
            e.currentTarget.value = ''
          }}
        />
        <div className="row">
          <button className="btn primary" disabled={loading} onClick={() => input.current?.click()}>
            <FilePlus2 />
            {loading ? '讀取中' : local.length ? '更換本機 JSON' : '開啟本機 JSON'}
          </button>
          <button className="btn" onClick={template}>
            <Download />
            下載本書範本
          </button>
          {local.length > 0 && (
            <button
              className="text-btn"
              onClick={() => {
                setLocal([])
                setLeft(original.id)
                setRight('')
                setSide('A')
                setError('')
              }}
            >
              <X />
              移除預覽
            </button>
          )}
        </div>
        <p className="muted">僅在此視窗預覽你選的公開改寫內容。檔案不會上傳或儲存，關閉視窗即移除。</p>
        {local.length > 0 && (
          <p className="muted" role="status">
            本機預覽共 {local.length} 個版本，{covered.size} 件事件可對讀。本機來源由你提供，未經網站核對。
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        <details>
          <summary>如何準備另一個版本</summary>
          <p className="muted">
            範本取自目前收錄的 2020 年版。加入其他真實來源時，請更換版本代號 id、書名 title、版次 edition
            及出版年月 published。
          </p>
          <p className="muted">
            在 events 只保留新來源涵蓋的事件，沿用相同的 eventId，逐筆填寫年代 period、改寫摘要 summary、觀點
            viewpoint、可核對的章節或頁碼 source。可選填術語陣列 terms。支援單一書目或書目陣列。
          </p>
        </details>
      </section>

      {b && (
        <>
          <h3>選擇兩份來源</h3>
          <div className="ja-line">
            {books.map(({ book }, i) => (
              <label key={i}>
                來源 {i ? 'B' : 'A'}
                <select
                  className="field"
                  value={book.id}
                  onChange={(e) => {
                    const id = e.target.value
                    if (i === 0) {
                      setLeft(id)
                      setRight(id === b.book.id ? a.book.id : b.book.id)
                    } else {
                      setRight(id)
                      setLeft(id === a.book.id ? b.book.id : a.book.id)
                    }
                    setSide(i ? 'B' : 'A')
                  }}
                >
                  {matches.map((m) => (
                    <option key={m.book.id} value={m.book.id}>
                      {bookName(m.book)}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <p className="muted">
            {differing?.length
              ? differing.join('、') +
                '的文字有差異。黃底標示另一份資料未出現的句子，措辭不同也可能表達相同觀點。'
              : '兩份資料所列年代、摘要與觀點文字相同。'}
          </p>
          <div className="row ja-switch" role="group" aria-label="切換閱讀來源">
            {(['A', 'B'] as const).map((t) => (
              <button className="btn" key={t} aria-pressed={side === t} onClick={() => setSide(t)}>
                讀來源 {t}
              </button>
            ))}
          </div>
        </>
      )}
      <h3>出版時間</h3>
      <div className="ja-line ja-align">
        {books.map(({ book }, i) => (
          <div className="ja-pair-text" key={book.id}>
            <small>
              {b ? (i ? 'B　' : 'A　') : ''}
              {countries(bookName(book))}
            </small>
            {countries(book.published)}
          </div>
        ))}
      </div>
      {fields.map(([field, label]) => (
        <section key={field}>
          <h3>{label}</h3>
          <div className="ja-line ja-align">
            {books.map(({ book, entry }, i) => (
              <div className="ja-pair-text" key={book.id}>
                {b && (
                  <small>
                    {i ? 'B' : 'A'}　{countries(book.edition)}
                  </small>
                )}
                {field === 'source'
                  ? countries(entry.source)
                  : paragraph(entry[field], books[1 - i]?.entry[field])}
              </div>
            ))}
          </div>
        </section>
      ))}
      {b && a.entry.terms && b.entry.terms && (
        <section>
          <h3>各自列出的詞條</h3>
          <div className="ja-line ja-align">
            {books.map(({ book, entry }, i) => {
              const other = new Set(books[1 - i].entry.terms!.map(normalize))
              const terms = entry.terms!.filter((t) => !other.has(normalize(t)))
              return (
                <div key={book.id} className="ja-pair-text">
                  <small>只在 {i ? 'B' : 'A'} 的詞條清單中</small>
                  {countries(terms.map(bilingual).join('、') || '無')}
                </div>
              )
            })}
          </div>
        </section>
      )}
    </div>
  )
}
