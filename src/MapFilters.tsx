import { themeLabel, themeInfo } from './themes'
import { formatPeriod, formatYear, yearTicks } from './chronology'
import { useState } from 'react'
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react'
import {
  blankScope,
  goodsName,
  layers as availableLayers,
  products,
  titles,
  toggle,
  byScope,
  productMap,
} from './shelf'
import type { Scope } from './shelf'
import { allStories, years, unique } from './model'
const dates = unique([...allStories.flatMap(years), 2050]).sort((a, b) => a - b)
const first = dates[0],
  last = dates.at(-1)!
export const validYear = (n: number) => (Number.isInteger(n) && n >= first && n <= last ? n : 0)
export function scopeState(params: URLSearchParams) {
  const chosen = (name: string, options: string[]) =>
    options.filter((x) => params.get(name)?.split(',').includes(x))
  const lo = validYear(Number(params.get('from'))),
    hi = validYear(Number(params.get('to')))
  const p = goodsName(params.get('good') || '')
  return {
    books: chosen('books', Object.keys(titles)),
    layers: chosen('layers', availableLayers),
    lo: lo && hi && lo > hi ? hi : lo,
    hi: lo && hi && lo > hi ? lo : hi,
    undated: params.get('unknown') === '1',
    product: products.includes(p) ? p : '',
    metric: '',
  }
}
export function scopeParams(scope: Scope) {
  const p = new URLSearchParams()
  if (scope.books.length) p.set('books', scope.books.join(','))
  if (scope.layers.length) p.set('layers', scope.layers.join(','))
  if (scope.lo) p.set('from', String(scope.lo))
  if (scope.hi) p.set('to', String(scope.hi))
  if (scope.product) p.set('good', scope.product)
  if (scope.undated) p.set('unknown', '1')
  if (scope.metric) p.set('metric', scope.metric)
  return p
}
export function scopeLabel(s: Scope) {
  return [
    s.books.length === 1 ? titles[s.books[0]] : s.books.length ? s.books.length + ' 本' : '全書庫',
    s.layers.map(themeLabel).join('、'),
    s.product,
    s.lo || s.hi ? formatPeriod([s.lo || first, s.hi || last]) : '',
  ]
    .filter(Boolean)
    .join(' · ')
}
export function Filters({
  scope,
  apply,
  metricChoices,
}: {
  scope: Scope & { place?: string; mode?: string }
  apply: (q: Scope) => void
  metricChoices: Record<string, string>
}) {
  const { books, layers, product, lo: lower, hi: upper, undated, metric } = scope
  const [state, set] = useState<Scope>({ books, layers, product, lo: lower, hi: upper, undated, metric })
  const [single, change] = useState(!!scope.lo && scope.lo === scope.hi)
  const fix = (v: Partial<Scope>) => set((s) => ({ ...s, metric: '', ...v }))
  const lo = state.lo || first,
    hi = state.hi || last
  const ticks = yearTicks(dates, lo, hi)
  const [from, typeFrom] = useState(String(lo)),
    [to, typeTo] = useState(String(hi))
  const record = (side: 'lo' | 'hi', n: number, both = single) => {
    const x = Math.min(last, Math.max(first, n))
    const l = both || side === 'lo' ? x : Math.min(x, lo),
      h = both || side === 'hi' ? x : Math.max(x, hi)
    fix({ lo: l, hi: h })
    typeFrom(String(l))
    typeTo(String(h))
  }
  const candidates = allStories.filter(
    (s) =>
      byScope(s, { ...state, lo: 0, hi: 0 }) &&
      (!scope.place || !!productMap(s, state.product).places[scope.place]),
  )
  const matches = candidates.filter((s) => byScope(s, state))
  const applicable = unique(candidates.flatMap(years)).sort((a, b) => a - b)
  const prior = applicable.filter((n) => n < lo).at(-1),
    next = applicable.find((n) => n > lo)
  return (
    <div className="atlas-filter">
      <h3>書籍</h3>
      <div className="row">
        <button className="chip" aria-pressed={!state.books.length} onClick={() => fix({ books: [] })}>
          全部
        </button>
        {Object.entries(titles).map(([code, t]) => (
          <button
            key={code}
            className="chip"
            aria-pressed={state.books.includes(code)}
            onClick={() => fix({ books: toggle(state.books, code) })}
          >
            {t}
          </button>
        ))}
      </div>
      <h3>主題圖層</h3>
      <div className="row">
        <button className="chip" aria-pressed={!state.layers.length} onClick={() => fix({ layers: [] })}>
          全部
        </button>
        {availableLayers.map((t) => (
          <button
            className="chip"
            key={t}
            aria-pressed={state.layers.includes(t)}
            title={themeInfo(t)?.[1]}
            onClick={() => fix({ layers: toggle(state.layers, t) })}
          >
            {themeInfo(t) && <span aria-hidden="true">{themeInfo(t)![0]} </span>}
            {t}
          </button>
        ))}
      </div>
      {state.layers.some((t) => themeInfo(t)) && (
        <div className="theme-help">
          {state.layers.map(
            (t) =>
              themeInfo(t) && (
                <small key={t}>
                  {t}涵蓋{themeInfo(t)![1]}
                </small>
              ),
          )}
        </div>
      )}
      <div className="row between">
        <h3>歷史時間</h3>
        <div className="row">
          {['不限', '單年', '起訖年'].map((s, i) => (
            <button
              className="chip"
              key={s}
              aria-pressed={i === 0 ? !state.lo && !state.hi : !!(state.lo || state.hi) && single === (i === 1)}
              onClick={() => {
                change(i === 1)
                if (!i) {
                  fix({ lo: 0, hi: 0, undated: false })
                  typeFrom(String(first))
                  typeTo(String(last))
                } else record('lo', state.lo || Math.min(2014, last), i === 1)
              }}
            >
              {s}
            </button>
          ))}
        </div>
      </div>
      {first < 0 && (
        <small className="muted">
          西元前年份請輸入負數，例如 −500。滑桿依書中年代分段，1800 年起逐年調整。
        </small>
      )}
      {(['lo', 'hi'] as const).slice(0, single ? 1 : 2).map((side) => {
        const low = side === 'lo',
          label = single ? '年份' : low ? '起始' : '結束'
        return (
          <div className="filter-date" key={side}>
            <b>{label}</b>
            <input
              type="range"
              aria-label={single ? '年份滑桿' : label + '年份滑桿'}
              min={0}
              max={ticks.length - 1}
              value={ticks.indexOf(low ? lo : hi)}
              aria-valuetext={formatYear(low ? lo : hi)}
              onChange={(e) => record(side, ticks[+e.target.value])}
            />
            <input
              type="number"
              aria-label={label + '數值'}
              min={first}
              max={last}
              value={low ? from : to}
              onBlur={(e) => record(side, Number(e.target.value) || (low ? lo : hi))}
              onChange={(e) => {
                ;(low ? typeFrom : typeTo)(e.target.value)
                if (validYear(+e.target.value)) record(side, +e.target.value)
              }}
            />
          </div>
        )
      })}
      <div className="row between">
        <div className="row">
          <button
            className="text-btn"
            disabled={!prior}
            onClick={() => {
              change(true)
              record('lo', prior!, true)
            }}
          >
            <ChevronLeft size={15} />
            {prior ? formatYear(prior) : '最早'}
          </button>
          <button
            className="text-btn"
            disabled={!next}
            onClick={() => {
              change(true)
              record('lo', next!, true)
            }}
          >
            {next ? formatYear(next) : '最晚'}
            <ChevronRight size={15} />
          </button>
        </div>
        <label>
          <input type="checkbox" checked={state.undated} onChange={(e) => fix({ undated: e.target.checked })} />{' '}
          納入年代未定
        </label>
      </div>
      <div className="filter-selects">
        <label>
          商品{' '}
          <select
            className="atlas-input"
            value={state.product}
            onChange={(e) => fix({ product: e.target.value })}
          >
            <option value="">全部商品</option>
            {products.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </label>
        <label>
          指標著色{' '}
          <select
            className="atlas-input"
            value={state.metric}
            onChange={(e) => {
              const metric = e.target.value
              set({ ...blankScope, metric })
              change(false)
              typeFrom(String(first))
              typeTo(String(last))
            }}
          >
            <option value="">依關係標示</option>
            {Object.entries(metricChoices).map(([id, n]) => (
              <option key={id} value={id}>
                {n}
              </option>
            ))}
          </select>
        </label>
      </div>
      <small>現代底圖定位。年份依事件或觀測區間。選擇單一指標時，改看該圖的年份與國家。</small>
      <div className="row between filter-apply">
        <button className="text-btn" onClick={() => apply(blankScope)}>
          <RotateCcw size={15} />
          重設
        </button>
        <button className="btn primary" onClick={() => apply(state)}>
          {state.metric ? '顯示指標' : scope.mode === 'figures' ? '套用' : '套用 · ' + matches.length + ' 篇'}
        </button>
      </div>
    </div>
  )
}
