import { useId, useState } from 'react'
import { arc, pie } from 'd3'
import { ChartNoAxesCombined, Check, RotateCcw } from 'lucide-react'
import { formatValue } from './chartModel'
import type { Plot, SourceTable } from './chartModel'
import { countries } from './CountryText'
import './ReadingChart.css'

type Of<K extends Plot['kind']> = Extract<Plot, { kind: K }>
const shareLabel = (n: number) => n.toFixed(2) + '%'
const width = (value: number, limit: number) => (100 * value) / (limit || 1) + '%'

function Switch({
  labels,
  index,
  choose,
  title,
}: {
  labels: string[]
  index: number
  choose: (i: number) => void
  title: string
}) {
  return (
    <div className="atlas-switch" role="group" aria-label={title}>
      {labels.map((label, i) => (
        <button type="button" key={label} aria-pressed={index === i} onClick={() => choose(i)}>
          {label}
        </button>
      ))}
    </div>
  )
}
function BarPlot({ plot }: { plot: Of<'橫條圖'> }) {
  const [metric, setMetric] = useState(0)
  const active = plot.metrics[metric]
  const values = active.bars.map((x) => x.value)
  const min = Math.min(0, ...values)
  const max = Math.max(0, ...values)
  const range = max - min
  return (
    <>
      <div className="atlas-plot-tools">
        {plot.metrics.length > 1 ? (
          <Switch
            title="比較指標"
            labels={plot.metrics.map((m) => m.title)}
            index={metric}
            choose={setMetric}
          />
        ) : (
          <b>{countries(active.title)}</b>
        )}
        <small>
          {countries(plot.context)} · {countries(active.unit)}
        </small>
      </div>
      {min < 0 && <small>以直線為零，負值向左，正值向右。</small>}
      <div className="atlas-rank" aria-live="polite">
        {active.bars.map((b) => (
          <div key={b.label} className="atlas-bar">
            <div>
              <b>{countries(b.label)}</b>
              {b.detail && <small>{countries(b.detail)}</small>}
            </div>
            <span className="atlas-rail" aria-hidden="true">
              {min < 0 && <span className="atlas-zero" style={{ left: width(-min, range) }} />}
              <i
                className={b.value < 0 ? 'loss' : b.value === max ? 'peak' : ''}
                style={{ marginLeft: width(Math.min(0, b.value) - min, range), width: width(Math.abs(b.value), range) }}
              />
            </span>
            <strong>{b.shown}</strong>
          </div>
        ))}
      </div>
    </>
  )
}

function TradePlot({ plot }: { plot: Of<'雙向長條圖'> }) {
  const [sort, setSort] = useState(0)
  const products = [...plot.products]
  const by = sort === 1 ? 'sell' : 'buy'
  if (sort) products.sort((a, b) => b[by].share - a[by].share)
  return (
    <>
      <div className="atlas-plot-tools">
        <Switch title="原料排序" labels={['書中順序', '出口占比', '進口占比']} index={sort} choose={setSort} />
        <small>兩側各以全球總量為 100%</small>
      </div>
      <div className="atlas-trade atlas-trade-head">
        <span>出口首位</span>
        <small>原料</small>
        <span>進口首位</span>
      </div>
      <div aria-live="polite">
        {products.map((row) => (
          <div key={row.name} className="atlas-trade">
            <div className="atlas-sell">
              <span>
                {countries(row.sell.country)}
                <b>{row.sell.share}%</b>
              </span>
              <span className="atlas-rail" aria-hidden="true">
                <i style={{ width: width(row.sell.share, 100) }} />
              </span>
            </div>
            <strong>{row.name}</strong>
            <div className="atlas-buy">
              <span>
                <b>{row.buy.share}%</b>
                {countries(row.buy.country)}
              </span>
              <span className="atlas-rail" aria-hidden="true">
                <i style={{ width: width(row.buy.share, 100) }} />
              </span>
            </div>
          </div>
        ))}
      </div>
    </>
  )
}

function TariffPlot({ plot }: { plot: Of<'分組長條圖'> }) {
  const max = Math.max(...plot.rounds.flatMap((r) => [r.us, r.cn]))
  return (
    <>
      <div className="atlas-plot-tools">
        <b>各輪清單商品總值</b>
        <small>億美元</small>
      </div>
      {plot.rounds.map((r, i) => (
        <div className="atlas-pair" key={r.month}>
          <div className="row between">
            <b>
              {r.month}
              {i === 2 ? ' 起（含預定項目）' : ' 起'}
            </b>
            <small>差額 {r.gap}</small>
          </div>
          {[r.us, r.cn].map((v, j) => (
            <div key={j} className="atlas-bar">
              <span>{j ? '中方對美貨' : '美方對中貨'}</span>
              <span className="atlas-rail" aria-hidden="true">
                <i style={{ width: width(v, max) }} />
              </span>
              <strong>{formatValue(v)}</strong>
            </div>
          ))}
        </div>
      ))}
    </>
  )
}

function LinePlot({ plot }: { plot: Of<'折線圖'> }) {
  const { points, step, unit } = plot
  const describeYear = (year: number) => (plot.relativeYears ? '第 ' : '') + year + ' 年'
  const [selected, setSelected] = useState(points.length - 1)
  const id = useId().replaceAll(':', '')
  const top = Math.ceil(Math.max(...points.map((d) => d.value)) / step) * step || step
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step)
  const from = points[0].year,
    to = points[points.length - 1].year
  const marks = points.map((p) => ({
    ...p,
    x: (100 * (p.year - from)) / (to - from),
    y: 100 - (100 * p.value) / top,
  }))
  const path = marks.map(({ x, y }) => x + ',' + y).join(' ')
  const chosen = points[selected]
  const previous = points[selected - 1]
  const delta = previous ? formatValue(Math.abs(chosen.value - previous.value)) : ''
  return (
    <>
      <div className="atlas-plot-tools">
        <b>
          {plot.relativeYears && '第 '}{from}–{to} 年
        </b>
        <small>{unit === '億元' ? '新台幣（億元）' : countries(unit)} · 點選{plot.relativeYears ? '年次' : '年份'}看變化</small>
      </div>
      <div className="atlas-line" data-ordinal={plot.relativeYears || undefined} role="group" aria-label="各年數值">
        {ticks.map((t) => (
          <span className="atlas-gridline" key={t} style={{ bottom: width(t, top) }}>
            <small>{formatValue(t)}</small>
          </span>
        ))}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
              <stop stopColor="var(--ink-teal)" stopOpacity=".18" />
              <stop offset="1" stopColor="var(--ink-teal)" stopOpacity=".015" />
            </linearGradient>
          </defs>
          <polygon points={'0,100 ' + path + ' 100,100'} fill={'url(#' + id + ')'} />
          <polyline
            points={path}
            fill="none"
            stroke="var(--ink-teal)"
            strokeWidth="3"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {marks.map(({ x, y, year, value }, i) => (
          <button
            className="atlas-point"
            type="button"
            key={year}
            aria-label={describeYear(year) + '，' + formatValue(value) + ' ' + unit}
            aria-pressed={selected === i}
            onClick={() => setSelected(i)}
            style={{ left: x + '%', top: y + '%' }}
          >
            <strong>{formatValue(value)}</strong>
            <i />
          </button>
        ))}
        {marks.map(({ year, x }, i) => (
          <button
            key={year}
            className="atlas-year"
            type="button"
            onClick={() => setSelected(i)}
            tabIndex={-1}
            aria-pressed={selected === i}
            style={{ left: x + '%' }}
          >
            {year}
          </button>
        ))}
      </div>
      <div className="atlas-spot" aria-live="polite">
        <b>
          {describeYear(chosen.year)}　{formatValue(chosen.value)} {countries(unit)}
        </b>
        <span>
          {countries(
            previous
              ? '比 ' +
                  describeYear(previous.year) +
                  (chosen.value === previous.value
                    ? '持平'
                    : (chosen.value > previous.value ? '增加 ' : '減少 ') +
                      delta +
                      ' ' +
                      (unit.includes('%') ? '個百分點' : unit))
              : '圖中最早的紀錄',
          )}
        </span>
      </div>
    </>
  )
}

const palette = [
  '#135c55',
  '#cc6842',
  '#b3923c',
  '#5473a0',
  '#88567a',
  '#a9b6aa',
  '#468fa0',
  '#a95458',
  '#767342',
  '#393c65',
  '#d8985a',
  '#50935b',
]
function RingPlot({ plot }: { plot: Of<'圓環圖'> }) {
  const { slices, context, total } = plot
  const initial = slices.map(
    (s, i) => i < (slices.length === 2 ? 1 : plot.selectedCount || 3) && !/^其他|^其餘/.test(s.label),
  )
  const [picked, setPicked] = useState(initial)
  const amountMode = slices[0].amount !== undefined
  const sum = slices.reduce((a, s, i) => a + (picked[i] ? s.share : 0), 0)
  const amount = slices.reduce((a, s, i) => a + (picked[i] ? (s.amount ?? 0) : 0), 0)
  const segments = pie<(typeof slices)[number]>()
    .value((d) => d.share)
    .sort(null)(slices)
  const toggle = (i: number) => setPicked((prev) => prev.map((v, j) => (j === i ? !v : v)))
  const reset = picked.some((value, i) => value !== initial[i])
  return (
    <>
      <div className="atlas-plot-tools">
        <b>{countries(context)}</b>
        <button type="button" className="text-btn" disabled={!reset} onClick={() => setPicked(initial)}>
          <RotateCcw />
          重設
        </button>
      </div>
      <div className="atlas-composition">
        <div className="atlas-ring">
          <svg viewBox="-110 -110 220 220" aria-hidden="true">
            {segments.map((d, i) => (
              <path
                key={d.data.label}
                onClick={() => toggle(i)}
                d={arc<typeof d>().innerRadius(68).outerRadius(102)(d) ?? ''}
                stroke="#fffdf6"
                strokeWidth={2}
                fill={palette[i]}
                opacity={picked[i] ? 1 : 0.55}
              >
                <title>{d.data.label + ' ' + shareLabel(d.data.share)}</title>
              </path>
            ))}
          </svg>
          <div aria-live="polite">
            <span>{amountMode ? '選取占比' : '選取合計'}</span>
            <b>{shareLabel(sum)}</b>
            <span>{amountMode ? amount + ' / ' + total + ' 億' : picked.filter(Boolean).length + ' 項'}</span>
          </div>
        </div>
        <div className="atlas-key" role="group" aria-label="選取要合計的項目">
          <small>勾選項目，可加總占比</small>
          {slices.map((s, i) => (
            <button key={s.label} type="button" onClick={() => toggle(i)} aria-pressed={picked[i]}>
              <span style={{ backgroundColor: palette[i] }} aria-hidden="true">
                {picked[i] && <Check size={15} strokeWidth={3} />}
              </span>
              <span>
                {countries(s.label)}
                {amountMode && <small> {s.amount} 億</small>}
              </span>
              <b>{shareLabel(s.share)}</b>
            </button>
          ))}
        </div>
      </div>
    </>
  )
}
function FoodPlot({ plot }: { plot: Of<'百格圖'> }) {
  return (
    <>
      <div className="atlas-plot-tools">
        <b>每格代表 1 份</b>
        <div className="atlas-food-key">
          <span>保留</span>
          <span>損失</span>
        </div>
      </div>
      <div className="atlas-foods">
        {plot.foods.map((f) => (
          <div key={f.name}>
            <b>{f.name}</b>
            <div className="atlas-waffle" aria-hidden="true">
              {Array.from({ length: 100 }, (_, i) => (
                <i key={i} className={i >= f.kept ? 'lost' : ''} />
              ))}
            </div>
            <strong>保留 {f.kept} 份</strong>
            <small>損失 {f.loss}%</small>
          </div>
        ))}
      </div>
    </>
  )
}

export function PlotBody({ plot }: { plot: Plot }) {
  switch (plot.kind) {
    case '橫條圖':
      return <BarPlot plot={plot} />
    case '雙向長條圖':
      return <TradePlot plot={plot} />
    case '分組長條圖':
      return <TariffPlot plot={plot} />
    case '折線圖':
      return <LinePlot plot={plot} />
    case '圓環圖':
      return <RingPlot plot={plot} />
    case '百格圖':
      return <FoodPlot plot={plot} />
    case '時間軸':
      return (
        <ol className="atlas-milestones">
          {plot.events.map((e) => (
            <li key={e.date}>
              <b>
                {e.date.split(' ')[0]}
                {e.date.includes(' ') && <span>{countries(e.date.slice(e.date.indexOf(' ') + 1))}</span>}
              </b>
              <div>
                <strong>{countries(e.title)}</strong>
                <span>{countries(e.note)}</span>
              </div>
            </li>
          ))}
        </ol>
      )
  }
}
export default function ReadingChart({ plot, table }: { plot: Plot; table: SourceTable }) {
  const label = useId()
  return (
    <figure className="atlas-plot" aria-labelledby={label}>
      <div className="atlas-plot-label">
        <ChartNoAxesCombined size={17} />
        {plot.kind}
      </div>
      <h2 id={label}>{countries(table.caption)}</h2>
      <PlotBody plot={plot} />
      <figcaption>{countries(table.foot)}</figcaption>
    </figure>
  )
}
