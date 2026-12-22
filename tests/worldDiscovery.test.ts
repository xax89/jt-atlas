import assert from 'node:assert/strict'
import test from 'node:test'
import { pairs } from '../src/connections'
import { continents } from '../src/continents'
import { allStories, locations } from '../src/model'
import { readView, viewHash } from '../src/routes'
import { bookOf, titles } from '../src/shelf'
import { findPairs, pairRegions, worldFeatures, worldPairs, worldPicks } from '../src/worldDiscovery'

const six = continents.filter((c) => c.label !== '海域與組織')

test('六洲搜尋捷徑和選讀各涵蓋每洲，並能開啟對應的地點和文章', () => {
  assert.equal(worldPicks.length, six.length)
  for (const c of six) {
    const pick = worldPicks.find((p) => p.region === c.label)!
    assert(c.places.includes(pick.place) && locations[pick.place])
    assert(allStories.some((story) => story.places[pick.place]))
    assert(c.places.includes(Object.keys(pick.story.places)[0]))
    assert.equal(readView('#event=' + pick.story.id).id, pick.story.id)
  }
  assert.equal(new Set(worldPicks.map((p) => bookOf(p.story.id))).size, six.length)
})

test('首頁三組連結對應對讀前六題，涵蓋十四書六洲，保留全部原文與舊網址', () => {
  assert.equal(worldFeatures.length, 6)
  const opening = worldPairs.slice(0, 6)
  assert.deepEqual(opening.map((p) => p.key), worldFeatures.map((p) => p.key))
  assert.deepEqual(new Set(opening.flatMap((p) => p.refs.map(bookOf))), new Set(Object.keys(titles)))
  for (const c of six) assert(opening.some((p) => c.places.includes(p.place)))
  assert.equal(worldPairs.length, pairs.length)
  assert.deepEqual(new Set(worldPairs), new Set(pairs))
  const distinct = new Set(pairs.map((p) => p.place)).size
  assert.equal(new Set(worldPairs.slice(0, distinct).map((p) => p.place)).size, distinct)
  for (const { key, headline } of worldFeatures) {
    assert.equal(readView('#cross=' + key).cross, key)
    assert(findPairs(headline).some((p) => p.key === key))
  }
})

test('對讀可同時依地區、類別、書名篩選，分享只保留公開地區', () => {
  assert.deepEqual(findPairs(''), worldPairs)
  for (const region of pairRegions) {
    const hash = '#cross=&region=' + encodeURIComponent(region.label)
    const view = readView(hash)
    assert.equal(view.crossRegion, region.label)
    assert.equal(viewHash({ ...view, shelfQuery: '私人搜尋' }), hash)
    assert.deepEqual(findPairs('', '全部', region.label), worldPairs.filter((p) => region.places.includes(p.place)))
  }
  assert.equal(findPairs('日本學', '同一議題', '亞洲')[0].key, 'atlas-career')
  assert.equal(findPairs('肯亞', '同一議題', '非洲')[0].key, 'roses')
  assert.deepEqual(findPairs('肯亞', '同一議題', '大洋洲'), [])
  assert.equal(readView('#cross=&region=missing').crossRegion, '')
  assert.equal(viewHash(readView('#cross=roses&region=非洲')), '#cross=roses')
})
