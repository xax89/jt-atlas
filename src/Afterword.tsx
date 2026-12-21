import { GlossaryText } from './GlossaryText'
import { ExternalLink } from 'lucide-react'
import { countries } from './CountryText'
import { followUpFor } from './editorial'

export function Afterword({ id }: { id: string }) {
  const note = followUpFor(id)
  if (!note) return null
  return (
    <aside className="afterword" aria-label="後來怎麼了">
      <div className="row between">
        <b>後來怎麼了</b>
        <time dateTime={note.date}>{note.date.replaceAll('-', '.')}</time>
      </div>
      <h3>
        <GlossaryText text={note.title} />
      </h3>
      <p>
        <GlossaryText text={note.detail} />
      </p>
      <a href={note.url} target="_blank" rel="noopener noreferrer">
        {countries(note.source)} <ExternalLink size={13} />
      </a>
      <small>編者補充　·　更新於 {note.checked.replaceAll('-', '.')}</small>
    </aside>
  )
}
export function PlateNote({ id }: { id: string }) {
  if (!['b-25', 'b-end', 'b-app-14'].includes(id)) return null
  return (
    <aside className="afterword" aria-label="板塊與地熱">
      <div className="row between">
        <b>🌋 自然地理 · 編者補充</b>
      </div>
      <h3>{countries('為什麼冰島適合從板塊談地熱？')}</h3>
      <p>
        {countries(
          '大西洋中洋脊穿過冰島，北美板塊與歐亞板塊在這裡逐漸分離。岩漿靠近地表時，能加熱地下水。把這件事放回發電圖表，還要區分當地地熱資源的多寡，以及實際能開發成電力的規模。',
        )}
      </p>
      <a href="https://pubs.usgs.gov/gip/dynamic/understanding.html" target="_blank" rel="noopener noreferrer">
        {countries('美國地質調查局 · 板塊運動')} <ExternalLink size={13} />
      </a>
      <a
        href="https://www.eia.gov/energyexplained/geothermal/where-geothermal-energy-is-found.php"
        target="_blank"
        rel="noopener noreferrer"
      >
        {countries('美國能源資訊署 · 地熱的分布')} <ExternalLink size={13} />
      </a>
      <small>編者補充　·　查核於 2026.12.22</small>
    </aside>
  )
}
