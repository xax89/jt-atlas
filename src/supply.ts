import { goodsName, items, products } from './shelf'
import type { Item } from './shelf'
import type { Story } from './model'

export const stages = [
  { key: 'origin', label: '種植・產地', short: '產地', color: '#24745b' },
  { key: 'market', label: '交易・定價', short: '交易', color: '#aa5a16' },
  { key: 'use', label: '進口・消費', short: '消費', color: '#345fa1' },
] as const

const categories = {
  農產品: '天然橡膠 黃豆 稻米 小麥 玉米 穀物 碎米 南瓜 馬鈴薯 花生 棕櫚油 茶葉 咖啡 可可 糖 棉花 黃麻 羊毛 木材 玫瑰 牛肉 豬肉 蝦 水產品',
  能源: '原油 天然氣 煤 石油產品 汽油 地熱',
  金屬礦產: '銅 鐵礦石 鋁 鋰 鉛 鎳 錫 鋅 黃金 白銀 鉑金 鈀金',
  工業品: '粗鋼 汽車 電動車 船舶 工業機器人 電機設備',
}
export const productGroups = Object.entries(categories).map(([title, list]) => ({
  title,
  names: list.split(' ').filter((p) => products.includes(p)),
}))

// Keep the original role wording, even when two roles share a filter or column.
const roles = [
  { stage: 'origin', label: '產地', test: /原生地|生產|種植|栽培|開採|礦藏|儲量|產區|資源|蘊藏|建造|育種|輪作|養殖/ },
  { stage: 'origin', label: '加工', test: /壓榨|加工|煉製|冶煉|製造|精煉|回收|製糖|紡織|紡紗|研磨/ },
  { stage: 'origin', label: '出口', test: /出口|^供應$/ },
  { stage: 'market', label: '交易・定價', test: /交易所|交易|定價|拍賣|補貼|調節產量|儲備|庫存|登記/ },
  { stage: 'market', label: '轉運', test: /中轉|轉運|集散|轉口/ },
  { stage: 'use', label: '進口', test: /進口|輸入/ },
  { stage: 'use', label: '消費', test: /需求|消費|使用|持有|所有|發電|燃燒|汽車供應中斷/ },
] as const

export const supplyRole = (text: string) => roles.find((r) => r.test.test(text))
type Field = { name: string; text: string; role: typeof roles[number]; entry: Item }
type Country = { name: string; labels: string[]; sources: Item[] }

function productPlaces(entry: Item, product: string) {
  return Object.entries(entry.goods || {}).find(([key]) => goodsName(key) === product)?.[1]
}

export function sourceNote(entry: Item, product: string) {
  const facts = Object.entries(productPlaces(entry, product) || {})
  return facts.length === 1 ? facts[0].join('') + '另見' : ''
}

function overview(product: string, sources: Item[]) {
  if (!sources.length) return ''
  // This short introduction combines the origin and use described in the rubber chapter.
  if (product === '天然橡膠')
    return '橡膠樹源自南美洲，主產地集中在東南亞，重型輪胎尤其倚賴天然膠。'
  const sentences = sources.flatMap((s) => s.summary.match(/[^。！？]+[。！？]?/g) || [])
  const alias: Record<string, string> = {
    棕櫚油: '油棕', 工業機器人: '機器人', 茶葉: '茶', 咖啡: '阿拉比卡', 牛肉: '牛隻', 穀物: '庫存率',
    水產品: '水產', 蝦: '養殖', 棉花: '原棉', 天然氣: '跨海運氣', 原油: '產油國',
  }
  const sentence = sentences.find((s) => goodsName(s).includes(product) || (alias[product] && s.includes(alias[product])))
  if (sentence) return sentence
  // A chapter on several commodities may never name this one in its summary.
  const facts = productPlaces(sources[0], product)
  const places = Object.entries(facts || {}).slice(0, 3).map(([name, role]) => name + '（' + role + '）')
  return places.length ? '書中提到的' + product + '供應鏈包括' + places.join('、') + '。' : sentences[0] || ''
}

export function supplyChain(product: string, filter = '', allowed?: Set<string>) {
  const fields: Field[] = []
  // The broadest source is the default citation and first choice for each country.
  const entries = items
    .filter((entry) => !allowed || allowed.has(entry.id))
    .flatMap((entry) => {
      const places = productPlaces(entry, product)
      return places ? [{ entry, places: Object.entries(places) }] : []
    })
    .sort((a, b) => b.places.length - a.places.length)
  const sources = entries.map(({ entry }) => entry)
  const summary = overview(product, sources)
  for (const { entry, places } of entries) {
    for (const [name, value] of places) {
      for (const text of value.split('、')) {
        const role = supplyRole(text)
        if (role) fields.push({ name, text, role, entry })
      }
    }
  }
  const filters = roles.filter((r) => fields.some((f) => f.role === r)).map((r) => r.label)
  const colors: Record<string, string[]> = {}
  const columns = stages.map((stage) => {
    const countries = new Map<string, Country>()
    for (const { name, text, role, entry } of fields) {
      if (role.stage !== stage.key || (filter && filter !== role.label)) continue
      if (!countries.has(name)) {
        countries.set(name, { name, labels: [], sources: [] })
        colors[name] ??= []
        colors[name].push(stage.color)
      }
      const country = countries.get(name)!
      if (!country.labels.includes(text)) country.labels.push(text)
      if (!country.sources.includes(entry)) country.sources.push(entry)
    }
    return { ...stage, countries: [...countries.values()] }
  })
  return { summary, sources, filters, columns, colors }
}

// Only productMap's documented bilateral supplies have a direction. A ranking
// or two places in the same column is never evidence for adding another arrow.
export function supplyLinks(stories: Story[], colors: Record<string, string[]>) {
  return stories.flatMap((s) =>
    s.links
      .filter(([a, b, type]) => type === '供應' && colors[a] && colors[b])
      .map(([from, to, type]) => ({ from, to, type, id: s.id })),
  )
}
