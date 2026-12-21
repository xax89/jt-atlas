import extra from './additions.json'
// Editor-selected sentences. These are matched by exact text rather than
// position, so an edited paragraph will not silently highlight a different claim.
export const highlights = [
  ...extra.highlights,
  '仰賴中國生產的科技業者，得在繳高額關稅與負擔遷廠成本之間做選擇。',
  '書中把這種從一個領域帶動其他領域整合的現象稱為外溢。',
  '土耳其既要面對難民湧入，又擔心邊境的庫德族武裝勢力擴大。',
  '英國和巴基斯坦曾出面斡旋，但暴力攻擊頻傳，各方對言論自由與女性權利也缺乏共識。',
  '兩岸自 1949 年分治後，歷經六十六年才首次舉行領導人會談。',
  '英國公投決定退出歐盟，雙方卻遲遲無法敲定退出安排。',
  '歐元區也從臨時救急轉向設立常設援助機制。',
  '同一波匯率變化，卻讓與日本廠商競爭的台灣機械、電子業承受壓力。',
  '匯價長期穩定，使跨境投資人較少顧慮匯兌損失。',
  '面對照護人力不足和城鄉差距，政府推動長照二點零，支持民間在社區設站。',
  '2019 年 9 月暴力事件再度令美方取消會談，言論自由和女性權利也仍是爭點。',
  '黃豆可榨油、做飼料或製成生質柴油，玉米也能生產酒精。',
  '恢復陸地邊界檢查可能衝擊 1998 年和平安排。',
  '短期內難以轉用其他能源，油價因而急升。',
  '天然氣依賴管線或液化設施，歐洲面臨截然不同的替代成本。',
  '亞洲工業化擴大燃料與礦石需求，貿易政策也逐步轉向亞太。',
  '兩次石油危機後，寒季加溫成本促使部分栽培移往東非與南美洲。',
  '中國電網與家電業擴張，推升精礦進口和精煉需求。',
  '此後各國的節能、發電燃料替代和新油源開發改變供需。',
]
export const markedSentences = new Set(highlights)

export const followUps = [
  {
    id: 'brexit',
    refs: ['brexit', 'p8', 'p206', 'p250', 'a-08-1', 'a-08-2'],
    date: '2020-01-31',
    checked: '2026-12-22',
    title: '英國正式退出歐盟',
    detail:
      '英國在這一天結束歐盟會員身分，隨即進入過渡期。到了 2020 年 12 月 31 日，過渡期結束，英國才退出歐洲單一市場和關稅同盟。',
    source: '英國下議院圖書館 · 脫歐時間表',
    url: 'https://commonslibrary.parliament.uk/research-briefings/cbp-7960/',
  },
  {
    id: 'afghan-talks',
    refs: ['afghan-talks', 'p67', 'p68', 'p69'],
    date: '2021-08-15',
    checked: '2026-12-22',
    title: '塔利班重新掌權',
    detail:
      '塔利班攻入阿富汗首都喀布爾，原政府失去實際控制。國際部隊在同年 8 月 30 日完成撤離，政權更替發生在撤軍完成之前。',
    source: '聯合國人權高專辦 · A/HRC/49/24，第 4 段（PDF）',
    url: 'https://digitallibrary.un.org/record/4001784/files/A_HRC_49_24-EN.pdf#page=2',
  },
  {
    id: 'syria',
    refs: ['syria', 'p63', 'p64', 'p65', 'p66', 'refugees', 'eu-asylum'],
    date: '2024-12-08',
    checked: '2026-12-22',
    title: '敘利亞阿薩德政權垮台',
    detail:
      '由沙姆解放組織領導的武裝聯盟推翻巴夏爾・阿薩德政府，隨後成立看守政府。書中描述的政權及其盟友關係，反映的是這場政權更替之前的局勢。',
    source: '聯合國敘利亞獨立國際調查委員會 · A/HRC/58/66，摘要（PDF）',
    url: 'https://digitallibrary.un.org/record/4081875/files/A_HRC_58_66-EN.pdf#page=1',
  },
]
export const followUpFor = (id: string) => followUps.find((f) => f.refs.includes(id))
export const glossarySources = [
  {
    ...followUpFor('syria')!,
    terms: ['阿薩德政權', '阿薩德家族', '阿薩德', '阿塞德', '巴夏爾・阿薩德', '沙姆解放組織'],
  },
  {
    terms: ['沙姆解放組織'],
    source: '歐盟庇護署 · 伊德利卜主要勢力沿革',
    url: 'https://www.euaa.europa.eu/syria-security-situation/222-territorial-control-and-main-armed-actors/',
  },
  {
    terms: ['蔡增家'],
    source: '國立政治大學國際關係研究中心 · 蔡增家',
    url: 'https://iir.nccu.edu.tw/PageStaffing/Detail?fid=7111&id=2533',
  },
  {
    terms: ['哥貝克力石陣', 'Göbekli Tepe'],
    source: '聯合國教科文組織 · 哥貝克力石陣',
    url: 'https://whc.unesco.org/en/list/1572/',
  },
  {
    terms: ['加泰土丘'],
    source: '聯合國教科文組織 · 加泰土丘新石器時代遺址',
    url: 'https://whc.unesco.org/en/list/1405/',
  },
]
