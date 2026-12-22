import { useState } from 'react'
import type { Navigate } from './AtlasBooks'
import { countries } from './CountryText'
import { formatValue } from './chartModel'
import { entries } from './shelf'
import { locations } from './model'
import AtlasMap from './Map'
import { ExternalLink } from 'lucide-react'
import './BookPaths.css'

type Path = { title: string; stops: [string, string][] }

export const bookPaths: Record<string, Path> = {
  k: {
    title: '自然地理',
    stops: [
      ['k-23', '板塊運動'], ['k-22a', '地球構造'], ['k-22', '岩石與礦物'], ['k-23b', '造山與火山'],
      ['k-23a', '地震與海嘯'], ['k-24', '風化與侵蝕'], ['k-25', '大氣分層'],
      ['k-25a', '水循環'], ['k-26', '風帶與海陸風'], ['k-26a', '鋒面與天氣圖'],
      ['k-27', '氣候與雨影'], ['k-27a', '聖嬰與反聖嬰'], ['k-27b', '氣候變遷'],
    ],
  },
  l: {
    title: '美洲與非洲史',
    stops: [
      ['l-12', '美洲早期文明'], ['l-12a', '阿茲特克'], ['l-12b', '印加帝國'],
      ['l-22', '美洲殖民地'], ['l-27a', '海地革命'], ['l-27b', '南美洲獨立'],
      ['l-32', '列強瓜分非洲'], ['l-35', '殖民地的反抗'], ['l-42', '戰後獨立運動'], ['l-42a', '非洲獨立'], ['l-42b', '南非投票權'],
    ],
  },
  m: {
    title: '經濟指標',
    stops: [
      ['m-03', '購買力與全球 GDP'], ['m-02', 'GDP 的計算'], ['m-09', '全球貿易'],
      ['m-10', '通膨與購買力'], ['m-14', '歐元區物價'], ['m-21', '歐洲央行'],
      ['m-23', '失業率'], ['m-25', '歐洲青年失業'], ['m-32', '財富差距'], ['m-44', '歐元與貨幣整合'],
    ],
  },
}

export function BookPath({ id, nav }: { id: string; nav: Navigate }) {
  const code = id[0]
  const path = bookPaths[code]
  if (!path) return null
  return (
    <div className="history-shortcuts">
      <button onClick={() => nav.volumeScope(code, 0)}>本書地圖</button>
      <button onClick={() => nav.volumeScope(code, 2)}>本書年表</button>
      <button onClick={() => nav.volumeFigures(code)}>本書圖表</button>
      <select aria-label={path.title + '選讀'}
        value={path.stops.some(([k]) => k === id) ? id : ''}
        onChange={(e) => nav.source(e.target.value)}>
        <option value="" disabled>{path.title}選讀</option>
        {path.stops.map(([key, label]) => <option value={key} key={key}>{label}</option>)}
      </select>
    </div>
  )
}

// The published figures supply the units and values. Keep the same place
// selected even when sorting it by a different indicator.
export function IndicatorComparison({ id, nav }: { id: string; nav: Navigate }) {
  const jobs = id === 'm-25'
  const [second, select] = useState(false)
  const [name, pin] = useState(jobs ? '希臘' : '中國')
  const labels = jobs ? ['整體失業率', '青年失業率'] : ['GDP 總量', '人均 GDP']
  const figures = entries.get(id)!.figures
  const findMetric = (other: boolean) => figures.findIndex((f) => f.values && (jobs
    ? f.title.includes(labels[Number(other)])
    : f.title.includes('GDP') && f.title.includes('人均') === other))
  const index = findMetric(second)
  const current = figures[index]
  const values = current?.values
  if (!values) return null
  const names = Object.keys(values).sort((a, b) => values[b] - values[a])
  const selected = names.includes(name) ? name : names[0]
  const rank = 1 + names.filter((p) => values[p] > values[selected]).length
  const overall = figures[findMetric(false)]?.values?.[selected]
  const youth = figures[findMetric(true)]?.values?.[selected]
  const heading = jobs ? '青年和整體失業率差多少？' : '算總量，還是除以人口？'
  return (
    <section className="history-routes book-lab" aria-label={heading}>
      <div className="row between"><h3>{heading}</h3><small>{jobs ? '歐洲 · 原圖未列年份' : '2016 年 · 購買力平價'}</small></div>
      <div className="history-tabs" role="group" aria-label="計算方式">
        {labels.map((label, i) => (
          <button key={label} aria-pressed={second === !!i} onClick={() => select(!!i)}>{label}</button>
        ))}
      </div>
      <div className="history-map">
        <AtlasMap places={locations} visible={names} indicator={values} center="" links={[]} fitVisible={jobs}
          selected="" onPlace={pin} onStory={() => nav.source(id, index)} />
      </div>
      <small className="history-hint">顏色越深，數值越大。兩種指標各自分級，未標示的地區沒有列在這次比較裡。</small>
      {jobs ? (
        <label className="history-shortcuts">比較地點
          <select value={selected} onChange={(ev) => pin(ev.target.value)}>
            {names.map((n) => <option value={n} key={n}>{n}　{formatValue(values[n])}%</option>)}
          </select>
        </label>
      ) : (
        <div className="history-places" role="group" aria-label="選擇比較地點">
          {names.map((n) => (
            <button key={n} aria-pressed={selected === n} onClick={() => pin(n)}>{countries(n)}</button>
          ))}
        </div>
      )}
      <p aria-live="polite">
        {countries(selected)}　{labels[Number(second)]} <strong>{formatValue(values[selected])} {current.unit}</strong>
        <small>　選列 {names.length} 地中排第 {rank}</small>
        {jobs && overall !== undefined && youth !== undefined && (
          <small className="metric-difference">
            整體 {formatValue(overall)}%，未滿 25 歲 {formatValue(youth)}%，相差 {formatValue(Math.abs(youth - overall))} 個百分點。
            青年失業率的分母是未滿 25 歲的勞動力。
          </small>
        )}
      </p>
      <button className="text-btn" onClick={() => nav.source(id, index)}>查看橫條圖與資料表 →</button>
    </section>
  )
}

const phases = [
  { title: '平常', strength: '穩定', reach: 194, west: 155, east: 98, rise: 40,
    reading: '赤道附近的信風往西吹，暖水在西側累積。東側較冷的深層海水向上湧升，補上表水移走的空缺。' },
  { title: '聖嬰', strength: '減弱', reach: 96, west: 135, east: 126, rise: 17,
    reading: '信風減弱，暖水向東延伸。東側湧升減弱，中東太平洋的海面溫度比平常高。' },
  { title: '反聖嬰', strength: '增強', reach: 263, west: 177, east: 80, rise: 58,
    reading: '信風增強，把更多暖水推向西方。東側湧升增強，中東太平洋的海面溫度比平常低。' },
]

export function PacificSection() {
  const [phase, change] = useState(0)
  const { west, east, strength, reach, rise, reading } = phases[phase]
  const start = 180 + reach / 2
  const end = 180 - reach / 2
  const top = 151 - rise
  return (
    <section className="history-routes book-lab" aria-label="赤道太平洋剖面">
      <div className="row between">
        <h3>信風改變，暖水往哪裡去？</h3>
        <small>赤道太平洋 · 東西剖面</small>
      </div>
      <div className="history-tabs" role="group" aria-label="切換海氣情境">
        {phases.map((item, i) => (
          <button key={i} aria-pressed={phase === i} onClick={() => change(i)}>{item.title}</button>
        ))}
      </div>
      <svg viewBox="0 0 360 219" className="pacific-section" aria-hidden="true">
        <rect width="360" height="219" fill="#edf1e9" />
        <text x="180" y="23">信風{strength}</text>
        <path d={'M' + start + ' 40H' + end + 'l9 -6m-9 6l9 6'} fill="none" stroke="#164942" strokeWidth="3" />
        <path fill="#327488" d="M0 66H360V219H0Z" />
        <path fill="#f4bb76" d={'M0 66H360V' + east + 'C240 ' + east + ' 120 ' + west + ' 0 ' + west + 'Z'} />
        <path d="M0 50L12 56L22 66L31 112L39 197L61 219H0ZM360 47L350 56L342 66L337 158L314 219H360Z" fill="#beae8e" />
        <text x="91" y="91">暖水層</text>
        <text x="171" y="195" fill="#fff">較冷的深層海水</text>
        <path d={'M304 151V' + top + 'l-6 9m6 -9l6 9'} stroke="white" strokeWidth="3" fill="none"/>
        <text x="293" y="171" fill="#fff">湧升</text>
        <text x="53" y="60">西太平洋</text><text x="306" y="60">東太平洋</text>
      </svg>
      <small className="history-hint">箭頭長短表示相對強弱。水層深度為示意，未依比例繪製。</small>
      <p aria-live="polite">{reading}</p>
      <small>書頁 285 ／ PDF 296　·　編者圖解參考　
        <a href="https://oceanservice.noaa.gov/facts/ninonina.html" target="_blank" rel="noopener noreferrer">
          NOAA 海洋科普 <ExternalLink size={13}/>
        </a>
      </small>
    </section>
  )
}
