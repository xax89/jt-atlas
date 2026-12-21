import index from './themeIndex.json'

export const newThemes = {
  自然地理: ['🌋', '板塊、氣候、河流與自然災害'],
  文明與制度: ['🏛️', '帝國、宗教、殖民與法律制度'],
  科技演進: ['🔬', '蒸汽機、電力、半導體、AI 與太空'],
  社會文化: ['🎭', '教育、住宅、語言、飲食與生活方式'],
} as const

export const layers = ['政治', '經濟', '能源', '人口', '產業', '歷史', ...Object.keys(newThemes)]
const themes = new Map<string, string[]>()
for (const [theme, refs] of Object.entries(index)) {
  for (const key of refs) themes.set(key, [...(themes.get(key) || []), theme])
}
export const themesFor = (id: string) => themes.get(id) || []
export const annualKey = (item: { month: string; summary: string }) =>
  'annual:' + item.month + '-' + item.summary.slice(0, 6)
export const themeInfo = (key: string) =>
  Object.hasOwn(newThemes, key) ? newThemes[key as keyof typeof newThemes] : undefined
export const themeLabel = (t: string) => (themeInfo(t) ? themeInfo(t)![0] + ' ' + t : t)
