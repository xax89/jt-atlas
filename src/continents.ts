// Reader navigation, independent of map coordinates or political boundaries.
// A continuous land area spanning two regions can appear in both lists.
const groups = {
  亞洲: '喜馬拉雅山 賽普勒斯 中亞 巴格達 美索不達米亞 蒙古高原 利底亞 中國 日本 台灣 南韓 北韓 香港 新疆 西藏 菲律賓 新加坡 越南 印尼 緬甸 東帝汶 巴基斯坦 印度 阿富汗 孟加拉 喀什米爾 哈薩克 土耳其 喬治亞 南奧塞提亞 以色列 巴勒斯坦 戈蘭高地 敘利亞 伊拉克 伊朗 卡達 沙烏地阿拉伯 阿拉伯聯合大公國 葉門 汶萊 馬來西亞 金門 亞美尼亞 亞塞拜然 不丹 吉爾吉斯 土庫曼 塔吉克 寮國 斯里蘭卡 柬埔寨 泰國 烏茲別克 科威特 約旦 納希契凡 納戈爾諾－卡拉巴赫 阿布哈茲 阿曼 阿查拉 黎巴嫩 巴林 俄羅斯 蘇聯 埃及',
  歐洲: '斯洛伐克 馬爾他 賽普勒斯 羅馬 威尼斯 安特衛普 阿姆斯特丹 摩納哥 俄羅斯 法國 英國 德國 白俄羅斯 烏克蘭 希臘 葡萄牙 愛爾蘭 匈牙利 瑞典 波蘭 塞爾維亞 波士尼亞與赫塞哥維納 捷克 蒙特內哥羅 阿爾巴尼亞 科索沃 比利時 荷蘭 丹麥 西班牙 加泰隆尼亞 蘇聯 保加利亞 克羅埃西亞 北奧塞提亞 北馬其頓 印古什 奧地利 愛沙尼亞 拉脫維亞 挪威 斯洛維尼亞 瑞士 盧森堡 立陶宛 羅馬尼亞 義大利 車臣 達吉斯坦 冰島 芬蘭 土耳其 哈薩克 喬治亞 亞塞拜然',
  非洲: '好望角 埃及 突尼西亞 利比亞 烏干達 肯亞 坦尚尼亞 索馬利亞 奈及利亞 吉布地 貝南 南非 獅子山 賴比瑞亞 南蘇丹 盧安達 衣索比亞 阿爾及利亞 蘇丹 中非共和國 剛果共和國 剛果民主共和國 加彭 厄利垂亞 史瓦帝尼 喀麥隆 塞內加爾 塞席爾 多哥 安哥拉 尚比亞 尼日 布吉納法索 幾內亞 幾內亞比索 摩洛哥 查德 模里西斯 波札那 甘比亞 納米比亞 維德角 聖多美普林西比 茅利塔尼亞 莫三比克 蒲隆地 象牙海岸 賴索托 赤道幾內亞 辛巴威 迦納 馬利 馬拉威 馬達加斯加 西非',
  北美洲:
    '加州 密西根湖 巴哈馬 美國 加拿大 墨西哥 古巴 巴拿馬 哥斯大黎加 千里達及托巴哥 尼加拉瓜 海地 牙買加 薩爾瓦多 多明尼加 瓜地馬拉',
  南美洲: '巴西 委內瑞拉 智利 阿根廷 厄瓜多 哥倫比亞 巴拉圭 烏拉圭 玻利維亞 秘魯',
  大洋洲:
    '新幾內亞島 大溪地 澳洲 紐西蘭 索羅門群島 吉里巴斯 吐瓦魯 夏威夷 巴布亞紐幾內亞 帛琉 托克勞 斐濟 諾魯 關島 馬紹爾群島 東加 印尼',
  海域與組織: '東太平洋 西太平洋 大西洋中洋脊 加勒比海 印度洋 東海 南海 東協 歐盟',
}
const collator = new Intl.Collator('zh-TW')
export const continents = Object.entries(groups).map(([label, names]) => ({
  label,
  places: names.split(' ').sort(collator.compare),
}))

export function groupPlaces(places: string[]) {
  const visible = new Set(places)
  const grouped = continents.map(({ label, places }) => ({
    label,
    places: places.filter((name) => visible.has(name)),
  }))
  // A new edition must never silently lose a location pending classification.
  const covered = new Set(grouped.flatMap((g) => g.places))
  const rest = Array.from(visible)
    .filter((p) => !covered.has(p))
    .sort(collator.compare)
  if (rest.length) grouped.push({ label: '其他地點', places: rest })
  return grouped.filter((group) => group.places.length)
}
