import assert from 'node:assert/strict'
import test from 'node:test'
import { bilingual, canonicalTerm, glossaryKeys, glossParts, matchesGloss, originalOf, originals, termNames } from '../src/glossary'
import { glossaryAliases } from '../src/glossaryAliases'
import definitions from '../src/definitions.json'
import media from '../src/glossaryMedia.json'

test('同義詞的主詞、別名與各自的原文都能查到同一個入口', () => {
  const covered = new Set<string>()
  for (const [primary, aliases] of Object.entries(glossaryAliases)) {
    const names = [primary, ...aliases]
    assert.deepEqual(glossaryKeys.filter((key) => names.includes(key)), [primary])
    for (const name of names) {
      assert(!covered.has(name), '詞條不可重複分組 ' + name)
      covered.add(name)
      assert(Object.hasOwn(definitions, name) && Object.hasOwn(originals, name), name)
      assert.equal(canonicalTerm(name), primary)
      assert.deepEqual(termNames(name), names)
      assert(matchesGloss(primary, name), name)
      assert(matchesGloss(primary, originals[name]), name)
      assert(matchesGloss(name, primary), name)
    }
  }
  assert.deepEqual(glossaryKeys.flatMap(termNames).sort(), Object.keys(originals).sort())
  assert.deepEqual(termNames('未收錄的詞'), ['未收錄的詞'])
})

test('不同譯名在書中保留寫法，查詢與點擊合併到同一詞條', () => {
  for (const [primary, alias] of [
    ['石油輸出國組織', '石油輸出國家組織'],
    ['輸入性通膨', '輸入型通膨'],
  ]) {
    for (const q of [primary, alias]) {
      assert.deepEqual(glossaryKeys.filter((key) => matchesGloss(key, q)), [primary])
      const parts = glossParts(q)
      assert.equal(parts[0].text, q)
      assert.equal(parts[0].term, q)
      assert.equal(canonicalTerm(parts[0].term), primary)
    }
  }
  assert.equal(canonicalTerm('OPEC'), '石油輸出國組織')
  assert.equal(canonicalTerm('巴夏爾・阿薩德'), canonicalTerm('阿薩德'))
  assert.equal(new Set(Object.keys(media).map(canonicalTerm)).size, Object.keys(media).length)
})

test('縮寫、上位概念或同名原文不會誤併不同詞條', () => {
  for (const [a, b] of [
    ['OPEC', 'OPEC+'],
    ['BRICs', 'BRICS'],
    ['聯準會', '聯邦準備理事會'],
    ['東印度公司', '荷蘭東印度公司'],
    ['信用', '信貸'],
    ['石油危機', '1973年石油危機'],
    ['量化寬鬆', 'QE2'],
  ]) assert.notEqual(canonicalTerm(a), canonicalTerm(b), a + '／' + b)
})

test('主詞和別名各自附上英文，保留不同英譯且不重複相同的外文名稱', () => {
  for (const [main, aliases] of Object.entries(glossaryAliases)) {
    for (const key of [main, ...aliases]) {
      const translation = originalOf(key)
      assert.match(translation, /[a-z]/i, key)
      assert.equal(bilingual(key), translation === key ? key : key + '（' + translation + '）')
      if (/\p{Script=Han}/u.test(key)) assert.notEqual(bilingual(key), key)
      assert(matchesGloss(main, translation))
    }
  }
  assert.equal(bilingual('選擇性繁殖'), '選擇性繁殖（selective breeding）')
  assert.equal(bilingual('選擇育種'), '選擇育種（selective breeding）')
  assert.equal(bilingual('財政緊縮'), '財政緊縮（fiscal austerity）')
  assert.equal(bilingual('撙節政策'), '撙節政策（austerity measures）')
  assert.equal(bilingual('Homo sapiens'), 'Homo sapiens')
  assert.equal(bilingual('GMT'), 'GMT（Greenwich Mean Time）')
  assert.equal(bilingual('WIC'), 'WIC（Dutch West India Company）')
  assert.match(bilingual('荷蘭東印度公司'), /Dutch East India Company.*Vereenigde Oostindische Compagnie, VOC/)
  assert.equal(glossParts('選擇性繁殖（selective breeding）').map((p) => p.text + (p.suffix || '')).join(''),
    '選擇性繁殖（selective breeding）')
})
