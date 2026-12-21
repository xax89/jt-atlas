import { Afterword } from './Afterword'
import { countries } from './CountryText'
import { useEffect, useRef } from 'react'
import type { ReactNode, SyntheticEvent } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  ChartColumn,
  MapPin,
  Plus,
  Search,
  X,
} from 'lucide-react'
import { stories, topics } from './model'
import { clearPages, findPages, groups } from './readingIndex'
import type { BookPage, PageFilter } from './readingIndex'
import './Reading.css'
import ReadingChart from './ReadingChart'

import { CopyRef } from './BookFigure'
import { Trails } from './AtlasBooks'
import type { Navigate } from './AtlasBooks'
import { goodsName, products } from './shelf'
type Props = {
  nav: Navigate
  filter: PageFilter
  paper: number
  update: (changes: Partial<PageFilter>, paper?: number) => void
  openPlace: (place: string, reset: boolean) => void
  openStory: (id: string) => void
  readPage: (page: number) => void
  back: () => void
  rich: (text: string) => ReactNode
  choose: (e: SyntheticEvent) => void
  selection: string
  makeCard: (text: string, story: string, prompt: string, citation: string, ref?: string) => void
}
function itemLabel(p: BookPage) {
  return [p.plot ? p.plot.kind : p.table ? '表' : '', p.check ? '註' : ''].filter(Boolean).join(' · ')
}
export default function Reading({
  nav,
  filter,
  paper,
  update,
  openPlace,
  openStory,
  readPage,
  back,
  rich,
  choose,
  selection,
  makeCard,
}: Props) {
  const list = findPages(filter)
  const index = Math.max(
    0,
    list.findIndex((r) => r.page === paper),
  )
  const current = list[index]
  const indexList = useRef<HTMLDivElement>(null)
  const pick = (page: number) => update({}, page)
  useEffect(() => {
    const nav = indexList.current
    const item = nav?.querySelector<HTMLElement>('[aria-current="page"]')
    if (nav && item) {
      const y = item.offsetTop - nav.scrollTop
      if (y < 0 || y + item.offsetHeight > nav.clientHeight)
        nav.scrollTop = Math.max(0, item.offsetTop - nav.clientHeight / 3)
    }
  }, [current?.page, index])
  const { topic, bookPlace, section, group, needle } = filter
  const scope = [topic ? topics[topic - 1] : '', bookPlace, section].filter(Boolean).join(' · ')
  const reset = () => update(clearPages, current?.page)
  const related = current
    ? stories.filter((s) => s.page === current.page || s.time.some((t) => t[2] === current.page))
    : []
  const table = current?.table
  const tableView = table && (
    <figure className="sheet-table">
      <div tabIndex={0} role="region" aria-label={table.caption}>
        <table>
          <caption>{countries(table.caption)}</caption>
          <thead>
            <tr>
              {table.columns.map((c, j) => (
                <th key={j} scope="col">
                  {countries(c)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, i) => (
              <tr key={i}>
                {row.map((cell, j) =>
                  j ? (
                    <td key={j}>
                      {table.columns[j] === '書頁' ? (
                        <button
                          className="text-btn"
                          aria-label={'前往書頁 ' + cell}
                          onClick={() => readPage(Number(cell))}
                        >
                          {countries(cell)}
                          <ArrowUpRight />
                        </button>
                      ) : (
                        countries(cell)
                      )}
                    </td>
                  ) : (
                    <th key={j} scope="row">
                      {countries(cell)}
                    </th>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!current.plot && <figcaption>{countries(table.foot)}</figcaption>}
    </figure>
  )
  const check = current?.check
  const nextPrev = current && (
    <div className="row between sheet-turn">
      <button className="text-btn" disabled={index === 0} onClick={() => pick(list[index - 1].page)}>
        <ArrowLeft />
        上一頁
      </button>
      <small>
        書頁 {current.page}　/　PDF {current.page + 4}
      </small>
      <button
        className="text-btn"
        disabled={index === list.length - 1}
        onClick={() => pick(list[index + 1].page)}
      >
        下一頁
        <ArrowRight />
      </button>
    </div>
  )
  const pageList = (
    <aside className="sheet-index" aria-label="書頁目錄">
      <div className="row between sheet-count">
        <b>
          {list.length} 頁{current ? ' · 第 ' + (index + 1) + ' 筆' : ''}
        </b>
        {!!(scope || needle || group !== '全部') && (
          <button className="text-btn" onClick={reset}>
            清除篩選
          </button>
        )}
      </div>
      {scope && (
        <button
          className="text-btn sheet-scope"
          onClick={() => update({ bookPlace: '', topic: 0, section: '' }, current?.page)}
        >
          {countries(scope)}
          <X />
        </button>
      )}
      <div ref={indexList} className="sheet-choices">
        {list.map((p) => (
          <button key={p.page} onClick={() => pick(p.page)} aria-current={p === current ? 'page' : undefined}>
            <span>{p.page}</span>
            <span>{countries(p.title)}</span>
            <small>{itemLabel(p)}</small>
          </button>
        ))}
      </div>
      {!!current && (
        <select
          aria-label="從結果跳頁"
          className="field sheet-jump"
          value={current.page}
          onChange={(e) => pick(Number(e.target.value))}
        >
          {list.map((p) => (
            <option key={p.page} value={p.page}>
              {p.page}　{p.title} {itemLabel(p)}
            </option>
          ))}
        </select>
      )}
    </aside>
  )
  return (
    <>
      <div className="row between sheet-heading">
        <button className="text-btn" onClick={back}>
          <ArrowLeft />
          返回
        </button>
        <b className="eyebrow">書頁與圖表　/　2020 年版</b>
      </div>
      <div className="sheet-tools">
        <label className="sheet-query">
          <Search size={18} />
          <input
            type="search"
            aria-label="搜尋書頁與圖表"
            value={needle}
            placeholder="關鍵字、書頁或 PDF 37"
            onChange={(e) => update({ needle: e.target.value })}
          />
        </label>
        <div className="row" aria-label="書頁類型">
          {groups.map((g) => (
            <button
              key={g}
              className="btn compact"
              aria-pressed={group === g}
              onClick={() => update({ group: g }, current?.page)}
            >
              {g === '圖解與旁欄' ? '旁欄解讀' : g}
            </button>
          ))}
        </div>
      </div>
      <div className="sheet-layout">
        {pageList}
        {current ? (
          <article className="sheet-paper editorial">
            {nextPrev}
            <div className="sheet-meta">{countries(current.label)}</div>
            <div key={current.page} onMouseUp={choose} onTouchEnd={choose}>
              <h1>{countries(current.title)}</h1>
              {table && current.plot && (
                <>
                  <ReadingChart plot={current.plot} table={table} />
                  <details className="atlas-source" open={group === '比較表'}>
                    <summary>查看資料表（{table.rows.length} 列）</summary>
                    {tableView}
                  </details>
                </>
              )}
              <Trails id={'p' + current.page} nav={nav} />
              <div className="row">
                <button className="text-btn" onClick={() => nav.write('p' + current.page)}>
                  引用此頁到筆記
                </button>
                <CopyRef
                  text={
                    '《圖解簡明世界局勢》2020 年版 · 書頁 ' +
                    current.page +
                    ' / PDF ' +
                    (current.page + 4) +
                    ' · ' +
                    current.title
                  }
                />
              </div>
              {current.page === 215 && (
                <div className="related-books">
                  <h3>從原料看供應鏈</h3>
                  <div className="row">
                    {current.table?.rows
                      .map(([n]) => goodsName(n))
                      .filter((name) => products.includes(name))
                      .map((name) => (
                        <button key={name} className="chip" onClick={() => nav.products(name)}>
                          {name}
                        </button>
                      ))}
                  </div>
                </div>
              )}
              <p>{rich(current.body)}</p>
              <Afterword id={'p' + current.page} />
              {current.fig && (
                <section className="sheet-figure">
                  <h2>
                    <ChartColumn size={19} />
                    圖解與旁欄
                  </h2>
                  <p>{rich(current.fig)}</p>
                </section>
              )}
              {table && !current.plot && tableView}
              {check && (
                <div className="sheet-note">
                  <b>校註　</b>
                  {countries(check[0])}{' '}
                  {check[2] && (
                    <a href={check[2]} target="_blank" rel="noopener noreferrer">
                      {countries(check[1])} ↗
                    </a>
                  )}
                </div>
              )}
              {!!current.months.length && (
                <>
                  <h3>卷首大事</h3>
                  {current.months.map((e, i) => (
                    <div className="sheet-month" key={i}>
                      <small>
                        {e.month} · {e.kind}
                      </small>
                      {rich(e.summary)}
                    </div>
                  ))}
                </>
              )}
            </div>
            <div className="row between smallspace">
              <small>依原書改寫，數據以書中時點為準。</small>
              <button
                className="btn compact"
                onClick={() =>
                  makeCard(
                    selection || current.body,
                    '',
                    current.title + '｜' + (selection ? '選文說明了什麼？' : '重點是什麼？'),
                    '2020 年版 · 書頁 ' + current.page + ' / PDF ' + (current.page + 4),
                    'p' + current.page,
                  )
                }
              >
                <Plus />
                {selection ? '選文製卡' : '本頁製卡'}
              </button>
            </div>
            {!!current.places.length && (
              <>
                <h3 className="row">
                  <MapPin size={18} />
                  在地圖上探索
                </h3>
                <p className="muted sheet-tip">
                  含原頁正文、圖例與旁欄提及的地點。選擇地點查看相關書頁和事件。
                </p>
                <div className="row">
                  {current.places.map((p) => (
                    <button key={p} className="btn compact" onClick={() => openPlace(p, true)}>
                      {countries(p)}
                    </button>
                  ))}
                </div>
              </>
            )}
            {!!related.length && (
              <>
                <h3 className="row">
                  <BookOpen size={18} />
                  引用本頁的事件
                </h3>
                {related.map((s) => (
                  <button className="story-item" key={s.id} onClick={() => openStory(s.id)}>
                    {countries(s.title)}
                    <ArrowUpRight size={18} />
                  </button>
                ))}
              </>
            )}
            <div className="sheet-bottom">{nextPrev}</div>
          </article>
        ) : (
          <div className="empty">
            <p>沒有符合的書頁。只收錄有內容的頁面，目錄和空白頁不列入搜尋。</p>
            <button className="btn" onClick={reset}>
              顯示全部書頁
            </button>
          </div>
        )}
      </div>
    </>
  )
}
