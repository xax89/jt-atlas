import { createContext, Fragment, useContext } from 'react'
import { countries } from './CountryText'
import { canonicalTerm, glossParts, termNames, termSuffix, type GlossPart } from './glossary'
import definitions from './definitions.json'
import images from './glossaryMedia.json'
import './GlossaryText.css'

type Picture = {
  kind: string
  source: string
  artist: string
  license: string
  licenseUrl: string
  file: string
}
const pictures = new Map<string, Picture>(
  Object.entries(images).map(([name, picture]) => [canonicalTerm(name), picture]),
)
const names = new Set([
  '鄭成功',
  '阿育王',
  '亞歷山大大帝',
  '查士丁尼',
  '曼薩穆薩',
  '巴布爾',
  '阿克巴',
  '馬丁路德',
  '伽利略',
  '艾薩克牛頓',
  '約翰洛克',
  '路易十四',
  '彼得一世',
  '盧維杜爾',
  '德薩林',
  '玻利瓦爾',
  '聖馬丁',
  '曼德拉',
  '屠圖',
  '北大西洋公約組織',
  '非洲統一組織',
  '非洲聯盟',
  '非洲民族議會',
  '麥哲倫',
  '宮崎正勝',
  '哈拉瑞',
  '達利歐',
  '蔡增家',
  '穆罕默德二世',
  '中村修二',
  '田中耕一',
  '安重根',
  '伊藤博文',
  '堀越二郎',
  '金泳三',
  '朴正熙',
  '李明博',
  '金大中',
  '世宗',
  '金日成',
  '大韓航空',
  '三星',
  '現代汽車',
  '阿姆斯特丹銀行',
  '東京大學',
  '林俊宏',
  '克羅伊斯',
  '秦始皇',
  '漢武帝',
  '帕西奧利',
  '福格家族',
  '成吉思汗',
  '忽必烈',
  '馬可波羅',
  '德瑞克',
  '克倫威爾',
  '威廉三世',
  '羅斯柴爾德',
  '瓦特',
  '紐科門',
  '林則徐',
  '松方正義',
  '馬漢',
  '摩根',
  '福特',
  '柏南奇',
  '拉特瑙',
  '薩爾貢',
  '婦好',
  '白圖泰',
  '小西庇阿',
  '居魯士',
  '釋迦牟尼',
  '雷文霍克',
  '培根',
  '吉爾伽美什',
  '庫克',
  '達爾文',
  '拿破崙',
  '哥倫布',
  '韋斯普奇',
  '瓦爾德澤米勒',
  '鄭和',
  '科爾特斯',
  '皮薩羅',
  '羅林森',
  '瓊斯',
  '亞當・斯密',
  '約翰・羅',
  '利奧波德二世',
  '哈柏',
  '哈洛',
  '赫胥黎',
  '康納曼',
  '瑪麗・雪萊',
  '東印度公司',
  '歐洲經濟共同體',
  '英國獨立黨',
  'OPEC+',
  'NYBOT',
  'COMEX',
  'LIFFE',
  '獨立國協',
  'EIU',
  'ICO',
  'ICSG',
  'ICAC',
  'IGC',
  'ILZSG',
  'INSG',
  'IRSG',
  'ISO',
  'ITRI',
  'IWTO',
  'WBMS',
  '歐洲煤鋼共同體',
  '東協',
  'G7',
  'G8',
  '經團聯',
  '美國在台協會',
  '美國在臺協會',
  '世界維吾爾代表大會',
  '世維會',
  '聯邦準備理事會',
  '聯邦準備銀行',
  '沙姆解放組織',
  '美國國會',
  '世界銀行集團',
  '荷蘭西印度公司',
  'WIC',
  'VOC',
  '勞合社',
  '倫敦證券交易所',
  '第二合眾國銀行',
  '聯邦儲備制度',
  'Fed',
  'FRB',
  'FOMC',
  'IMF',
  'IBRD',
  'ECB',
  '帝國銀行',
  '合眾國銀行',
  '聯合信貸銀行',
  '重建金融公司',
  'RFC',
  'FDIC',
  '田納西河流域管理局',
  '新世紀金融',
  '巴黎銀行',
  '北岩銀行',
  '房利美',
  '房地美',
  '美林',
  '巴克萊',
  'AIG',
  '美國國際集團',
  '克萊斯勒',
  '寶獅',
  'Peugeot',
  '布爾什維克',
  '馬哈地',
  '朴槿惠',
  '尤努斯',
  '鄉村銀行',
  'UnLtd',
  '安川電機',
  '加加林',
  '阿姆斯壯',
  'APEC',
  '彭斯',
  '柯林頓',
  '全球反恐論壇',
  '聯合國',
  '塔利班',
  '胡塞武裝',
  '哈迪',
  '南方過渡委員會',
  '蔡英文',
  '馬英九',
  '習近平',
  '歐洲議會',
  '達賴喇嘛',
  '流亡政府',
  '洛桑森格',
  '文在寅',
  '金正恩',
  '川普',
  '穆巴拉克',
  '青年黨',
  '歐亞經濟聯盟',
  '馬杜洛',
  '威廉森',
  '二十國集團',
  '亞洲基礎設施投資銀行',
  '亞投行',
  '石油輸出國組織',
  'Uber',
  '世界貿易組織',
  '國際貨幣基金',
  '歐洲央行',
  '日本央行',
  '安倍晉三',
  'KakaoBank',
  '雷曼兄弟',
  '豐田汽車',
  '哈紹吉',
  '華盛頓郵報',
  '梅克爾',
  '全球基金',
  '史諾登',
  '羅賽芙',
  'KKBOX',
  'Spotify',
  '無國界醫生',
  '大誌',
  '麻省理工學院',
  '李世乭',
  'SpaceX',
  '太空總署',
  '歐盟',
  '北約',
  'Ibn Battuta',
  'John Law',
  'Daniel Kahneman',
  'LINE Bank',
].map(canonicalTerm))
export const isName = (term: string) => names.has(canonicalTerm(term)) || pictures.has(canonicalTerm(term))
export const hasDetails = (term: string) =>
  Object.hasOwn(definitions, term) || pictures.has(canonicalTerm(term))
export const OpenGlossary = createContext<(term: string) => void>(() => {})
export function GlossaryLabel({ term }: { term: string }) {
  const suffix = termSuffix(term)
  return (
    <span className="gloss-label">
      {countries(term)}{suffix && <span className="gloss-suffix">{suffix}</span>}
    </span>
  )
}

export function GlossaryAliases({ term }: { term: string }) {
  const aliases = termNames(term).slice(1)
  if (!aliases.length) return null
  return (
    <span className="gloss-aliases">
      <span>別名</span>
      <span>{aliases.map((name) => <GlossaryLabel key={name} term={name} />)}</span>
    </span>
  )
}

export function GlossaryText({
  text,
  parts,
  context,
}: { text?: string | null; parts?: GlossPart[]; context?: 'timeline' }) {
  const open = useContext(OpenGlossary)
  return (parts || glossParts(text || '')).map(({ text, term, suffix, supplied }, i) => {
    if (!term) return <Fragment key={i}>{countries(text, context)}</Fragment>
    const className = isName(term) ? 'term violet' : 'term'
    const label = (
      <>
        {countries(text, context)}
        {suffix && <span className="gloss-original" data-supplied={supplied || undefined}>{suffix}</span>}
      </>
    )
    return hasDetails(term) ? (
      <button type="button" className={className + ' gloss-link'} onClick={() => open(term)} key={i}>
        {label}
      </button>
    ) : (
      <strong className={className} key={i}>{label}</strong>
    )
  })
}

export function GlossaryPicture({ term }: { term: string }) {
  const p = pictures.get(canonicalTerm(term))
  if (!p) return null
  return (
    <figure className={'gloss-picture ' + p.kind}>
      <img src={'./assets/' + p.file} alt={term + (p.kind === 'logo' ? '標誌' : '肖像')} />
      <figcaption>
        <a href={p.source} target="_blank" rel="noreferrer">
          圖源
        </a>
        {p.artist && <span> · {p.artist}</span>}
        {' · '}
        {p.licenseUrl ? (
          <a href={p.licenseUrl} target="_blank" rel="noreferrer">
            {p.license}
          </a>
        ) : (
          p.license
        )}
      </figcaption>
    </figure>
  )
}
