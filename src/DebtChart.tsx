import { useState } from 'react'
import { ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react'
import type { DebtCase } from './shelf'
import { countries } from './CountryText'
import { entries } from './shelf'
import './DebtChart.css'

const display = (n: number | null) => (n === null ? '未比較' : (n > 0 ? '+' : '') + n + '%')
const perPage = 5
const isWar = (r: DebtCase) => ['e-08-5', 'e-08-6', 'e-09-1'].includes(r.id)
const phase = (r: DebtCase, n: number) => (n ? '再通膨' : isWar(r) ? '戰後調整' : '蕭條')
export default function DebtChart({ cases, go }: { cases: DebtCase[]; go: (id: string, n?: number) => void }) {
  const [group, filter] = useState('全部')
  const [country, select] = useState('')
  const [page, flip] = useState(0)
  const inGroup = cases.filter((c) => group === '全部' || c.group === group)
  const places = [...new Set(inGroup.map((c) => c.country))].sort((a, b) => a.localeCompare(b, 'zh-TW'))
  const rows = inGroup.filter((c) => !country || c.country === country)
  const show = rows.slice(page * perPage, (page + 1) * perPage)
  const max = Math.max(1, ...show.flatMap((c) => c.annual.map((n) => Math.abs(n ?? 0))))
  const pages = Math.ceil(rows.length / perPage)
  const open = (r: DebtCase, i: number) => {
    const at = entries.get(r.id)?.figures.findIndex((f) => f.ref === r.ref[i])
    go(r.id, at)
  }
  return (
    <div className="debt-chart">
      <p>
        原圖黑點標示債務占 GDP 比率的年化變動。橫條以零為中心，左邊表示比率下降，右邊表示上升。數字沿用書中
        %，不代表債務本金增減。
      </p>
      <div className="row between debt-tools">
        <div className="row" role="group" aria-label="危機類型">
          {['全部', '通縮型', '通膨型'].map((t) => (
            <button
              key={t}
              type="button"
              className="chip"
              aria-pressed={t === group}
              onClick={() => {
                filter(t)
                select('')
                flip(0)
              }}
            >
              {t}
            </button>
          ))}
        </div>
        <select
          className="atlas-input"
          aria-label="按國家比較債務案例"
          value={country}
          onChange={(e) => {
            select(e.target.value)
            flip(0)
          }}
        >
          <option value="">全部國家</option>
          {places.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>
      <div className="row between debt-pager">
        <small role="status">
          共 {rows.length} 案　·　本頁刻度 ±{max}%
        </small>
        {pages > 1 && (
          <div className="row">
            <button
              className="icon"
              type="button"
              disabled={!page}
              aria-label="上一組債務案例"
              onClick={() => flip(page - 1)}
            >
              <ChevronLeft size={16} />
            </button>
            <span>
              {page + 1} / {pages}
            </span>
            <button
              className="icon"
              type="button"
              disabled={page + 1 === pages}
              aria-label="下一組債務案例"
              onClick={() => flip(page + 1)}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        )}
      </div>
      <small>同頁共用刻度，換頁或篩選後依顯示值調整。點選時段可回看原案圖解。</small>
      {show.map((r) => (
        <section className="debt-case" key={r.id}>
          <div className="row between">
            <button type="button" className="text-btn" onClick={() => go(r.id)}>
              {countries(entries.get(r.id)?.title.split(' · ')[0] || r.country)}
              <ArrowUpRight size={14} />
            </button>
            <small>{r.group}</small>
          </div>
          {r.annual.map((value, i) => (
            <button
              type="button"
              key={i}
              className="debt-row"
              title={r.ref[i] + ' · 回看圖解'}
              onClick={() => open(r, i)}
            >
              <span>
                {phase(r, i)}
                <small>{r.period[i]}</small>
              </span>
              <span className="debt-axis" aria-hidden="true">
                {value === null ? (
                  <em>—</em>
                ) : (
                  <i
                    className={value < 0 ? 'fall' : value === 0 ? 'zero' : 'rise'}
                    style={{ width: (50 * Math.abs(value)) / max + '%' }}
                  />
                )}
              </span>
              <strong>{display(value)}</strong>
            </button>
          ))}
          {r.caution && <small className="debt-limit">校註　{countries(r.caution)}</small>}
        </section>
      ))}
      <details className="atlas-source">
        <summary>查看所選案例的時段、數值與圖號（{rows.length} 案）</summary>
        <div className="volume-scroll">
          <table>
            <caption>債務占 GDP 比率的年化變動</caption>
            <thead>
              <tr>
                {['案例', '類型', '階段', '觀察期間', '年化變動', '出處'].map((label) => (
                  <th key={label}>{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) =>
                r.period.map((d, i) => (
                  <tr key={r.id + i}>
                    <th scope="row">{countries(r.country)}</th>
                    <td>{r.group}</td>
                    <td>{phase(r, i)}</td>
                    <td>{d}</td>
                    <td>{display(r.annual[i])}</td>
                    <td>
                      <button className="text-btn" type="button" onClick={() => open(r, i)}>
                        {r.ref[i]}
                      </button>
                    </td>
                  </tr>
                )),
              )}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  )
}
