import { countryCodes } from './countryCodes'

export type CountryPart = { text: string; flag?: string }

const toFlag = (code: string) => String.fromCodePoint(...[...code].map((c) => c.charCodeAt(0) - 65 + 0x1f1e6))
const flags = new Map(Object.entries(countryCodes).map(([name, code]) => [name, toFlag(code)]))
for (const name of ['南北韓', '兩韓']) flags.set(name, '🇰🇷🇰🇵')

// Consume the whole expression first. E.g. 開發中國家 isn't a reference to 中國,
// and 白俄羅斯 is a country in its own right, not a prefix followed by 俄羅斯.
const skip = [
  '新幾內亞島',
  '開發中國家',
  '發展中國家',
  '歐美國家',
  '拉美國家',
  '南美國家',
  '北美國家',
  '中美國家',
  '以南非洲',
  '北愛爾蘭',
  '喬治亞州',
  '韓國瑜',
  '卡達菲',
  '格瑞那達省',
  '朝鮮半島',
  '朝鮮王朝',
  '朝鮮時代',
  '朝鮮獨立運動',
  '朝鮮自主性',
  '台灣海峽',
  '臺灣海峽',
  '印度洋',
  '印度教',
  '印度半島',
  '日本列島',
  '衣索比亞高原',
  '伊朗高原',
  '孟加拉地區',
  '蒙古軍',
  '蒙古人',
  '蒙古騎兵',
  '蒙古勢力',
  '蒙古西征',
  '印度河',
  '印度支那',
  '印度次大陸',
  '沙烏地阿美',
  '蒙古高原',
  '蒙古帝國',
  '羅馬帝國',
  '古埃及',
  '古希臘',
  '古印度',
  '古中國',
  '大英帝國',
  '新愛爾蘭島',
  '喀拉卡達山脈',
  '喀拉卡達',
  '沿海地帶',
  '荷屬東印度',
  '古代中國',
  '俄羅斯帝國',
  '印度帝國',
  '魏瑪德國',
  '英屬孟加拉',
  '蒙古統治',
  '蒙古擴張',
  '蒙古的驛路',
  '蒙古諸汗國',
  '蒙古模式',
  '十三世紀蒙古',
  '希臘語',
  '印度數字',
  '義大利麵',
  '印度菜',
  '墨西哥市',
  '印尼盾',
  '古巴比倫',
  '新墨西哥州',
  '西印度公司',
  '章中國際',
  '東印度公司',
  '東印度群島',
  '西印度群島',
  '西印度洋',
  '約旦河',
  '孟加拉灣',
  '墨西哥灣',
  '幾內亞灣',
  '泰國灣',
  '亞丁灣',
  '波斯灣',
  '東中國海',
  '南中國海',
  '內蒙古',
  '外蒙古',
  '南北葉門',
  '南葉門',
  '北葉門',
  '東巴基斯坦',
  '西巴基斯坦',
  '英屬印度',
  '捷克斯洛伐克',
  '奧匈帝國',
  '馬其頓王國',
  '南斯拉夫',
  '加勒比海地區',
  '南海地圖',
  '東海地圖',
  '沿海地區',
  '波羅的海地區',
  '紅海地區',
  '黑海地區',
  '地中海地區',
  '南海地區',
  '東海地區',
  '南海地緣',
  '東海地緣',
  '裏海地區',
]
const escapeRegExp = (name: string) => name.replace(/[.*+?^$()|[\]\\{}]/g, '\\$&')
const options = [...flags.keys(), ...skip].sort((a, b) => b.length - a.length).map(escapeRegExp)
// Leave pasted URLs intact. Keep 日本 in 日本海洋研究開發機構, but not 日本海 itself.
const matcher = new RegExp(
  String.raw`https?:\/\/[^\s，。！？、；「」]+|日本海(?!洋)|` + options.join('|'),
  'gu',
)

// In a timeline, short names can describe several countries. Match only known
// diplomatic or historical contexts, never individual characters in ordinary prose.
const shortNames: [string, string, string][] = [
  ['印巴', 'IN PK', '分治|戰爭|交火|在喀什米爾'],
  ['台美', 'TW US', '往來|高階|合辦'],
  ['台韓', 'TW KR', '斷交|的瑜亮情結'],
  ['台日', 'TW JP', '漁業|簽訂'],
  ['日韓', 'JP KR', '關係|的恩怨情仇'],
  ['美中', 'US CN', '競合|兩國|角力|互設|關稅|領袖|約定|宣布'],
  ['美韓', 'US KR', '同盟|自貿|自由貿易'],
  ['美朝', 'US KP', '領袖|領導人|河內峰會'],
  ['美墨加', 'US MX CA', '協定'],
  ['美墨', 'US MX', '邊境'],
  ['美印', 'US IN', '關稅'],
  ['以巴', 'IL PS', '和談|雙方'],
  ['以敘', 'IL SY', '簽署'],
  ['俄烏', 'RU UA', '完成|戰爭'],
  ['中英', 'CN GB', '談判|聯合聲明'],
  ['中俄', 'CN RU', '發表'],
  ['中印', 'CN IN', '人口'],
  ['日中', 'JP CN', '企業'],
  ['英美', 'GB US', '選票|兩國|銀行|開放'],
  ['英法', 'GB FR', '和以色列'],
  ['敘土', 'SY TR', '邊境'],
  ['美、中、日、俄', 'US CN JP RU', '與兩韓'],
  ['美、中、英、法、俄、德', 'US CN GB FR RU DE', '等談判方'],
  ['中、日、韓、澳、紐', 'CN JP KR AU NZ', '共'],
]
const shortFlags = new Map(shortNames.map(([name, codes]) => [name, codes.split(' ').map(toFlag)]))
const timelineMatcher = new RegExp(
  [matcher.source, ...shortNames.map(([name, , context]) => escapeRegExp(name) + '(?=' + context + ')')].join('|'),
  'gu',
)

// A glossary label may contain a complete country name, but must never
// split a country, a historical name or a place excluded from flagging.
export function protectedNameBreaks(value: string) {
  const positions = new Set<number>()
  for (const token of value.matchAll(matcher)) {
    const left = token.index,
      right = left + token[0].length
    for (let i = left + 1; i < right; i++) positions.add(i)
  }
  return positions
}

export function countryParts(value: string, context?: 'timeline'): CountryPart[] {
  const parts: CountryPart[] = []
  let start = 0
  const timeline = context === 'timeline'
  for (const match of value.matchAll(timeline ? timelineMatcher : matcher)) {
    const text = match[0]
    const group = timeline ? shortFlags.get(text) : undefined
    const flag = flags.get(text) || group?.join('')
    if (!flag) continue
    const pos = match.index!
    const end = pos + text.length
    if (pos > start) parts.push({ text: value.slice(start, pos) })
    const existing =
      value
        .slice(Math.max(0, pos - 24), pos)
        .trimEnd()
        .endsWith(flag) ||
      value
        .slice(end, end + 24)
        .trimStart()
        .startsWith(flag)
    if (group && text.includes('、') && !existing) {
      text.split('、').forEach((name, i) => {
        if (i) parts.push({ text: '、' })
        parts.push({ text: name, flag: group[i] })
      })
    } else parts.push({ text, flag: existing ? '' : flag })
    start = end
  }
  if (start < value.length) parts.push({ text: value.slice(start) })
  return parts
}
