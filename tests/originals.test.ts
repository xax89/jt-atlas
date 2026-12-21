import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { allStories, defs, findStory, searchStory } from '../src/model'
import { bilingual, glossParts, hasOriginal, matchesGloss } from '../src/glossary'
import media from '../src/glossaryMedia.json'

test('每本書的索引詞及釋義都有原文，原文也能查到對應詞條', () => {
  for (const key of new Set([...Object.keys(defs), ...allStories.flatMap((s) => s.terms)])) {
    assert.ok(hasOriginal(key), key)
  }
  assert.ok(matchesGloss('安倍晉三', 'Shinzo Abe'))
  assert.ok(searchStory(findStory('rivalry')!, 'Mike Pence'))
  assert.equal(bilingual('Spotify'), 'Spotify')
  assert.equal(bilingual('constructor'), 'constructor')
})

test('長詞、縮寫和既有對照不會拆開或重複標註', () => {
  const parts = glossParts('石油輸出國家組織（OPEC）和 OPEC+。OPEC 參加。')
  assert.deepEqual(parts.filter((p) => p.term).map((p) => p.term), ['石油輸出國家組織', 'OPEC+', 'OPEC'])
  assert.deepEqual(glossParts('彭斯（Mike Pence）和彭斯。').filter((p) => p.original), [])
  assert.ok(!glossParts('OECD 和 UNICEF').some((p) => p.term === 'OE' || p.term === 'ICE'))
  assert.ok(!glossParts('新加坡香格里拉酒店與種植蘋果的農民').some((p) => p.term))
  assert.ok(glossParts('蘋果與高通和解').some((p) => p.term === '蘋果'))
})

test('圖片均有本地檔案、圖源與授權', () => {
  for (const [key, p] of Object.entries(media)) {
    assert.ok(existsSync(new URL('../public/assets/' + p.file, import.meta.url)), key)
    assert.match(p.source, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/)
    assert.ok(p.license.trim(), key)
  }
  assert.equal(media['彭斯'].kind, 'portrait')
  assert.equal(media['聯合國'].kind, 'logo')
})
