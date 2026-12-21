import assert from 'node:assert/strict'
import test from 'node:test'
import {
  baseCards,
  fullDeck,
  cardKinds,
  chapter,
  defs,
  findStory,
  generate,
  grades,
  locations,
  normalize,
  period,
  personalCards,
  searchStory,
  source,
  status,
  stories,
  topics,
} from '../src/model'
import type { Answer, Card, Doc, Grade, Story } from '../src/model'

// 2020 年版的印刷目錄。每題可有多個事件，時間軸可另引其他篇章。
const starts = [
  28, 31, 37, 42, 47, 56, 62, 67, 70, 76, 80, 86, 92, 95, 101, 109, 113, 117, 122, 128, 143, 147, 151, 154, 162,
  166, 173, 179, 189, 195, 200, 207, 212, 217, 225, 233, 238, 244, 248, 255, 263, 270, 277, 283, 289, 294, 301,
  308, 313, 317, 322, 326, 330, 335, 341, 345, 351, 356, 361, 365, 370, 375, 380, 385, 390, 394, 400,
]
const topicEnd = (n: number) => (n === 28 ? 184 : n === 47 ? 306 : (starts[n] ?? 407))

function story(id: string): Story {
  const item = findStory(id)
  assert.ok(item, '找不到事件 ' + id)
  return item
}

test('目錄 67 題都有事件，每個事件的識別碼唯一', () => {
  assert.equal(topics.length, 67)
  assert.equal(starts.length, topics.length)
  assert.ok(topics.every((t) => t.trim()))
  assert.deepEqual(new Set(stories.map((s) => s.n)), new Set(topics.map((_, i) => i + 1)))
  assert.equal(new Set(stories.map((s) => s.id)).size, stories.length)
  for (const s of stories) {
    assert.ok(s.id.trim() && s.title.trim() && s.summary.trim() && s.detail.trim(), s.id)
    assert.equal(findStory(s.id), s)
  }
})

test('主頁在所屬議題，來源列出正確篇章、書頁及 PDF 頁序', () => {
  for (const s of stories) {
    const part = s.n <= 28 ? '政治' : s.n <= 47 ? '經濟' : '社會'
    assert.equal(chapter(s.n), part)
    assert.ok(
      Number.isInteger(s.page) && s.page >= starts[s.n - 1] && s.page < topicEnd(s.n),
      s.id + ' 書頁 ' + s.page + ' 不在第 ' + s.n + ' 題',
    )
    const label = source(s)
    assert.ok(label.includes('2020 年版') && label.includes(part + '篇 ' + String(s.n).padStart(2, '0')), label)
    assert.ok(label.includes('書頁 ' + s.page + ' / PDF ' + (s.page + 4)), label)
    assert.ok(s.time.length, s.id)
    for (const [when, detail, page] of s.time) {
      assert.ok(when.trim() && detail.trim(), s.id)
      assert.ok(Number.isInteger(page) && page > 0 && page + 4 <= 420, s.id + ' 時間軸書頁 ' + page)
    }
  }
})

test('地點都有有效座標，所有角色、詞條與連線都能在該事件中解析', () => {
  const types = new Set(['互動', '影響', '比較', '地點'])
  for (const [place, [lon, lat, iso, aliases]] of Object.entries(locations)) {
    assert.ok(place.trim())
    assert.ok(Number.isFinite(lon) && Math.abs(lon) <= 180, place)
    assert.ok(Number.isFinite(lat) && Math.abs(lat) <= 90, place)
    assert.match(iso, /^(?:\d{3})?$/, place)
    assert.equal(typeof aliases, 'string')
  }
  for (const s of stories) {
    assert.equal(new Set(s.terms).size, s.terms.length, s.id + ' 重複詞條')
    for (const term of s.terms) {
      assert.ok(term.trim() && defs[term]?.trim(), s.id + ' 缺少釋義 ' + term)
      assert.ok(searchStory(s, term), s.id + ' 查不到 ' + term)
    }
    const links = new Set<string>()
    for (const [from, to, type] of s.links) {
      const key = [from, to, type].join('/')
      assert.ok(types.has(type) && from !== to, s.id + ' ' + key)
      assert.ok(s.places[from] && s.places[to], s.id + ' 連線缺少端點 ' + key)
      assert.ok(!links.has(key), s.id + ' 重複連線 ' + key)
      links.add(key)
    }
    for (const [place, role] of Object.entries(s.places)) {
      assert.ok(locations[place] && role.trim(), s.id + ' ' + place)
      assert.ok(searchStory(s, place), s.id + ' 查不到 ' + place)
    }
  }
})

test('台日協商、會談地點、匯率影響三類連線的語意與方向', () => {
  const fish = story('fisheries'),
    summit = story('ma-xi'),
    yen = story('yen')
  assert.ok(fish.links.some(([a, b, t]) => t === '互動' && [a, b].includes('台灣') && [a, b].includes('日本')))
  assert.ok(fish.links.some(([a, b, t]) => t === '地點' && [a, b].includes('東海')))
  for (const who of ['台灣', '中國']) {
    assert.ok(
      summit.links.some(([a, b, t]) => t === '地點' && [a, b].includes(who) && [a, b].includes('新加坡')),
    )
  }
  assert.ok(yen.links.some(([a, b, t]) => a === '日本' && b === '台灣' && t === '影響'))
  assert.equal(fish.page, 94)
  assert.equal(summit.page, 95)
  assert.equal(yen.page, 288)
  assert.ok(searchStory(fish, '臺 灣'))
  assert.ok(searchStory(fish, '釣魚臺'))
  assert.equal(normalize(' B B C '), 'bbc')
})

test('時間範圍按年份取起訖，不受輸入順序與重複年份影響', () => {
  const sample = story('fisheries')
  assert.equal(
    period({
      ...sample,
      time: [
        ['2015', '甲', 94],
        ['2013', '乙', 94],
        ['2015', '丙', 94],
      ],
    }),
    '2013–2015',
  )
  assert.equal(
    period({
      ...sample,
      time: [
        ['2013', '甲', 94],
        ['2013', '乙', 94],
      ],
    }),
    '2013',
  )
  assert.equal(period({ ...sample, time: [['書中觀察', '甲', 94]] }), '年代未定')
})

test('自動製卡涵蓋六種題型，考點可定位，題目不直接寫出盲測答案', () => {
  const kinds = new Set(['問答', '填空', '因果', '地圖', '關係', '比較'])
  assert.deepEqual(new Set(cardKinds), kinds)
  assert.deepEqual(new Set(baseCards.map((c) => c.kind)), kinds)
  assert.equal(new Set(baseCards.map((c) => c.id)).size, baseCards.length)
  assert.deepEqual(stories.flatMap(generate), baseCards)
  const mapPrompts = new Set<string>()
  for (const c of baseCards) {
    const s = story(c.story)
    assert.ok(c.id.trim() && c.q.trim() && c.a.trim(), c.id)
    assert.equal(c.tag, chapter(s.n))
    if (c.place) assert.ok(locations[c.place] && s.places[c.place], c.id)
    if (c.kind === '地圖') {
      assert.ok(c.place && c.a.includes(c.place), c.id)
      assert.ok(!c.q.includes(c.place), c.id + ' 題目洩漏地名')
      const key = c.story + '/' + c.q
      assert.ok(!mapPrompts.has(key), c.id + ' 線索重複')
      mapPrompts.add(key)
    }
    if (c.kind === '填空') assert.ok(c.q.includes('＿＿'), c.id)
    if (c.kind === '比較') assert.equal(c.a.split('\n').length, 2, c.id)
  }
  assert.ok(baseCards.some((c) => c.story === 'ma-xi' && c.kind === '地圖' && c.place === '新加坡'))
})

test('沒有年份、關係或因果線索時，略過無法成立的題型', () => {
  const sample: Story = {
    ...story('fisheries'),
    time: [['書中觀察', '無年份', 94]],
    links: [],
    places: {},
    detail: '背景概述',
  }
  assert.deepEqual(
    generate(sample).map((c) => c.kind),
    ['問答'],
  )
})

function rated(card: Card, grade: Grade): Answer {
  return { card: card.id, grade, date: 1 }
}
const six = Array.from({ length: 6 }, (_, i): Card => ({
  id: 'local-' + i,
  story: '',
  kind: '問答',
  q: '問題',
  a: '答案',
  place: '台灣',
  tag: '',
}))
function scores(...values: Grade[]): Doc {
  return Object.fromEntries(values.map((g, i) => ['rate:' + six[i].id, rated(six[i], g)]))
}

test('自評只有三種，沒有評分留空，忘記達已評的一半即標紅', () => {
  assert.deepEqual(grades, ['忘記', '還不熟', '已熟悉'])
  const cases: [Grade[], Grade | ''][] = [
    [[], ''],
    [['忘記'], '忘記'],
    [['忘記', '已熟悉'], '忘記'],
    [['忘記', '忘記', '已熟悉', '還不熟'], '忘記'],
    [['忘記', '已熟悉', '還不熟', '已熟悉'], '還不熟'],
    [['已熟悉', '已熟悉', '已熟悉', '已熟悉', '已熟悉'], '還不熟'],
    [['已熟悉', '已熟悉', '已熟悉', '已熟悉', '已熟悉', '還不熟'], '還不熟'],
    [Array<Grade>(6).fill('已熟悉'), '已熟悉'],
  ]
  for (const [ratings, expected] of cases) {
    const result = status(six, scores(...ratings), '台灣')
    assert.equal(result.grade, expected, JSON.stringify(ratings))
    assert.equal(result.total, six.length)
    assert.equal(result.seen, ratings.length)
    assert.equal(result.fails, ratings.filter((g) => g === '忘記').length)
  }
})

test('只計算該地考點的最近評分，手動覆寫及重設不修改作答', () => {
  const cards = [...six, { ...six[0], id: 'other', place: '日本' }, { ...six[1], id: 'concept', place: '' }]
  const data: Doc = {
    ...scores('忘記'),
    'rate:other': rated(cards[6], '忘記'),
    'rate:concept': rated(cards[7], '忘記'),
  }
  data['rate:' + six[0].id] = rated(six[0], '已熟悉')
  const auto = status(cards, data, '台灣')
  assert.equal(auto.total, 6)
  assert.equal(auto.seen, 1)
  assert.equal(auto.fails, 0)
  assert.equal(auto.grade, '還不熟')
  const snapshot = structuredClone(data)
  for (const g of grades) {
    const manual = status(cards, { ...data, 'override:台灣': g }, '台灣')
    assert.deepEqual(manual, { ...auto, grade: g, manual: g })
  }
  assert.equal(status(cards, { ...data, 'override:台灣': '' }, '台灣').grade, auto.grade)
  assert.deepEqual(data, snapshot)
})

test('個人修改沿用識別碼，重建卡庫不重複、不復活刪卡，還原保留修改', () => {
  const original = baseCards[0]
  const before = structuredClone(original)
  const edit: Card = { ...original, q: '自訂題目', a: '個人答案', explanation: '註解', citation: '補充來源' }
  const added: Card = { ...edit, id: 'local-copy' }
  const data: Doc = { ['card:' + edit.id]: edit, ['card:' + added.id]: added }
  const current = personalCards(data)
  assert.equal(current.length, fullDeck.length + 1)
  assert.deepEqual(
    current.filter((c) => c.id === edit.id),
    [edit],
  )
  assert.deepEqual(
    current.filter((c) => c.id === added.id),
    [added],
  )
  for (const card of [edit, added]) data['delete:' + card.id] = true
  assert.ok(personalCards(data).every((c) => c.id !== edit.id && c.id !== added.id))
  assert.deepEqual(new Set(personalCards(data, true).map((c) => c.id)), new Set([edit.id, added.id]))
  const later = { ...edit, q: '同步後的題目' }
  data['card:' + edit.id] = later
  assert.ok(!personalCards(data).some((c) => c.id === edit.id))
  data['delete:' + edit.id] = false
  assert.deepEqual(
    personalCards(data).filter((c) => c.id === edit.id),
    [later],
  )
  assert.deepEqual(personalCards(data, true), [added])
  assert.deepEqual(
    personalCards({}).find((c) => c.id === edit.id),
    before,
  )
})
