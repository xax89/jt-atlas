import assert from 'node:assert/strict'
import test from 'node:test'
import { allStories, locations } from '../src/model'
import { blankScope, byScope, goodsName, items, productMap, products } from '../src/shelf'
import { productGroups, sourceNote, stages, supplyChain, supplyLinks, supplyRole } from '../src/supply'

test('商品分類包含全部 48 項，別名不產生重複按鈕', () => {
  assert.deepEqual(productGroups.map((g) => g.title), ['農產品', '能源', '金屬礦產', '工業品'])
  const names = productGroups.flatMap((g) => g.names)
  assert.equal(names.length, 48)
  assert.deepEqual(names.sort(), [...products].sort())
  assert(productGroups[0].names.includes(goodsName('大豆')))
  assert(productGroups[2].names.includes('銅'))
})

test('每個商品按環節篩選都能找回書中對應的國家、角色與出處', () => {
  for (const product of products) {
    const full = supplyChain(product)
    const facts = items.flatMap((entry) =>
      Object.entries(entry.goods || {})
        .filter(([key]) => goodsName(key) === product)
        .flatMap(([, places]) =>
          Object.entries(places).flatMap(([name, labels]) =>
            labels.split('、').map((label) => {
              const role = supplyRole(label)
              assert(role, [product, name, label].join(' '))
              return { entry, name, label, role }
            }),
          ),
        ),
    )
    assert.match(full.summary, /^[^。！？]+[。！？]$/, product)
    assert.equal(full.sources.length, new Set(facts.map((f) => f.entry)).size, product)
    assert.deepEqual(new Set(full.filters), new Set(facts.map((f) => f.role.label)), product)
    for (const filter of ['', ...full.filters]) {
      const data = supplyChain(product, filter)
      const expected = facts.filter((f) => !filter || f.role.label === filter)
      assert.deepEqual(new Set(Object.keys(data.colors)), new Set(expected.map((f) => f.name)), product + filter)
      for (const column of data.columns) {
        const matches = expected.filter((f) => f.role.stage === column.key)
        assert.equal(column.countries.length, new Set(matches.map((f) => f.name)).size)
        for (const country of column.countries) {
          const { name, labels, sources } = country
          const specific = matches.filter((f) => f.name === name)
          assert(locations[name] && data.colors[name].includes(column.color), product + name)
          assert.deepEqual(new Set(labels), new Set(specific.map((f) => f.label)), product + name)
          assert.deepEqual(new Set(sources), new Set(specific.map((f) => f.entry)), product + name)
        }
      }
    }
  }
})

test('橡膠的原生地、交易及定價均可篩選，只有馬來西亞出口另有出處', () => {
  for (const role of ['交易', '定價', '交易所']) assert.equal(supplyRole(role)?.label, '交易・定價')
  assert.equal(supplyRole('原生地')?.label, '產地')
  const rubber = supplyChain('天然橡膠')
  assert.match(rubber.summary, /南美洲.*東南亞.*重型輪胎/)
  assert.deepEqual(rubber.sources.map((s) => s.id), ['c-22', 'b-37'])
  assert.equal(sourceNote(rubber.sources[1], '天然橡膠'), '馬來西亞出口另見')
  assert.deepEqual(rubber.colors.馬來西亞, stages.map((s) => s.color))
  assert.deepEqual(rubber.columns.flatMap((c) => c.countries.filter((p) => p.sources.length > 1).map((p) => p.name)), ['馬來西亞'])
  assert.deepEqual(supplyChain('天然橡膠', '產地').colors.巴西, [stages[0].color])
  const market = supplyChain('天然橡膠', '交易・定價').columns[1]
  assert.deepEqual(market.countries.map((p) => [p.name, p.labels, p.sources[0].id]), [
    ['馬來西亞', ['定價'], 'c-22'],
    ['新加坡', ['交易'], 'c-22'],
  ])
})

function mapped(product: string, ids?: string[]) {
  const stories = allStories
    .filter((s) => (!ids || ids.includes(s.id)) && byScope(s, { ...blankScope, product }))
    .map((s) => productMap(s, product))
  const data = supplyChain(product, '', new Set(stories.map((s) => s.id)))
  return { ...data, links: supplyLinks(stories, data.colors) }
}

test('地圖與三欄名單一致，橡膠、黃豆和銅各只有一條有出處的供應箭頭', () => {
  for (const [product, size, counts, id, from, to] of [
    ['天然橡膠', 10, [7, 2, 5], 'c-22', '泰國', '中國'],
    ['黃豆', 9, [8, 1, 4], 'b-27', '巴西', '中國'],
    ['銅', 8, [7, 0, 4], 'b-26', '智利', '日本'],
  ] as const) {
    const data = mapped(product)
    assert.deepEqual(data.colors, supplyChain(product).colors)
    assert.equal(Object.keys(data.colors).length, size)
    assert.deepEqual(data.columns.map((c) => c.countries.length), counts)
    assert.deepEqual(data.links, [{ from, to, type: '供應', id }])
    if (product !== '天然橡膠') assert(data.sources[0].summary.startsWith(data.summary))
  }
  assert.deepEqual(mapped('黃豆').colors.荷蘭, [stages[0].color, stages[2].color])
})

test('地圖尊重書目篩選，沒有雙邊資料時僅著色，並區分同章的不同商品', () => {
  const rubber = mapped('天然橡膠', ['b-37'])
  assert.deepEqual(rubber.colors, { 馬來西亞: [stages[0].color] })
  assert.deepEqual(rubber.links, [])
  assert.deepEqual(mapped('銅', ['c-04']).links, [])
  assert.deepEqual(mapped('原油', ['b-36']).links, [{ from: '俄羅斯', to: '荷蘭', type: '供應', id: 'b-36' }])
  assert.deepEqual(mapped('石油產品', ['b-36']).links, [{ from: '荷蘭', to: '德國', type: '供應', id: 'b-36' }])
})
