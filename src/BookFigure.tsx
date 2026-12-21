import { GlossaryText } from './GlossaryText'
import DebtChart from './DebtChart'
import { useState } from 'react'
import { Copy, ChartNoAxesCombined, MapPinned } from 'lucide-react'
import { PlotBody } from './ReadingChart'
import type { Figure, Item } from './shelf'
import { labelFor, edition } from './shelf'
import { formatValue, isValidPlot } from './chartModel'
import { asMetric, makePlot } from './figureModel'
import { countries } from './CountryText'
export function CopyRef({ text }: { text: string }) {
  const [state, set] = useState('')
  return (
    <>
      <button
        className="text-btn"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text)
            set('已複製')
          } catch {
            set(text)
          }
        }}
      >
        <Copy size={15} />
        {state === '已複製' ? state : '複製出處'}
      </button>
      {state && state !== '已複製' && <span className="selectable">{countries(text)}</span>}
    </>
  )
}
export function BookFigure({
  f,
  item,
  metric,
  go,
}: {
  f: Figure
  item: Item
  metric: () => void
  go: (id: string, figure?: number) => void
}) {
  const candidate = makePlot(f)
  const plot = candidate && isValidPlot(candidate) ? candidate : undefined
  const citation = [labelFor(item.id), edition(item.id), f.ref, f.period, f.source].filter(Boolean).join(' · ')
  const headings = f.columns || ['項目', f.unit || '數值']
  const table = f.data?.length ? (
    <figure className="sheet-table">
      <div className="volume-scroll">
        <table>
          <caption>
            {countries(f.title)}
            {f.unit && countries(' · ' + f.unit)}
          </caption>
          <thead>
            <tr>
              {headings.map((h, i) => (
                <th key={i}>
                  <GlossaryText text={h} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {f.data.map((r, i) => (
              <tr key={i}>
                {r.map((v, k) => (
                  <td key={k}>{typeof v === 'number' ? formatValue(v) : <GlossaryText text={v} />}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  ) : null
  return (
    <section className="book-fig">
      <div className="atlas-plot">
        <div className="atlas-plot-label">
          <ChartNoAxesCombined size={16} />
          <span>
            {plot?.kind || (f.cases ? '雙向比較圖' : table ? '比較表' : '圖解')}　{countries(f.ref)}
          </span>
        </div>
        <h2>
          <GlossaryText text={f.title} />
        </h2>
        {!plot && (
          <small>
            {countries(f.period || '未單列統計年')}
            {f.unit && countries(' · ' + f.unit)}
          </small>
        )}
        {f.cases && <DebtChart cases={f.cases} go={go} />}
        {plot && (
          <div
            className={plot.kind === '折線圖' ? 'volume-scroll point-series' : ''}
            style={
              plot.kind === '折線圖'
                ? ({ '--line-min': minWidth(plot.points.map((p) => p.year)) + 'px' } as React.CSSProperties)
                : undefined
            }
          >
            <PlotBody plot={plot} />
          </div>
        )}
        {plot ? (
          <details className="atlas-source">
            <summary>查看資料表（{f.data?.length} 列）</summary>
            {table}
          </details>
        ) : (
          table
        )}
        {plot?.kind === '折線圖' && (
          <small>{countries(f.period)} · 折線連接所列觀測點，間隔內可能另有波動。</small>
        )}
        {plot?.kind === '圓環圖' && plot.slices.some((s) => /^其他|^其餘/.test(s.label)) && (
          <small>各項合計 100%。其餘項為全體扣除列示項目後的占比。</small>
        )}
        <p className="fig-reading">
          <GlossaryText text={f.note} />
        </p>
        <div className="row between">
          <small>{f.source ? countries('原書列示 · ' + f.source) : '依本節圖文整理'}</small>
          {asMetric(f) && (
            <button className="text-btn" onClick={metric}>
              <MapPinned size={16} />
              指標地圖
            </button>
          )}
          <CopyRef text={citation} />
        </div>
      </div>
    </section>
  )
}
function minWidth(ys: number[]) {
  const closest = Math.min(...ys.slice(1).map((y, i) => y - ys[i]))
  return Math.min(5000, Math.ceil(((ys[ys.length - 1] - ys[0]) * 49) / closest))
}
