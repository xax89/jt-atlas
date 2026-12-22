import { ArrowUpRight } from 'lucide-react'
import type { Navigate } from './AtlasBooks'
import { countries } from './CountryText'
import { findStory, locations } from './model'
import { entries } from './shelf'
import AtlasMap from './Map'

// The lines describe documented relationships, not reconstructed itineraries.
const routes = [
  ['j-rivers', '河谷與草原'],
  ['j-empires', '帝國與邊疆'],
  ['j-sail', '跨洋航行'],
  ['j-sugar', '糖與勞動'],
  ['j-rights', '革命與建國'],
  ['j-wars', '戰後債務'],
  ['j-market', '全球市場'],
  ['j-wind', '季風與洋流'],
].map(([id, label]) => {
  const story = findStory(id)!
  return {
    id, label, story,
    visible: Object.keys(story.places),
    links: story.links.map(([from, to, type]) => ({ from, to, type, id })),
  }
})

export function HistoryRoutes({ nav }: { nav: Navigate }) {
  const [code, name] = nav.state.selection
  const route = routes.find((r) => r.id === code) ?? routes[2]
  const { id, visible, story, links } = route
  const pin = visible.includes(name) ? name : visible[0]
  const select = (target: string, place = '') => {
    nav.adjust({ selection: [target, place] })
  }
  return (
    <section className="history-routes" aria-label="卷首地圖導讀">
      <div className="row between">
        <h3>沿著地圖讀歷史</h3>
        <small>{entries.get(id)?.figures[0]?.ref}</small>
      </div>
      <div className="history-tabs" role="group" aria-label="切換地圖主題">
        {routes.map((r) => (
          <button key={r.id} aria-pressed={id === r.id} onClick={() => select(r.id)}>{r.label}</button>
        ))}
      </div>
      <div className="history-map">
        <AtlasMap places={locations} visible={visible} center="" selected={id} links={links}
          onStory={() => nav.map(id)} onPlace={(p) => select(id, p)} />
      </div>
      <small className="history-hint">點地名看角色，點線看事件。現代底圖只供定位，連線代表關係或比較。</small>
      <div className="history-places" role="group" aria-label="查看地點角色">
        {visible.map((p) => (
          <button key={p} aria-pressed={p === pin} onClick={() => select(id, p)}>{countries(p)}</button>
        ))}
      </div>
      <p aria-live="polite"><b>{countries(pin)}</b>　{countries(story.places[pin])}</p>
      <button className="history-next" onClick={() => nav.source(id)}>
        <span>{countries(story.title)}</span><ArrowUpRight size={19} />
      </button>
    </section>
  )
}
