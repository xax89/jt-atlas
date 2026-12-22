import { Fragment, memo, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { geoGraticule, geoNaturalEarth1, geoPath, select, zoom, zoomIdentity } from 'd3'
import type { ZoomTransform, ZoomBehavior, D3ZoomEvent } from 'd3'
import { feature, merge } from 'topojson-client'
import type { Topology, GeometryCollection } from 'topojson-specification'
import { Maximize, Minus, Plus, RefreshCw } from 'lucide-react'
import type { MapLink as Link } from './mapLinks'
import { stages } from './supply'
import './Map.css'

type Place = [number, number, string, string]
type MapProps = {
  places: Record<string, Place>
  visible: string[]
  center: string
  links: Link[]
  selected: string
  memory?: Record<string, string>
  indicator?: Record<string, number>
  fitVisible?: boolean
  supplyRoles?: Record<string, string[]>
  blind?: boolean
  focus?: string
  onPlace: (name: string) => void
  onStory: (id: string) => void
}
type XY = [number, number]
type Point = {
  name: string
  x: number
  y: number
  ox: number
  oy: number
  emphasis: boolean
  featured: boolean
}
type Box = { x: number; y: number; w: number; h: number }
type Label = Box & { size: number; badge: boolean }
type Chart = { coast: string; grid: string; countries: { id: string; d: string }[] }
type View = { w: number; h: number; inset: number; compact: boolean; scale: number; x: number; y: number }
const red = '#b34225'
const green = '#174a43'
const ink = '#183c38'
const paper = '#fffaf0'
const styles: Record<string, { color: string; dash?: string }> = {
  互動: { color: red },
  影響: { color: '#12628f' },
  供應: { color: '#195c3b', dash: '11 3 2 3' },
  地點: { color: '#764c2c', dash: '1 5' },
  比較: { color: '#615680', dash: '7 5' },
}
const grades: Record<string, { color: string; land: string; mark: string }> = {
  忘記: { color: '#af3825', land: '#e4b29d', mark: '!' },
  還不熟: { color: '#926100', land: '#eed592', mark: '△' },
  已熟悉: { color: '#12613b', land: '#a8c7a8', mark: '✓' },
}
// At the smallest scales, place one label per inhabited continent first.
const highlights = [
  '美國',
  '中國',
  '巴西',
  '南非',
  '澳洲',
  '英國',
  '印度',
  '日本',
  '俄羅斯',
  '加拿大',
  '墨西哥',
  '肯亞',
]
const oceans: [number, number, string][] = [
  [-151, -3, '太平洋'],
  [87, -22, '印度洋'],
  [-22, -2, '大西洋'],
]
const shape = (name: string) =>
  /^(南海|東海|台灣海峽|黑海|波斯灣|紅海|太平洋|印度洋|加勒比海|大西洋)$/.test(name)
    ? 'sea'
    : /^(歐盟|歐洲聯盟|東協|北約|聯合國|非洲聯盟)$/.test(name)
      ? 'group'
      : 'place'
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const clamp = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x))

// Compute the cartographic paths only once. The live viewport transforms the
// same vector paths, while pins and labels use screen pixels at every scale.
const projection = geoNaturalEarth1().scale(500).translate([0, 0]).precision(0.2)
const project = (p: Place | XY): XY => projection([p[0], p[1]])!
const path = geoPath(projection)
const extent = path.bounds({ type: 'Sphere' })
let chartRequest: Promise<Chart> | undefined
function getChart() {
  if (!chartRequest) {
    chartRequest = fetch('./world.json')
      .then(async (response) => {
        if (!response.ok) throw new Error('World map unavailable')
        const atlas: Topology<{ countries: GeometryCollection }> = await response.json()
        const countries = {
          ...atlas.objects.countries,
          geometries: atlas.objects.countries.geometries.filter((item) => item.id !== '010'),
        }
        return {
          grid: path(geoGraticule().step([20, 20])()) || '',
          coast:
            path(
              merge(
                atlas,
                countries.geometries.filter((g) => g.type === 'Polygon' || g.type === 'MultiPolygon'),
              ),
            ) || '',
          countries: feature(atlas, countries).features.map((item) => ({
            id: String(item.id ?? ''),
            d: path(item) || '',
          })),
        }
      })
      .catch((error) => {
        chartRequest = undefined
        throw error
      })
  }
  return chartRequest
}

function measure(w: number, h: number, blind: boolean): View {
  const compact = w < 650
  const inset = blind ? 10 : Math.min(h * 0.14, compact ? 49 : 67)
  const north = project([0, 83])[1],
    south = project([0, -56])[1]
  const width = (w - (compact ? 10 : 30)) / (extent[1][0] - extent[0][0])
  const scale = Math.min(width, (h - inset * 1.8) / (south - north))
  return { w, h, inset, compact, scale, x: w / 2, y: h / 2 - ((north + south) * scale) / 2 }
}
function point(p: Place | XY, view: View, t = zoomIdentity): XY {
  const [x, y] = project(p)
  return t.apply([view.x + x * view.scale, view.y + y * view.scale])
}
function frame(pts: XY[], view: View, detail: boolean) {
  if (!pts.length) return zoomIdentity
  const { w, h, inset, compact } = view
  const xs = pts.map((p) => p[0]),
    ys = pts.map((p) => p[1])
  const x0 = Math.min(...xs),
    x1 = Math.max(...xs),
    y0 = Math.min(...ys),
    y1 = Math.max(...ys)
  const k = Math.max(
    1,
    Math.min(
      (w - Math.min(w * 0.32, compact ? 100 : 188)) / (x1 - x0 || 1),
      Math.max(h * 0.31, h - 2 * inset - (compact ? 82 : 136)) / (y1 - y0 || 1),
      pts.length === 1 ? 4.5 : detail ? 12 : 6,
    ),
  )
  return zoomIdentity
    .translate(w / 2, h / 2)
    .scale(k)
    .translate(-(x0 + x1) / 2, -(y0 + y1) / 2)
}
function activate(e: KeyboardEvent, fn: () => void) {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    e.stopPropagation()
    fn()
  }
}

// A country can occupy several stages. Use one set of hard colour stops
// per combination, repeated across land and shown once across each pin.
function supplyPaints(prefix: string, roles: MapProps['supplyRoles']) {
  const combinations = new Map<string, string[]>()
  const pins = new Map<string, { land: string; marker: string; description: string }>()
  for (const [name, colors] of Object.entries(roles || {})) {
    if (!colors.length) continue
    const id = prefix + '-supply-' + colors.map((c) => c.slice(1)).join('-')
    if (colors.length > 1) combinations.set(id, colors)
    pins.set(name, {
      land: colors.length > 1 ? 'url(#' + id + '-land)' : colors[0],
      marker: colors.length > 1 ? 'url(#' + id + '-pin)' : colors[0],
      description:
        name + '，' + stages.filter((s) => colors.includes(s.color)).map((s) => s.short).join('、'),
    })
  }
  return { pins, combinations }
}

const BaseMap = memo(function BaseMap({
  chart,
  regions,
  hatched,
  onPlace,
}: {
  chart: Chart
  regions: Map<string, { name: string; fill: string }>
  hatched: boolean
  onPlace: MapProps['onPlace']
}) {
  return (
    <>
      {hatched && (
        <defs>
          <pattern
            id="atlas-empty"
            width="5"
            height="5"
            patternTransform="rotate(35)"
            patternUnits="userSpaceOnUse"
          >
            <rect width="5" height="5" fill="#f2efe4" />
            <path d="M0 0V5" stroke="#d5d6c7" strokeWidth="1.15" />
          </pattern>
        </defs>
      )}
      <path className="jt-geo-grid" d={chart.grid} />
      {[12, 10.5, 6, 4.5].map((width, i) => (
        <path
          key={width}
          className="jt-geo-contour"
          d={chart.coast}
          stroke={i % 2 ? '#cfe3e2' : '#a1c2bc'}
          strokeWidth={width}
        />
      ))}
      {chart.countries.map(({ id, d }, index) => {
        const zone = regions.get(id)
        return (
          <path
            key={index}
            d={d}
            className={'jt-geo-land' + (zone ? ' jt-geo-active' : '')}
            fill={zone?.fill ?? (hatched ? 'url(#atlas-empty)' : '#eeeada')}
            stroke={zone ? '#708c7a' : '#a6aa9b'}
            onClick={zone ? () => onPlace(zone.name) : undefined}
          />
        )
      })}
    </>
  )
})

// Give a dense group of related points separate hit areas. A fine leader
// always runs to the true location if a pin had to move.
function layoutPoints(
  names: string[],
  places: MapProps['places'],
  view: View,
  t: ZoomTransform,
  keyNames: Set<string>,
  primary: string,
  blind: boolean,
  supply: boolean,
) {
  const points: Point[] = []
  const { w, h, compact } = view
  let badge: Label | undefined
  for (const name of names) {
    const [ox, oy] = point(places[name], view, t)
    if (ox < -10 || ox > w + 10 || oy < -10 || oy > h + 10) continue
    const featured = name === primary
    const emphasis = keyNames.has(name) || featured
    const gap = emphasis && !blind ? (supply ? 28 : compact ? 24 : 21) : compact ? 13 : 11
    let x = ox,
      y = oy
    const close = () =>
      (badge && Math.abs(x - badge.x) < badge.w / 2 + 11 && Math.abs(y - badge.y) < badge.h / 2 + 11) ||
      points.some((p) => Math.hypot(p.x - x, p.y - y) < gap + (p.featured ? 5 : 0))
    if (close()) {
      if (!emphasis || blind) continue
      for (let step = 1; step <= 200 && close(); step++) {
        const offset = Math.sqrt(step) * 7
        x = clamp(ox + offset * Math.cos(step * 2.4), 10, w - 10)
        y = clamp(oy + offset * Math.sin(step * 2.4), 10, h - 10)
      }
    }
    points.push({ name, x, y, ox, oy, emphasis, featured })
    // Leave the selected place's label legible even on a dense phone map.
    if (featured && !blind) badge = layoutLabels(points, view, t.k, false).get(name)
  }
  return points
}
function layoutLabels(
  points: Point[],
  view: View,
  scale: number,
  blind: boolean,
  focus?: string,
  supplyArrows?: Box[],
) {
  const { w, h, compact, inset } = view
  const labels = new Map<string, Label>()
  const occupied: Box[] = points.map(({ x, y, featured }) => ({
    x,
    y,
    w: featured ? 32 : 18,
    h: featured ? 32 : 18,
  }))
  if (supplyArrows) occupied.push(...supplyArrows)
  if (compact && !blind) occupied.push({ x: w / 2, y: 22, w, h: 54 })
  occupied.push(
    compact ? { x: w - 66, y: h - (w <= 340 ? 73 : 27), w: 132, h: 53 } : { x: w - 34, y: 91, w: 70, h: 145 },
  )
  const maxMain = compact ? 6 : w < 960 ? 9 : highlights.length
  const main = new Set(points.slice(0, maxMain).map((p) => p.name))
  for (const p of points) {
    const { name, x, y, featured, emphasis } = p
    if (blind && focus !== name) continue
    if (!supplyArrows && compact && points.length > 10 && scale < 1.55 && !featured && labels.size >= 7) continue
    if (!emphasis && scale < 1.55 && !main.has(name)) continue
    const badge = featured
    const size = badge ? (compact ? 15 : 19) : emphasis ? (compact ? 13 : 16) : compact ? 13 : 17
    const width = size * name.length + (badge ? (compact ? 17 : 26) : 6)
    const height = badge ? size + 15 : size + 6
    const dx = width / 2 + (badge ? 22 : 10),
      dy = height / 2 + (badge ? 15 : 8)
    const options: XY[] = [
      [dx, 0],
      [-dx, 0],
      [0, -dy],
      [0, dy],
      [dx, dy],
      [-dx, -dy],
      [dx, -dy],
      [-dx, dy],
    ]
    if (['美國', '澳洲', '南非', '韓國', '印度', '南韓'].includes(name)) options.unshift([0, dy])
    if (['中國', '加拿大', '俄羅斯'].includes(name)) options.unshift([0, -dy])
    if (['南海', '香港', '新加坡', '英國'].includes(name)) options.unshift([-dx, 0])
    if (emphasis || main.has(name)) {
      for (const depth of [1.6, 2.3, 3.1]) {
        for (let j = 0; j < 12; j++) {
          const theta = (Math.PI * j) / 6
          options.push([Math.cos(theta) * dx * depth, Math.sin(theta) * dy * depth])
        }
      }
    }
    for (const [a, b] of options) {
      const cx = x + a,
        cy = y + b
      if (
        cx < width / 2 + 4 ||
        cx > w - width / 2 - 4 ||
        cy < inset + height / 2 ||
        cy > h - inset - height / 2
      )
        continue
      if (
        occupied.some(
          (rect) =>
            Math.abs(cx - rect.x) < (width + rect.w) / 2 + 1 &&
            Math.abs(cy - rect.y) < (height + rect.h) / 2 + 1,
        )
      )
        continue
      const label = { x: cx, y: cy, w: width, h: height, size, badge }
      occupied.push(label)
      labels.set(name, label)
      break
    }
  }
  return labels
}

function buildLinks(links: Link[], points: Point[], view: View, places: MapProps['places'], t: ZoomTransform) {
  const groups = new Map<string, Link[]>()
  for (const link of links) {
    if (link.from === link.to) continue
    const key = [link.from, link.to].sort().join('~')
    const group = groups.get(key) || []
    group.push(link)
    groups.set(key, group)
  }
  const positions = new Map(points.map((p) => [p.name, p]))
  for (const name of new Set(links.flatMap((l) => [l.from, l.to]))) {
    if (positions.has(name)) continue
    const [x, y] = point(places[name], view, t)
    positions.set(name, { name, x, y, ox: x, oy: y, emphasis: true, featured: false })
  }
  return Array.from(groups.values())
    .flatMap((group) =>
      group.map((link, index) => {
        const a = positions.get(link.from),
          b = positions.get(link.to)
        if (!a || !b) return null
        const dx = b.x - a.x,
          dy = b.y - a.y
        const length = Math.max(Math.hypot(dx, dy), 1)
        // Work in a canonical direction so opposite links don't overlap.
        const direction = dx > 0 || (!dx && dy > 0) ? 1 : -1
        const towardSouth =
          a.y + b.y > view.h * 1.03 || [a.name, b.name].includes('巴拿馬') || [a.name, b.name].includes('日本')
        const bend = Math.min(length * 0.35, view.h * 0.3) * (towardSouth ? 1 : -1)
        const offset = (index - (group.length - 1) / 2) * Math.min(48, length * 0.32 + 28)
        const arc = direction * (group.length === 1 ? bend : bend * 0.4 + offset)
        const cx = (a.x + b.x) / 2 - (dy / length) * arc
        const cy = clamp((a.y + b.y) / 2 + (dx / length) * arc, 4, view.h - 4)
        const mx = (a.x + 2 * cx + b.x) / 4,
          my = (a.y + 2 * cy + b.y) / 4
        const angle = (Math.atan2(dy, dx) * 180) / Math.PI
        return {
          ...link,
          d: 'M' + a.x + ',' + a.y + ' Q' + cx + ',' + cy + ' ' + b.x + ',' + b.y,
          key: [link.id, link.from, link.to, index].join('/'),
          mx,
          my,
          angle,
          length,
        }
      }),
    )
    .filter((item) => item !== null)
}

const mapViews = new Map<string, ZoomTransform>()
export default function AtlasMap({
  places,
  visible,
  center,
  links,
  selected,
  memory,
  indicator,
  fitVisible = false,
  supplyRoles,
  onPlace,
  onStory,
  blind = false,
  focus,
}: MapProps) {
  const container = useRef<HTMLDivElement>(null)
  const svg = useRef<SVGSVGElement>(null)
  const behavior = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null)
  const [chart, setChart] = useState<Chart>()
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [size, setSize] = useState<[number, number]>([0, 0])
  const [t, setTransform] = useState(zoomIdentity)
  const [hover, setHover] = useState('')
  const [overLine, setOverLine] = useState('')
  const [w, h] = size
  const view = useMemo(() => measure(w, h, blind), [w, h, blind])
  const { compact } = view
  useEffect(() => {
    let alive = true
    getChart()
      .then((result) => {
        if (alive) setChart(result)
      })
      .catch(() => {
        if (alive) setError(true)
      })
    return () => {
      alive = false
    }
  }, [attempt])
  useLayoutEffect(() => {
    const node = container.current!
    const measureSize = () => {
      const { clientWidth: width, clientHeight: height } = node
      if (width && height) setSize((prev) => (prev[0] === width && prev[1] === height ? prev : [width, height]))
    }
    measureSize()
    const ro = new ResizeObserver(measureSize)
    ro.observe(node)
    return () => ro.disconnect()
  }, [])

  const activeLinks = useMemo(
    () => (blind ? [] : links.filter((l) => places[l.from] && places[l.to])),
    [links, places, blind],
  )
  const endpoints = useMemo(() => new Set(activeLinks.flatMap((l) => [l.from, l.to])), [activeLinks])
  const selectedNames = useMemo(
    () => new Set(activeLinks.filter((l) => l.id === selected).flatMap((l) => [l.from, l.to])),
    [activeLinks, selected],
  )
  const prefix = useId()
  const roles = blind || memory || indicator ? undefined : supplyRoles
  const { pins, combinations } = useMemo(() => supplyPaints(prefix, roles), [prefix, roles])
  const emphasized = useMemo(
    () => (pins.size ? new Set([...endpoints, ...pins.keys()]) : endpoints),
    [endpoints, pins],
  )
  const primary = focus || center
  const names = useMemo(() => {
    const preferred = (n: string) =>
      n === primary
        ? 1e5
        : selectedNames.has(n)
          ? 1e4
          : emphasized.has(n)
            ? 1000 + (highlights.includes(n) ? 99 - highlights.indexOf(n) : 0)
            : memory && grades[memory[n]]
              ? 100
              : highlights.includes(n)
                ? 99 - highlights.indexOf(n)
                : 0
    return Array.from(new Set([...visible, ...endpoints, primary]))
      .filter((n) => n && places[n])
      .sort((a, b) => preferred(b) - preferred(a))
  }, [visible, endpoints, primary, places, memory, selectedNames, emphasized])
  const regions = useMemo(() => {
    const result = new Map<string, { name: string; fill: string }>()
    const ext = indicator ? Object.values(indicator) : []
    const min = Math.min(...ext),
      max = Math.max(...ext)
    for (const name of names) {
      const id = places[name][2]
      if (!id || result.has(id) || shape(name) !== 'place') continue
      if (roles) {
        result.set(id, { name, fill: pins.get(name)?.land ?? '#eeeada' })
        continue
      }
      const fill = memory
        ? (grades[memory[name]]?.land ?? '#eeeada')
        : blind
          ? name === focus
            ? '#b1caae'
            : '#eeeada'
          : name === primary || selectedNames.has(name)
            ? '#94b997'
            : selectedNames.size || (endpoints.size && !endpoints.has(name))
              ? '#eeeada'
              : '#b3cbb2'
      if (indicator && indicator[name] === undefined) continue
      const shade = indicator ? Math.round((4 * (indicator[name] - min)) / (max - min || 1)) : 0
      result.set(id, {
        name,
        fill: indicator ? ['#e1dfaf', '#b3d19a', '#7bb89e', '#328678', '#14544e'][shade] : fill,
      })
    }
    return result
  }, [names, places, endpoints, primary, selectedNames, memory, blind, focus, indicator, roles, pins])

  const cameras = useRef(blind ? new Map<string, ZoomTransform>() : mapViews)
  const framePoints = fitVisible ? [...names].sort() : blind
    ? focus
      ? [focus]
      : []
    : selectedNames.size
      ? [...selectedNames]
      : center
        ? [...new Set([center, ...endpoints])]
        : roles
          ? names.filter((n) => pins.has(n))
          : []
  const coordinates = JSON.stringify(
    framePoints.filter((name) => places[name]).map((name) => places[name].slice(0, 2)),
  )
  // A manual zoom on direct links should not hide newly revealed endpoints.
  const key = blind
    ? 'quiz:' + (focus || '')
    : [w, h, center, selected, coordinates, indicator ? Object.keys(indicator).sort().join() : ''].join(':')
  const currentKey = useRef(key)

  useLayoutEffect(() => {
    if (!w || !h) return
    if (cameras.current.size > 120) cameras.current.clear()
    const node = select(svg.current!)
    let raf = 0
    const z = zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, 32])
      .extent([
        [0, 0],
        [w, h],
      ])
      .translateExtent([
        [-w * 0.27, -h * 0.28],
        [w * 1.27, h * 1.28],
      ])
      .clickDistance(5)
      .on('zoom', (ev: D3ZoomEvent<SVGSVGElement, unknown>) => {
        if (ev.sourceEvent) {
          cameras.current.set(currentKey.current, ev.transform)
          setHover('')
          setOverLine('')
        }
        cancelAnimationFrame(raf)
        raf = requestAnimationFrame(() => setTransform(ev.transform))
      })
    behavior.current = z
    node.call(z)
    return () => {
      cancelAnimationFrame(raf)
      node.interrupt().on('.zoom', null)
      behavior.current = null
    }
  }, [w, h])
  useLayoutEffect(() => {
    if (!behavior.current || !svg.current) return
    currentKey.current = key
    setHover('')
    setOverLine('')
    const pts: XY[] = JSON.parse(coordinates)
    const next =
      cameras.current.get(key) ??
      frame(
        pts.map((p) => point(p, view)),
        view,
        !!selected,
      )
    const node = select(svg.current).interrupt()
    if (reduced() || blind || !pts.length) node.call(behavior.current.transform, next)
    else node.transition().duration(390).call(behavior.current.transform, next)
  }, [view, key, coordinates, selected, blind])

  function changeZoom(by: number) {
    const el = svg.current,
      z = behavior.current
    if (!el || !z) return
    const ratio = clamp(t.k * by, 1, 32) / t.k
    const next = !by
      ? zoomIdentity
      : zoomIdentity.translate(w / 2 + (t.x - w / 2) * ratio, h / 2 + (t.y - h / 2) * ratio).scale(t.k * ratio)
    cameras.current.set(key, next)
    const node = select(el).interrupt()
    if (reduced()) node.call(z.transform, next)
    else node.transition().duration(220).call(z.transform, next)
  }
  const points = layoutPoints(names, places, view, t, emphasized, primary, blind, !!roles)
  const wires = buildLinks(activeLinks, points, view, places, t).sort(
    (a, b) => Number(a.id === selected) - Number(b.id === selected),
  )
  const labels = layoutLabels(
    emphasized.size ? points.filter((p) => p.emphasis) : points,
    view,
    t.k,
    blind,
    focus,
    roles ? wires.map((l) => ({ x: l.mx, y: l.my, w: 16, h: 16 })) : undefined,
  )
  const tooltipPin = points.find((p) => p.name === hover && (pins.has(p.name) || !labels.has(p.name)))
  const describePlace = (name: string) => pins.get(name)?.description ?? name
  const tooltipLine = wires.find((l) => l.key === overLine)
  const heading =
    tooltipPin && !blind
      ? describePlace(tooltipPin.name)
      : tooltipLine
        ? [
            tooltipLine.from,
            ['影響', '供應'].includes(tooltipLine.type) ? ' → ' : ' · ',
            tooltipLine.to,
            '　',
            tooltipLine.type,
          ].join('')
        : ''
  const tooltipWidth = Math.min(heading.length * 14 + 22, w - 18)
  const tooltipX = clamp(
    tooltipPin?.x ?? tooltipLine?.mx ?? 0,
    10 + tooltipWidth / 2,
    w - 10 - tooltipWidth / 2,
  )
  const tooltipY = clamp((tooltipPin?.y ?? tooltipLine?.my ?? 0) - 37, view.inset + 14, h - 18)
  const pinColor = (name: string) => {
    if (memory) return grades[memory[name]]?.color ?? '#687672'
    if (blind) return name === focus ? green : name === center ? red : ink
    if (indicator) return regions.get(places[name][2])?.fill ?? green
    if (roles) return pins.get(name)?.marker ?? '#687672'
    const link =
      activeLinks.find((l) => (l.from === name || l.to === name) && l.id === selected) ||
      activeLinks.find((l) => l.from === name || l.to === name)
    return link ? (styles[link.type]?.color ?? red) : green
  }
  return (
    <div
      className={'jt-geo' + (compact ? ' jt-geo-narrow' : '') + (roles ? ' jt-geo-supply' : '')}
      ref={container}
    >
      <svg
        className="jt-geo-svg"
        ref={svg}
        width="100%"
        height="100%"
        role="group"
        aria-label={blind ? '地圖盲測' : '世界關係地圖'}
        tabIndex={0}
        onKeyDown={(e) => {
          if (['+', '=', '-', '0'].includes(e.key)) {
            e.preventDefault()
            changeZoom(e.key === '0' ? 0 : e.key === '-' ? 1 / 1.6 : 1.6)
          } else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key) && behavior.current) {
            e.preventDefault()
            const pan = 50 / t.k
            const next = t.translate(
              e.key === 'ArrowRight' ? -pan : e.key === 'ArrowLeft' ? pan : 0,
              e.key === 'ArrowUp' ? pan : e.key === 'ArrowDown' ? -pan : 0,
            )
            const limited = behavior.current.constrain()(
              next,
              [
                [0, 0],
                [w, h],
              ],
              behavior.current.translateExtent(),
            )
            cameras.current.set(key, limited)
            select(svg.current!).interrupt().call(behavior.current.transform, limited)
          }
        }}
      >
        {chart && w > 0 && (
          <>
            {combinations.size > 0 && (
              <defs>
                {Array.from(combinations, ([id, colors]) => (
                  <Fragment key={id}>
                    <linearGradient id={id + '-pin'}>
                      {colors.map((color, i) => (
                        <Fragment key={color}>
                          <stop offset={i / colors.length} stopColor={color} />
                          <stop offset={(i + 1) / colors.length} stopColor={color} />
                        </Fragment>
                      ))}
                    </linearGradient>
                    <linearGradient
                      id={id + '-land'}
                      href={'#' + id + '-pin'}
                      gradientUnits="userSpaceOnUse"
                      gradientTransform="rotate(35)"
                      spreadMethod="repeat"
                      x2={(4 * colors.length) / (view.scale * t.k)}
                    />
                  </Fragment>
                ))}
              </defs>
            )}
            <g transform={t.toString() + ' translate(' + view.x + ',' + view.y + ') scale(' + view.scale + ')'}>
              <BaseMap hatched={!!indicator} chart={chart} regions={regions} onPlace={onPlace} />
            </g>
            {!blind &&
              !compact &&
              t.k < 2.5 &&
              oceans.map(([lon, lat, title]) => {
                const [x, y] = point([lon, lat], view, t)
                if (
                  x < 50 ||
                  x > w - 50 ||
                  y < 55 ||
                  y > h - 65 ||
                  [...labels.values()].some((l) => Math.abs(l.x - x) < l.w / 2 + 50 && Math.abs(l.y - y) < 27)
                )
                  return null
                return (
                  <text key={title} className="jt-geo-ocean" x={x} y={y}>
                    {title}
                  </text>
                )
              })}
            {wires.map((l) => {
              const style = styles[l.type] ?? styles.互動
              const active = overLine ? overLine === l.key : selected === l.id
              const dim = (selected || overLine) && !active
              return (
                <g
                  key={l.key}
                  className="jt-geo-wire"
                  tabIndex={0}
                  role="button"
                  opacity={dim ? 0.24 : 1}
                  aria-label={l.from + '、' + l.to + '，' + l.type + '，閱讀事件'}
                  onClick={() => onStory(l.id)}
                  onKeyDown={(e) => activate(e, () => onStory(l.id))}
                  onMouseEnter={() => setOverLine(l.key)}
                  onMouseLeave={() => setOverLine('')}
                  onFocus={() => setOverLine(l.key)}
                  onBlur={() => setOverLine('')}
                >
                  <path d={l.d} stroke={paper} strokeWidth={active ? 6 : 4} opacity=".8" />
                  <path
                    d={l.d}
                    stroke={style.color}
                    strokeWidth={active ? 3.3 : 2.15}
                    strokeDasharray={style.dash}
                  />
                  {['影響', '供應'].includes(l.type) && (
                    <path
                      d="M-7 -5 L6 0 L-7 5 L-4 0 Z"
                      transform={
                        'translate(' +
                        l.mx +
                        ',' +
                        l.my +
                        ') rotate(' +
                        l.angle +
                        ') scale(' +
                        (l.length < 38 ? 0.7 : 1) +
                        ')'
                      }
                      fill={style.color}
                    />
                  )}
                  <path className="jt-geo-hit" d={l.d} stroke="transparent" strokeWidth={compact ? 19 : 14} />
                </g>
              )
            })}
            {points.map((p) => {
              const l = labels.get(p.name)
              const leader = l && (Math.abs(p.x - l.x) - l.w / 2 > 11 || Math.abs(p.y - l.y) - l.h / 2 > 11)
              return (
                <g key={p.name} className="jt-geo-leader">
                  {p.x !== p.ox && (
                    <>
                      <line x1={p.ox} y1={p.oy} x2={p.x} y2={p.y} />
                      <circle cx={p.ox} cy={p.oy} r={1.9} fill={ink} />
                    </>
                  )}
                  {leader && (
                    <line
                      x1={p.x}
                      y1={p.y}
                      x2={l.x - Math.sign(l.x - p.x) * Math.min(Math.abs(l.x - p.x) / 2, l.w / 2)}
                      y2={l.y - Math.sign(l.y - p.y) * Math.min(Math.abs(l.y - p.y) / 2, l.h / 2)}
                      stroke={p.featured ? red : '#496b65'}
                    />
                  )}
                </g>
              )
            })}
            {[...points].reverse().map((p, i) => {
              const { name, featured, emphasis, x, y } = p
              const label = labels.get(name)
              const grade = memory && grades[memory[name]]
              const color = pinColor(name)
              const isSupplyPin = pins.has(name)
              const radius =
                grade || isSupplyPin ? 8.6 : emphasis || blind || hover === name ? 6.1 : compact ? 4.2 : 4.8
              const isDim =
                !isSupplyPin &&
                !blind &&
                ((selectedNames.size > 0 && !selectedNames.has(name)) ||
                  (endpoints.size > 0 && !endpoints.has(name))) &&
                name !== center
              return (
                <g
                  key={name}
                  transform={'translate(' + x + ',' + y + ')'}
                  className="jt-geo-pin"
                  role="button"
                  tabIndex={0}
                  opacity={isDim ? 0.53 : 1}
                  aria-label={
                    blind && !focus
                      ? '地圖標記 ' + (i + 1)
                      : describePlace(name) + (grade ? '，' + memory![name] : '')
                  }
                  onClick={() => onPlace(name)}
                  onKeyDown={(e) => activate(e, () => onPlace(name))}
                  onMouseEnter={() => setHover(name)}
                  onMouseLeave={() => setHover('')}
                  onFocus={() => setHover(name)}
                  onBlur={() => setHover('')}
                >
                  <circle className="jt-geo-hit" r={compact ? 12 : 10} fill="transparent" />
                  {featured && (
                    <circle r={compact ? 12 : 15} fill="none" stroke={memory ? color : red} strokeWidth="1.4" />
                  )}
                  {hover === name && <circle r={11} fill="none" stroke={ink} strokeWidth={1.65} />}
                  {featured && !memory && !isSupplyPin ? (
                    <>
                      <circle r={compact ? 8 : 10} stroke={paper} strokeWidth={2.5} fill={red} />
                      <circle r="2.8" fill={paper} />
                    </>
                  ) : (
                    <g
                      fill={memory && !grade ? paper : color}
                      stroke={memory && !grade ? color : paper}
                      strokeWidth={1.5}
                    >
                      {shape(name) === 'place' || blind || grade ? (
                        <circle r={radius} />
                      ) : (
                        <rect
                          width={radius * 1.8}
                          height={radius * 1.8}
                          x={-0.9 * radius}
                          y={-0.9 * radius}
                          transform={shape(name) === 'sea' ? 'rotate(45)' : undefined}
                          rx={1.1}
                        />
                      )}
                    </g>
                  )}
                  {grade && (
                    <text className="jt-geo-mark" y={0.6}>
                      {grade.mark}
                    </text>
                  )}
                  {label && (
                    <g transform={'translate(' + (label.x - x) + ',' + (label.y - y) + ')'}>
                      <rect
                        x={-label.w / 2}
                        y={-label.h / 2}
                        width={label.w}
                        height={label.h}
                        rx={3}
                        stroke={label.badge ? (memory ? color : red) : 'none'}
                        strokeWidth={1.25}
                        fill={label.badge ? paper : 'transparent'}
                      />
                      <text
                        className={'jt-geo-label' + (label.badge ? ' jt-geo-feature' : '')}
                        fontSize={label.size}
                        y=".03em"
                        fill={label.badge && memory ? color : ink}
                      >
                        {name}
                      </text>
                    </g>
                  )}
                </g>
              )
            })}
            {heading && (
              <g
                transform={'translate(' + tooltipX + ',' + tooltipY + ')'}
                pointerEvents="none"
                aria-hidden="true"
              >
                <rect x={-tooltipWidth / 2} y={-15} width={tooltipWidth} height={30} rx={4} fill={green} />
                <text fill={paper} textAnchor="middle" dominantBaseline="central" fontSize="14">
                  {heading}
                </text>
              </g>
            )}
          </>
        )}
      </svg>
      {!chart && (
        <div className="jt-geo-status" role="status">
          {error ? (
            <button
              type="button"
              onClick={() => {
                setError(false)
                setAttempt((v) => v + 1)
              }}
            >
              <RefreshCw size={16} /> 無法載入圖資，重新嘗試
            </button>
          ) : (
            '正在展開世界地圖…'
          )}
        </div>
      )}
      <div className="jt-geo-tools" role="group" aria-label="地圖縮放">
        <button
          type="button"
          aria-label="放大地圖"
          title="放大"
          disabled={t.k >= 32}
          onClick={() => changeZoom(1.65)}
        >
          <Plus />
        </button>
        <button
          type="button"
          aria-label="縮小地圖"
          title="縮小"
          disabled={t.k <= 1}
          onClick={() => changeZoom(1 / 1.65)}
        >
          <Minus />
        </button>
        <button
          type="button"
          aria-label="還原世界全圖視角"
          title="還原世界全圖視角"
          onClick={() => changeZoom(0)}
        >
          <Maximize size={18} />
        </button>
      </div>
      {!blind && <span className="jt-geo-credit">Natural Earth</span>}
    </div>
  )
}
