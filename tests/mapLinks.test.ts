import assert from 'node:assert/strict'
import test from 'node:test'
import { mapLinks } from '../src/mapLinks'
import { findStory } from '../src/model'

test('從任一地點看馬習會，只顯示與該地相接的線，仍可切回完整事件', () => {
  const event = findStory('ma-xi')!
  const links = event.links.map(([from, to, type]) => ({ from, to, type, id: event.id }))
  assert.deepEqual(mapLinks(links, '台灣'), [links[0], links[1]])
  assert.deepEqual(mapLinks(links, '中國'), [links[0], links[2]])
  assert.deepEqual(mapLinks(links, '新加坡'), [links[1], links[2]])
  assert.deepEqual(mapLinks(links, '新加坡', true), links)
  assert.deepEqual(mapLinks(links, ''), links)
  assert.deepEqual(mapLinks(links, '巴西'), [])
})

test('只看直接關係時，保留雙向、不同角色和不同出處的平行線', () => {
  const links = [
    { from: '巴西', to: '中國', type: '供應', id: 'a' },
    { from: '中國', to: '日本', type: '比較', id: 'b' },
    { from: '中國', to: '巴西', type: '影響', id: 'c' },
    { from: '巴西', to: '中國', type: '供應', id: 'd' },
  ]
  const direct = mapLinks(links, '巴西')
  assert.deepEqual(direct, [links[0], links[2], links[3]])
  assert.equal(links.length, 4)
})
