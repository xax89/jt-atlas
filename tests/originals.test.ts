import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { allStories, defs, findStory, searchStory } from '../src/model'
import { bilingual, glossaryKeys, glossParts, hasOriginal, matchesGloss } from '../src/glossary'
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
  assert.deepEqual(
    parts.filter((p) => p.term).map((p) => p.term),
    ['石油輸出國家組織', 'OPEC+', 'OPEC'],
  )
  const mentions = glossParts('彭斯（Mike Pence）和彭斯。').filter((part) => part.term)
  assert.deepEqual(mentions.map((part) => part.suffix), ['（Mike Pence）', undefined])
  assert.equal(glossParts('彭斯 (Mike Pence)')[0].suffix, ' (Mike Pence)')
  const opec = '石油輸出國家組織（OPEC）'
  const repeated = glossParts(opec + '和' + opec).filter((part) => part.term)
  assert.equal(repeated[0].suffix, '（Organization of the Petroleum Exporting Countries, OPEC）')
  assert.equal(repeated[1].suffix, '（OPEC）')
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
import { countryParts } from '../src/countryParts'
test('詞條不會拆散國名、古國與網址，七書版的對照詞可搜尋', () => {
  const text = '英國債務、德國債權、蒙古帝國、印度帝國、俄國債務與國債、https://example.com/國債'
  const parts = glossParts(text)
  const flags = (s: string) =>
    countryParts(s)
      .filter((t) => t.flag)
      .map((t) => t.text)
  assert.deepEqual(
    parts.flatMap((t) => flags(t.text)),
    ['英國', '德國', '俄國'],
  )
  assert.deepEqual(
    parts.filter((t) => t.term).map((t) => t.term),
    ['蒙古帝國', '國債'],
  )
  assert(
    !glossParts('人們大都知道道瓊斯和一千瓦特。').some(
      (p) => p.term === '大都' || p.term === '瓊斯' || p.term === '瓦特',
    ),
  )
  for (const [word, search] of [
    ['蒸汽機', 'steam'],
    ['債務週期', 'debt cycle'],
    ['認知革命', 'cognitive revolution'],
  ])
    assert(matchesGloss(word, search), word)
})

test('每個可搜尋的詞條都有中文簡介，敘利亞的人物、組織和政權各有不同說明', () => {
  for (const key of glossaryKeys) {
    assert.ok(Object.hasOwn(defs, key), key)
    assert.match(defs[key], /[\p{Script=Han}].{10}/u, key)
  }
  assert.match(defs['阿薩德政權'], /父子/)
  assert.match(defs['沙姆解放組織'], /伊德利卜/)
  assert.match(defs['巴夏爾・阿薩德'], /前總統/)
  assert.equal(defs['巴夏爾・阿薩德'], defs['阿薩德'])
})
