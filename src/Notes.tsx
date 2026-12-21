import { hasDetails, isName } from './GlossaryText'
import { bilingual, glossParts } from './glossary'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  BookOpen,
  Download,
  FilePenLine,
  Link2,
  NotebookPen,
  Plus,
  Search,
  Table2,
  Trash2,
  Upload,
} from 'lucide-react'
import DOMPurify from 'dompurify'
import { Marked } from 'marked'
import { countryParts } from './countryParts'
import { countries } from './CountryText'
import { findStory, normalize, notesOf, num, source, stamp, allStories as stories, unique } from './model'
import type { Doc, Note } from './model'
import './Notes.css'

type Props = {
  data: Doc
  patch: (changes: Doc) => void
  openStory: (id: string) => void
  term: (name: string) => void
  initialId: string
  initialStory: string
  toast: (message: string) => void
  onCard: (text: string, story: string) => void
}

const blocks = ['一句話重點', '背景', '角色', '時間線', '原因', '結果', '比較', '延伸閱讀', '來源與回鏈']
import { labelFor, entries } from './shelf'
const titleOf = (n: Note) => n.title.trim() || '未命名筆記'
const escapeHtml = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const wikiLink = /\[\[(術語|人物|機構|事件|筆記)\/([^\]\r\n]+)\]\]/g
const incoming = (note: Note, all: Note[]) =>
  all.filter((n) => n.id !== note.id && n.body.includes('[[筆記/' + note.id + ']]'))

function destination(kind: string, key: string, all: Note[]) {
  if (kind === '事件') return findStory(key)?.title
  if (kind === '筆記') {
    const other = all.find((n) => n.id === key)
    return other && titleOf(other)
  }
  return key
}

function missing(note: Note, all: Note[]) {
  const links = [...note.body.matchAll(wikiLink)]
    .filter(([, kind, key]) => !destination(kind, key, all))
    .map((m) => m[0])
  if (note.story && !findStory(note.story)) links.push('主事件 ' + note.story)
  return unique(links)
}

// Markdown can put a hand-written flag just outside an inline style or link.
function adjacentText(node: Node, side: 'previousSibling' | 'nextSibling') {
  while (!node[side] && node.parentElement?.matches('strong,em,mark,a,button,del')) {
    node = node.parentElement
  }
  return node[side]?.textContent?.trim() || ''
}

// Decorate only text in the sanitized preview. Keep the Markdown, wiki keys,
// URLs and text selected for a new card intact.
function decorateCountries(root: Element) {
  const doc = root.ownerDocument
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const nodes: Text[] = []
  while (walker.nextNode()) nodes.push(walker.currentNode as Text)
  for (const node of nodes) {
    const parent = node.parentElement
    if (!parent || parent.closest('pre,code')) continue
    const link = parent.closest('a')
    if (link && /^(?:https?:\/\/|www\.)/i.test(link.textContent || '')) continue
    const parts = countryParts(node.data)
    if (!parts.some((part) => part.flag !== undefined)) continue
    const fragment = doc.createDocumentFragment()
    parts.forEach(({ text, flag }, index) => {
      if (flag === undefined) return fragment.append(text)
      const name = doc.createElement('strong')
      name.className = 'country-name'
      if (
        flag &&
        !(index === 0 && adjacentText(node, 'previousSibling').endsWith(flag)) &&
        !(index === parts.length - 1 && adjacentText(node, 'nextSibling').startsWith(flag))
      ) {
        const icon = doc.createElement('span')
        icon.className = 'country-flag'
        icon.setAttribute('aria-hidden', 'true')
        icon.dataset.flag = flag
        name.append(icon)
      }
      name.append(text)
      fragment.append(name)
    })
    node.replaceWith(fragment)
  }
}

// Work on sanitized text nodes so note identifiers, links, code and stored Markdown keep their meaning.
function decorateGlossary(root: Element) {
  const doc = root.ownerDocument
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const nodes: Text[] = []
  while (walker.nextNode()) nodes.push(walker.currentNode as Text)
  const seen = new Map<Element, Set<string>>()
  for (const node of nodes) {
    const parent = node.parentElement
    if (!parent || parent.closest('a,button,code,pre,del,mark,[data-kind]')) continue
    const block = parent.closest('p,li,td,th,blockquote,h1,h2,h3,h4,h5,h6') || parent
    const names = seen.get(block) || new Set<string>()
    seen.set(block, names)
    const parts = glossParts(node.data, names)
    if (!parts.some((p) => p.term)) continue
    const fragment = doc.createDocumentFragment()
    for (const part of parts) {
      if (!part.term) {
        fragment.append(part.text)
        continue
      }
      const addTranslation = () => {
        if (!part.original) return
        const annotation = doc.createElement('span')
        annotation.className = 'gloss-original'
        annotation.textContent = '（' + part.original + '）'
        fragment.append(annotation)
      }
      if (!hasDetails(part.term)) {
        const label = doc.createElement('strong')
        label.dataset.kind = isName(part.term) ? '專名' : '術語'
        label.textContent = part.text
        fragment.append(label)
        addTranslation()
        continue
      }
      const button = doc.createElement('button')
      button.type = 'button'
      button.dataset.kind = isName(part.term) ? '專名' : '術語'
      button.dataset.key = part.term
      button.textContent = part.text
      fragment.append(button)
      addTranslation()
    }
    node.replaceWith(fragment)
  }
}

// Use inline tokens so literal syntax inside code blocks stays untouched.
function renderMarkdown(text: string, all: Note[]) {
  const parser = new Marked({
    gfm: true,
    breaks: true,
    renderer: {
      html({ text }) {
        return escapeHtml(text)
      },
      image({ text }) {
        return escapeHtml(text)
      },
      link({ href, tokens }) {
        const label = this.parser.parseInline(tokens)
        if (!/^https?:\/\//i.test(href)) return label
        return '<a rel="noopener noreferrer" target="_blank" href="' + escapeHtml(href) + '">' + label + '</a>'
      },
    },
    extensions: [
      {
        name: 'atlas',
        level: 'inline',
        start: (src) => src.search(/==|\[\[/),
        tokenizer(src) {
          const m = /^(?:==([^=\n][^\n]*?)==|\[\[(術語|人物|機構|事件|筆記)\/([^\]\r\n]+)\]\])/.exec(src)
          if (m) return { type: 'atlas', raw: m[0], mark: m[1], kind: m[2], key: m[3] }
        },
        renderer(token) {
          if (token.mark) return '<mark>' + escapeHtml(token.mark) + '</mark>'
          const label = destination(token.kind, token.key, all)
          if (!label) return '<del>' + escapeHtml(token.raw) + '</del>'
          if (token.kind !== '事件' && token.kind !== '筆記' && !hasDetails(token.key))
            return '<strong data-kind="' + token.kind + '">' + escapeHtml(bilingual(label)) + '</strong>'
          return (
            '<button type="button" data-kind="' +
            token.kind +
            '" data-key="' +
            escapeHtml(token.key) +
            '">' +
            escapeHtml(token.kind === '事件' || token.kind === '筆記' ? label : bilingual(label)) +
            '</button>'
          )
        },
      },
    ],
  })
  const html = parser.parse(text, { async: false })
  const body = DOMPurify.sanitize(html, {
    RETURN_DOM: true,
    ALLOWED_TAGS: [
      'h1',
      'h2',
      'h3',
      'h4',
      'h5',
      'h6',
      'a',
      'table',
      'thead',
      'tbody',
      'tr',
      'td',
      'th',
      'hr',
      'strong',
      'em',
      'mark',
      'del',
      'ul',
      'ol',
      'li',
      'blockquote',
      'p',
      'code',
      'pre',
      'br',
      'button',
    ],
    ALLOWED_ATTR: ['href', 'rel', 'target', 'data-key', 'data-kind', 'type', 'start'],
    ALLOW_DATA_ATTR: false,
  })
  if (!body) return ''
  decorateGlossary(body)
  decorateCountries(body)
  return body.innerHTML
}

type Follow = (kind: string, key: string) => void
function Preview({ note, all, follow }: { note: Note; all: Note[]; follow?: Follow }) {
  const html = useMemo(() => {
    try {
      return renderMarkdown(note.body, all)
    } catch {
      return '<p>無法預覽這段 Markdown，請檢查格式。</p>'
    }
  }, [note.body, all])
  const unresolved = missing(note, all)
  return (
    <>
      <div
        className="jn-md"
        onClick={(event) => {
          const btn = (event.target as Element).closest('button')
          if (!follow) {
            event.preventDefault()
            return
          }
          if (btn?.dataset.kind && btn.dataset.key) follow(btn.dataset.kind, btn.dataset.key)
        }}
        dangerouslySetInnerHTML={{ __html: html }}
      />
      {unresolved.length > 0 && (
        <p className="jn-warn">找不到連結目標，請重新指定或修改標記。{unresolved.join('、')}</p>
      )}
    </>
  )
}

// Markdown is readable on its own. The hidden header preserves stable note IDs
// and the original body, so importing a bundle can reconnect its links.
function exportMarkdown(batch: Note[], all: Note[], plain: boolean) {
  const documents = batch.map((n) => {
    const story = findStory(n.story)
    const refs = incoming(n, all).map(titleOf)
    const header = [
      '# ' + titleOf(n),
      story
        ? '> ' + (story.n ? '《圖解簡明世界局勢》' : '') + source(story) + ' · ' + story.title
        : n.story && '> 事件 ' + n.story,
      n.tag && '> 標籤　' + n.tag,
      refs.length && '> 回鏈　' + refs.join('、'),
    ]
      .filter(Boolean)
      .join('\n\n')
    if (plain) {
      const body = n.body
        .replace(wikiLink, (s, kind, key) => {
          const label = destination(kind, key, all)
          return label ? '**' + (kind === '事件' || kind === '筆記' ? label : bilingual(label)) + '**' : s
        })
        .replace(/==(.+?)==/g, '**$1**')
      return header + '\n\n' + body
    }
    const meta = encodeURIComponent(
      JSON.stringify({ id: n.id, story: n.story, title: n.title, tag: n.tag }),
    ).replaceAll('-', '%2D')
    return '<!-- jt-atlas-note ' + meta + ' -->\n' + header + '\n\n<!-- jt-body -->\n' + n.body
  })
  const content = documents.join(plain ? '\n\n---\n\n' : '\n\n')
  const href = URL.createObjectURL(new Blob([content], { type: 'text/markdown;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = href
  link.download =
    (batch.length === 1 ? titleOf(batch[0]) : 'JT Atlas 我的筆記').replace(/[\\/:*?"<>|]/g, '_').slice(0, 80) +
    '.md'
  link.click()
  setTimeout(() => URL.revokeObjectURL(href), 30000)
}

async function readMarkdown(file: File): Promise<Note[]> {
  const content = (await file.text()).replace(/\r\n?/g, '\n')
  if (!content.trim()) throw Error('檔案沒有內容。')
  if (!content.startsWith('<!-- jt-atlas-note ')) {
    const title = /^#\s+(.+)$/m.exec(content)?.[1] || file.name.replace(/\.(md|markdown|txt)$/i, '')
    return [{ id: stamp(), title, story: '', tag: '', body: content }]
  }
  return content.split(/\n\n(?=<!-- jt-atlas-note )/).map((section) => {
    const meta = /^<!-- jt-atlas-note (\S+) -->/.exec(section)
    const delimiter = '\n<!-- jt-body -->\n'
    const pos = section.indexOf(delimiter)
    if (!meta || pos < 0) throw Error('筆記標頭不完整，請檢查 Markdown。')
    const { id, title, story, tag } = JSON.parse(decodeURIComponent(meta[1]))
    if (
      ![id, title, story, tag].every((x) => typeof x === 'string') ||
      !/^[\w.-]{1,120}$/.test(id) ||
      id === 'new'
    ) {
      throw Error('無法辨識這份筆記的欄位。')
    }
    return { id, title, story, tag, body: section.slice(pos + delimiter.length) }
  })
}

function prepareImport(batch: Note[], existing: Note[]) {
  const existingById = new Map(existing.map((n) => [n.id, n]))
  const renames = new Map<string, string>()
  const fresh = batch.filter((n) => {
    const old = existingById.get(n.id)
    if (!old)
      return !existing.some(
        (o) => o.title === n.title && o.body === n.body && o.story === n.story && o.tag === n.tag,
      )
    if (old.title === n.title && old.tag === n.tag && old.body === n.body && old.story === n.story) return false
    renames.set(n.id, stamp())
    return true
  })
  const pending = fresh.map((n) => ({
    ...n,
    id: renames.get(n.id) || n.id,
    title: renames.has(n.id) ? titleOf(n) + '（匯入副本）' : n.title,
    body: n.body.replace(wikiLink, (s, kind, id) =>
      kind === '筆記' && renames.has(id) ? '[[筆記/' + renames.get(id) + ']]' : s,
    ),
  }))
  return { pending, duplicates: batch.length - pending.length, copies: renames.size }
}

function StoryOptions() {
  return stories.map((s) => (
    <option key={s.id} value={s.id}>
      {s.n ? num(s.n) : s.id.toUpperCase()}　{s.title}
    </option>
  ))
}

export default function Notes({ data, patch, openStory, term, initialId, initialStory, toast, onCard }: Props) {
  const notes = useMemo(() => notesOf(data), [data])
  const [id, setId] = useState(initialId)
  const [query, setQuery] = useState('')
  const [plain, setPlain] = useState(false)
  const [batch, setBatch] = useState<Note[]>([])
  const [importIndex, setImportIndex] = useState(0)
  const [mode, setMode] = useState('並排')
  const [loading, setLoading] = useState(false)
  const filePicker = useRef<HTMLInputElement>(null)
  const editor = useRef<HTMLTextAreaElement>(null)
  const pane = useRef<HTMLDivElement>(null)
  const previousRoute = useRef<string | undefined>(undefined)
  const current = notes.find((n) => n.id === id)
  const story = current && findStory(current.story)

  function create(input = '') {
    const refs = input.split('|').filter(Boolean)
    const storyId = refs.map((x) => x.split('@')[0]).find((k) => findStory(k)) || ''
    const refsText =
      refs.length > 1 || refs.some((r) => r.includes('@') || entries.has(r) || /^p\d+$/.test(r))
        ? refs
            .map((ref) => {
              const [id, n] = ref.split('@')
              const figure = entries.get(id)?.figures[Number(n)]
              const link = /^p\d+$/.test(id)
                ? '#page=' + id.slice(1)
                : entries.has(id)
                  ? '#read=' + id + (figure ? '&figure=' + n : '')
                  : '#event=' + id
              return (
                '- [' +
                labelFor(id) +
                (figure ? ' · ' + figure.ref + ' ' + figure.title : '') +
                '](' +
                location.origin +
                location.pathname +
                link +
                ')' +
                (findStory(id) ? ' [[事件/' + id + ']]' : '')
              )
            })
            .join('\n')
        : ''
    const note: Note = {
      id: stamp(),
      title: findStory(storyId)?.title || '',
      story: storyId,
      tag: '',
      body: refsText ? '\n\n### 來源\n' + refsText + '\n' : '',
    }
    patch({ ['note:' + note.id]: note })
    setId(note.id)
    setMode('並排')
  }

  // Route changes open the requested note once, including under StrictMode.
  useEffect(() => {
    const route = JSON.stringify([initialId, initialStory])
    if (previousRoute.current === route) return
    previousRoute.current = route
    setBatch([])
    if (initialId === 'new') create(initialStory)
    else setId(initialId)
  }, [initialId, initialStory])

  function change(fields: Partial<Note>) {
    if (current) patch({ ['note:' + current.id]: { ...current, ...fields } })
  }

  function follow(kind: string, key: string) {
    if (kind === '事件') openStory(key)
    else if (kind === '筆記') setId(key)
    else term(key)
  }

  function insert(prefix: string, suffix = '', sample = '') {
    const el = editor.current
    if (!current || !el) return
    const start = el.selectionStart,
      end = el.selectionEnd
    const text = sample ? el.value.slice(start, end) || sample : ''
    const value = el.value.slice(0, start) + prefix + text + suffix + el.value.slice(end)
    change({ body: value })
    requestAnimationFrame(() => {
      el.focus()
      const caret = start + prefix.length
      el.setSelectionRange(caret, caret + text.length)
    })
  }

  function makeCard(paragraph: boolean) {
    if (!current) return
    const el = editor.current
    const selection = window.getSelection()
    let text = ''
    if (paragraph && el) {
      const before =
        el.value
          .slice(0, el.selectionStart)
          .split(/\n[ \t]*\n/)
          .pop() || ''
      text = before + el.value.slice(el.selectionStart).split(/\n[ \t]*\n/)[0]
    } else if (
      selection?.anchorNode &&
      pane.current?.contains(selection.anchorNode) &&
      pane.current.contains(selection.focusNode)
    ) {
      text = selection.toString()
    }
    if (!text.trim() && el && !paragraph) text = el.value.slice(el.selectionStart, el.selectionEnd)
    if (!text.trim())
      return toast(paragraph ? '請把游標移到要製卡的段落。' : '先選取一段筆記文字，再按選文製卡。')
    const cardText = text
      .replace(wikiLink, (s, kind, key) => destination(kind, key, notes) || s)
      .replace(/==(.+?)==/g, '$1')
      .trim()
    onCard(cardText, current.story)
  }

  async function loadFiles(files: File[]) {
    if (!files.length) return
    setLoading(true)
    try {
      const entries = (await Promise.all(files.map(readMarkdown))).flat()
      if (unique(entries.map((n) => n.id)).length !== entries.length)
        throw Error('檔案包含相同識別碼，請分次匯入。')
      setBatch(entries)
      setImportIndex(0)
    } catch (error) {
      toast(
        error instanceof Error && !(error instanceof SyntaxError)
          ? error.message
          : '無法讀取檔案，請檢查 Markdown 格式。',
      )
    } finally {
      setLoading(false)
    }
  }

  const exportOptions = (
    <label className="jn-plain">
      <input type="checkbox" checked={plain} onChange={(e) => setPlain(e.target.checked)} />
      轉一般 Markdown
    </label>
  )
  if (batch.length) {
    const { pending, duplicates, copies } = prepareImport(batch, notes)
    const selected = pending[importIndex] || pending[0]
    const combined = notes.concat(pending)
    const errors = pending.filter((n) => missing(n, combined).length)
    return (
      <section className="jt-notes">
        <h2>匯入前預覽</h2>
        <p>
          新增 {pending.length} 篇，含 {copies} 篇同編號的副本。略過 {duplicates} 篇重複筆記。原筆記保持不變。
        </p>
        {errors.length > 0 && <p className="jn-warn">有 {errors.length} 篇含失效連結，匯入後可手動修復。</p>}
        <div className="row">
          <button className="btn" onClick={() => setBatch([])}>
            取消
          </button>
          <button
            className="btn primary"
            disabled={!pending.length}
            onClick={() => {
              patch(Object.fromEntries(pending.map((n) => ['note:' + n.id, n])))
              setBatch([])
              setQuery('')
              setId(pending.length === 1 ? pending[0].id : '')
              toast('已匯入 ' + pending.length + ' 篇筆記。')
            }}
          >
            確認匯入 {pending.length} 篇
          </button>
        </div>
        {selected && (
          <div className="jn-sheet">
            <select
              aria-label="預覽匯入的筆記"
              value={pending.indexOf(selected)}
              onChange={(e) => setImportIndex(Number(e.target.value))}
            >
              {pending.map((n, i) => (
                <option key={n.id} value={i}>
                  {titleOf(n)} {missing(n, combined).length ? ' · 連結待修復' : ''}
                </option>
              ))}
            </select>
            <p className="muted">
              {countries(findStory(selected.story)?.title)}　{countries(selected.tag)}
            </p>
            <Preview note={selected} all={combined} />
          </div>
        )}
      </section>
    )
  }

  if (!current) {
    const filtered = notes.filter((n) =>
      normalize([n.title, n.body, n.tag, findStory(n.story)?.title].join(' ')).includes(normalize(query)),
    )
    return (
      <section className="jt-notes">
        <div className="jn-between">
          <h2>
            <NotebookPen size={25} />
            我的筆記
          </h2>
          <button className="btn primary" onClick={() => create()}>
            <Plus size={16} />
            新增筆記
          </button>
        </div>
        <div className="jn-actions row">
          <input
            ref={filePicker}
            type="file"
            multiple
            accept=".md,.txt,.markdown,text/markdown,text/plain"
            hidden
            onChange={(e) => {
              void loadFiles(Array.from(e.target.files || []))
              e.target.value = ''
            }}
          />
          <button className="btn" disabled={loading} onClick={() => filePicker.current?.click()}>
            <Upload size={16} />
            {loading ? '讀取中' : '匯入 Markdown'}
          </button>
          <button className="btn" disabled={!notes.length} onClick={() => exportMarkdown(notes, notes, plain)}>
            <Download size={16} />
            全部匯出
          </button>
          {exportOptions}
        </div>
        <label className="jn-search">
          <Search size={18} />
          <input
            type="search"
            placeholder="搜尋筆記、事件或標籤"
            aria-label="搜尋我的筆記"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <small>{filtered.length} 篇</small>
        </label>
        {!filtered.length && (
          <div className="empty">
            {notes.length
              ? '找不到符合的筆記，試著縮短關鍵字。'
              : '從事件新增筆記會保留版次和頁碼。也可以直接寫下想法，稍後再連到事件。'}
          </div>
        )}
        <div className="jn-list">
          {filtered.map((n) => (
            <button
              key={n.id}
              onClick={() => {
                setId(n.id)
                setMode('並排')
              }}
            >
              <small>{countries(findStory(n.story)?.title || '獨立筆記')}</small>
              <strong>{countries(titleOf(n))}</strong>
              <span>
                {countries(
                  n.body
                    .replace(wikiLink, '$2')
                    .replace(/==|[#*>]/g, '')
                    .slice(0, 100) || '尚未撰寫內文',
                )}
              </span>
              {n.tag && <small>{countries(n.tag)}</small>}
            </button>
          ))}
        </div>
      </section>
    )
  }

  const backlinks = incoming(current, notes)
  return (
    <section className="jt-notes">
      <div className="jn-between">
        <button className="btn" onClick={() => setId('')}>
          <ArrowLeft size={16} />
          全部筆記
        </button>
        <div className="row">
          {exportOptions}
          <button className="btn" onClick={() => exportMarkdown([current], notes, plain)}>
            <Download size={16} />
            匯出
          </button>
          <button
            className="btn jn-delete"
            onClick={() => {
              if (!window.confirm('刪除「' + titleOf(current) + '」？其他筆記指向這篇的連結將失效。')) return
              patch({ ['note:' + current.id]: null })
              setId('')
              toast('已刪除筆記。')
            }}
          >
            <Trash2 size={16} />
            刪除
          </button>
        </div>
      </div>
      <div className="jn-sheet">
        <input
          className="jn-title"
          value={current.title}
          onChange={(e) => change({ title: e.target.value })}
          aria-label="筆記標題"
          placeholder="未命名筆記"
        />
        <div className="jn-fields">
          <label>
            主事件
            <select value={current.story} onChange={(e) => change({ story: e.target.value })}>
              <option value="">獨立筆記</option>
              {current.story && !story && <option value={current.story}>無法連結 · {current.story}</option>}
              <StoryOptions />
            </select>
          </label>
          <label>
            標籤
            <input
              value={current.tag}
              onChange={(e) => change({ tag: e.target.value })}
              placeholder="例如　外交、台灣"
            />
          </label>
        </div>
        {story && (
          <button className="jn-source" onClick={() => openStory(story.id)}>
            <BookOpen size={16} />
            {story.n ? '《圖解簡明世界局勢》' : ''}
            {countries(source(story))}　回到事件
          </button>
        )}
        <div className="jn-between jn-tabs">
          <div className="row">
            {['編輯', '並排', '預覽'].map((t) => (
              <button key={t} aria-pressed={t === mode} onClick={() => setMode(t)}>
                {t}
              </button>
            ))}
          </div>
          <small className="muted">我的想法 · 自動儲存</small>
        </div>
        {mode !== '預覽' && (
          <div className="jn-tools" role="toolbar" aria-label="Markdown 編輯工具">
            <button onClick={() => insert('==', '==', '重點')}>
              <mark>重點</mark>
            </button>
            {['術語', '人物', '機構'].map((kind) => (
              <button
                key={kind}
                data-kind={kind}
                onClick={() =>
                  insert(
                    '[[' + kind + '/',
                    ']]',
                    kind === '術語' ? '學科術語' : kind === '人物' ? '人名' : '機構名稱',
                  )
                }
              >
                {kind === '人物' ? '人名' : kind}
              </button>
            ))}
            <button onClick={() => insert('**', '**', '粗體')}>
              <b>粗體</b>
            </button>
            <button onClick={() => insert('\n- ', '', '項目')}>清單</button>
            <button onClick={() => insert('\n> ', '', '引文')}>引用</button>
            <button onClick={() => insert('[', '](https://)', '連結文字')}>網址</button>
            <button onClick={() => insert('\n\n| 項目 | 說明 |\n| --- | --- |\n| 名稱 | 內容 |\n\n')}>
              <Table2 size={14} />
              表格
            </button>
            <select
              aria-label="插入筆記區塊"
              value=""
              onChange={(e) => insert('\n\n## ' + e.target.value + '\n\n')}
            >
              <option disabled value="">
                ＋區塊
              </option>
              {blocks.map((b) => (
                <option key={b}>{b}</option>
              ))}
            </select>
            <select
              aria-label="插入事件連結"
              value=""
              onChange={(e) => insert('[[事件/' + e.target.value + ']]')}
            >
              <option disabled value="">
                ＋事件
              </option>
              <StoryOptions />
            </select>
            <select
              aria-label="插入筆記連結"
              disabled={notes.length === 1}
              value=""
              onChange={(e) => insert('[[筆記/' + e.target.value + ']]')}
            >
              <option disabled value="">
                ＋筆記
              </option>
              {notes
                .filter((n) => n.id !== current.id)
                .map((n) => (
                  <option key={n.id} value={n.id}>
                    {titleOf(n)}
                  </option>
                ))}
            </select>
          </div>
        )}
        <div className={'jn-editor' + (mode === '並排' ? ' jn-split' : '')} key={current.id}>
          {mode !== '預覽' && (
            <textarea
              ref={editor}
              aria-label="Markdown 筆記內文"
              value={current.body}
              onChange={(e) => change({ body: e.target.value })}
              placeholder={
                '用 Markdown 寫下想法，選字後可套用上方格式。\n\n==重點==\n[[術語/貨幣寬鬆]]\n[[人物/安倍晉三]]\n[[機構/世界貿易組織]]'
              }
            />
          )}
          {mode !== '編輯' && (
            <div className="jn-preview" ref={pane}>
              <small className="muted">即時預覽</small>
              {current.body ? (
                <Preview note={current} all={notes} follow={follow} />
              ) : (
                <p className="muted">在編輯區輸入文字，即可查看筆記排版。</p>
              )}
            </div>
          )}
        </div>
        <div className="row jn-cards">
          <button
            className="btn primary"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => makeCard(false)}
          >
            <FilePenLine size={15} />
            選文製卡
          </button>
          {mode !== '預覽' && (
            <button className="btn" onClick={() => makeCard(true)}>
              游標所在段落製卡
            </button>
          )}
          <small className="muted">只為你指定的內容製卡。</small>
        </div>
      </div>
      <div className="jn-links">
        <h3>
          <Link2 size={18} />
          連到這篇的筆記 · {backlinks.length}
        </h3>
        {backlinks.map((n) => (
          <button className="btn" key={n.id} onClick={() => setId(n.id)}>
            {countries(titleOf(n))}
          </button>
        ))}
        {!backlinks.length && <p className="muted">其他筆記用「＋筆記」連到這裡時，會自動顯示回鏈。</p>}
      </div>
    </section>
  )
}
