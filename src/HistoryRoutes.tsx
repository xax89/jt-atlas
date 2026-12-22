import { ArrowUpRight } from 'lucide-react'
import type { Navigate } from './AtlasBooks'
import { countries } from './CountryText'
import { findStory, locations } from './model'
import { entries } from './shelf'
import { useMemo } from 'react'
import AtlasMap from './Map'

// The lines describe documented relationships, not reconstructed itineraries.
const historicalRoutes = [
  ['j-rivers', '河谷與草原'],
  ['j-empires', '帝國與邊疆'],
  ['j-sail', '跨洋航行'],
  ['j-sugar', '糖與勞動'],
  ['j-rights', '革命與建國'],
  ['j-wars', '戰後債務'],
  ['j-market', '全球市場'],
  ['j-wind', '季風與洋流'],
]

const sections: Record<string, { title: string; start: number; items: string[][] }> = {
  'j-00': { title: '沿著地圖讀歷史', start: 2, items: historicalRoutes },
  'k-23': {
    title: '板塊、海洋與氣候', start: 0,
    items: [['k-23', '板塊運動'], ['k-23b', '造山與火山'], ['k-23a', '地震與海嘯'], ['k-27a', '聖嬰與信風'],
      ['k-19', '南北半球'], ['k-27', '氣候與地形'], ['k-34', '動物分布'], ['k-48', '生態系']],
  },
  'l-12': {
    title: '從早期文明到民族獨立', start: 0,
    items: [['l-12', '馬雅文明'], ['l-12a', '阿茲特克'], ['l-12b', '印加帝國'],
      ['l-27a', '海地革命'], ['l-27b', '南美獨立'], ['l-32', '瓜分非洲'],
      ['l-32a', '南非礦業'], ['l-42', '印度獨立與分治'], ['l-42a', '非洲獨立']],
  },
}

function routeOf([id, label]: string[]) {
  const story = findStory(id)!
  return {
    id, label, story,
    visible: Object.keys(story.places),
    links: story.links.map(([from, to, type]) => ({ from, to, type, id })),
  }
}

export function HistoryRoutes({ nav, entry }: { nav: Navigate; entry: string }) {
  const section = sections[entry]
  const routes = useMemo(() => section.items.map(routeOf), [section])
  const [code, name] = nav.state.selection
  const route = routes.find((r) => r.id === code) ?? routes[section.start]
  const { id, visible, story, links } = route
  const pin = visible.includes(name) ? name : visible[0]
  const select = (target: string, place = '') => {
    nav.adjust({ selection: [target, place] })
  }
  return (
    <section className="history-routes" aria-label={section.title}>
      <div className="row between">
        <h3>{section.title}</h3>
        <small>{entry === 'j-00' ? entries.get(id)?.figures[0]?.ref : entries.get(id)?.ref}</small>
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
      <button className="history-next" onClick={() => entry === id ? nav.map(id) : nav.source(id)}>
        <span>{entry === id ? '在大地圖檢視本篇' : countries(story.title)}</span><ArrowUpRight size={19} />
      </button>
    </section>
  )
}
