import assert from 'node:assert/strict'
import test from 'node:test'
import { allStories, defs, normalize, stories } from '../src/model'

const additions = `
  汽車 稻米 原油 液化天然氣 OPEC 量化寬鬆 中間財 轉口貿易
  煤 鐵礦石 頁岩氣 水力壓裂 總生育率 半導體 糧食自給率 LNG 生質酒精
  小麥 銅 玉米 高齡化 移工 黃豆 石油危機 蘇伊士運河 直接投資
  工業用水 太陽能 棕櫚油 地熱發電 工作年齡人口 輪作 五年計畫 亞洲金融危機
  油當量 ETF 財閥 天然橡膠 出口導向 主權債務 石油禁運 智慧農業
  延噸公里 綠色革命 共同農業政策 石油輸出國家組織 初級能源 輸入性通膨 結轉庫存 實質GDP
`
  .trim()
  .split(/\s+/)

const originalTerms = new Set(stories.flatMap((s) => s.terms))

test('四書新增的 50 個常用詞均可從至少兩篇書段查到完整釋義', () => {
  const frequency = new Map<string, number>()
  for (const story of allStories) {
    for (const term of new Set(story.terms)) frequency.set(term, (frequency.get(term) ?? 0) + 1)
  }
  assert.equal(additions.length, 50)
  assert.equal(new Set(additions).size, 50)
  for (const term of additions) {
    assert(!originalTerms.has(term), term)
    assert((frequency.get(term) ?? 0) >= 2, term)
    assert(Object.hasOwn(defs, term), term)
    assert.match(defs[term], /^\S.+。$/u, term)
  }
  for (const [term, count] of frequency) if (count > 2) assert(defs[term]?.trim(), term)
})

test('2020 年版原有的 214 個詞條仍可查找，新舊名稱和縮寫都能獨立查讀', () => {
  assert.equal(originalTerms.size, 214)
  for (const term of originalTerms) assert(defs[term]?.trim(), term)
  assert.match(defs['石油輸出國組織'], /OPEC/)
  assert.match(defs['石油輸出國家組織'], /OPEC/)
  assert.match(defs.OPEC, /石油輸出國家組織/)
  assert.match(defs.LNG, /液化天然氣/)
  assert.match(defs['液化天然氣'], /再氣化/)
  assert.equal(normalize('實質 GDP'), normalize('實質GDP'))
  assert.equal(normalize('大豆'), normalize('黃豆'))
})
