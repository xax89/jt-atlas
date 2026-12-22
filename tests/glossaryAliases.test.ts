import assert from 'node:assert/strict'
import test from 'node:test'
import { canonicalTerm, glossaryKeys, glossParts, matchesGloss, originals, termNames } from '../src/glossary'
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
