import { createContext, Fragment, useContext } from 'react'
import { countries } from './CountryText'
import { glossParts, type GlossPart } from './glossary'
import images from './glossaryMedia.json'
import './GlossaryText.css'

type Picture = { kind: string; source: string; artist: string; license: string; licenseUrl: string; file: string }
const pictures = new Map<string, Picture>(Object.entries(images))
const aliases: Record<string, string> = {
  凱恩斯: '凱因斯', '巴夏爾・阿薩德': '阿薩德',
  安倍: '安倍晉三', 達賴: '達賴喇嘛', 艾爾段: '艾爾多安', 默克爾: '梅克爾', '葛瑞塔．桑柏格': '桑柏格',
  蘇丹總統巴席爾: '巴席爾', 阿塞德: '阿薩德', 蘋果: '蘋果公司', 亞投行: '亞洲基礎設施投資銀行',
  OPEC: '石油輸出國組織', 石油輸出國家組織: '石油輸出國組織', WTO: '世界貿易組織', WHO: '世界衛生組織',
  亞太經合會: 'APEC', 歐洲聯盟: '歐盟', 美聯準會: '聯準會', 美國聯準會: '聯準會', 日本銀行: '日本央行',
  日銀: '日本央行', 歐洲中央銀行: '歐洲央行', 國際貨幣基金組織: '國際貨幣基金',
  人權理事會: '聯合國人權理事會', 美國太空總署: '太空總署',
}
export const OpenGlossary = createContext<(term: string) => void>(() => {})
export function GlossaryText({ text, parts }: { text?: string | null; parts?: GlossPart[] }) {
  const open = useContext(OpenGlossary)
  return (parts || glossParts(text || '')).map((part, i) => part.term ? (
    <Fragment key={i}>
      <button type="button" className={'term gloss-link' + (pictures.has(aliases[part.term] || part.term) ? ' violet' : '')}
        onClick={() => open(part.term!)}>{countries(part.text)}</button>
      {part.original && <span className="gloss-original">（{part.original}）</span>}
    </Fragment>
  ) : <Fragment key={i}>{countries(part.text)}</Fragment>)
}

export function GlossaryPicture({ term }: { term: string }) {
  const p = pictures.get(aliases[term] || term)
  if (!p) return null
  return <figure className={'gloss-picture ' + p.kind}>
    <img src={'./assets/' + p.file} alt={term + (p.kind === 'logo' ? '標誌' : '肖像')} />
    <figcaption>
      <a href={p.source} target="_blank" rel="noreferrer">圖源</a>
      {p.artist && <span> · {p.artist}</span>}
      {' · '}{p.licenseUrl ? <a href={p.licenseUrl} target="_blank" rel="noreferrer">{p.license}</a> : p.license}
    </figcaption>
  </figure>
}
