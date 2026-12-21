import { useRef, useState } from 'react'
import { Search, X } from 'lucide-react'
import { countries } from './CountryText'
import { groupPlaces } from './continents'
import { locations, normalize } from './model'
import './PlaceList.css'

type Props = { places: string[]; openPlace: (name: string) => void }
export function PlaceList({ places, openPlace }: Props) {
  const [region, selectRegion] = useState('')
  const [query, setQuery] = useState('')
  const scroll = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const q = normalize(query)
  const grouped = groupPlaces(places)
  const matches = grouped
    .filter((g) => !region || region === g.label)
    .map(({ label, places }) => ({
      label,
      places: places.filter(
        (p) => !q || normalize(label).includes(q) || normalize(p + ' ' + (locations[p]?.[3] || '')).includes(q),
      ),
    }))
    .filter((g) => g.places.length)
  const shown = new Set(matches.flatMap((g) => g.places))
  const duplicates = matches.reduce((n, g) => n + g.places.length, 0) > shown.size
  function change(group: string, text: string) {
    selectRegion(group)
    setQuery(text)
    if (scroll.current) scroll.current.scrollTop = 0
  }
  return (
    <div className="place-list">
      <div className="place-tools">
        <div className="place-query">
          <Search size={17} aria-hidden="true" />
          <input
            type="search"
            aria-label="搜尋地點清單"
            placeholder="搜尋地名、別稱或首都"
            ref={input}
            value={query}
            onChange={(e) => change(region, e.target.value)}
            onKeyDown={(e) => {
              if (!e.nativeEvent.isComposing && e.key === 'Enter' && shown.size === 1)
                openPlace(matches[0].places[0])
            }}
          />
          {query && (
            <button
              aria-label="清除地點搜尋"
              onClick={() => {
                change(region, '')
                input.current?.focus()
              }}
            >
              <X size={17} />
            </button>
          )}
        </div>
        {grouped.length > 1 && (
          <div role="group" className="place-filters" aria-label="按洲篩選">
            <button aria-pressed={!region} onClick={() => change('', query)}>
              全部
            </button>
            {grouped.map(({ label }) => (
              <button
                key={label}
                aria-pressed={region === label}
                onClick={() => change(label === region ? '' : label, query)}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        <div className="place-count" role="status">
          共 {shown.size} 個地點{duplicates && '　·　跨洲地點列於兩洲，總數只計一次'}
        </div>
      </div>
      <div className="place-results" ref={scroll}>
        {matches.map(({ label, places }) => (
          <section key={label} aria-label={label + '地點'}>
            <h2>
              {label}
              <small>{places.length}</small>
            </h2>
            <div className="row">
              {places.map((p) => (
                <button className="btn" key={p} onClick={() => openPlace(p)}>
                  {countries(p)}
                </button>
              ))}
            </div>
          </section>
        ))}
        {!shown.size && (
          <div className="empty">
            <p>{places.length ? '沒有符合條件的地點。' : '目前地圖沒有地點，請調整圖層或年份。'}</p>
            {!!places.length && (
              <button
                className="btn"
                onClick={() => {
                  change('', '')
                  input.current?.focus()
                }}
              >
                顯示全部地點
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
