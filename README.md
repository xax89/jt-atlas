# JT Atlas｜世界知識圖誌

以世界地圖為入口的繁體中文閱讀工具。從一個地方找到相關國家、會場或海域，再沿著連線讀事件。也可從議題、年表和術語搜尋。

[開啟網站](https://xax89.github.io/jt-atlas/)

## 首本書

張道宜、劉燕婷等著，易博士《圖解簡明世界局勢》2020 年版，2019 年 12 月出版。首批收錄 67 題、100 則重述的案例與 207 個詞條。依出版時記述整理，並非即時新聞。各題以書頁和 PDF 頁序定位，來源頁面仍需複核。各國和海域位置用於索引，線條表示事件中的角色。

## 操作

- 選「從台灣出發」，點地點可切換探索中心，點線可展開事件。按「事件年表」選起迄年，再按「在地圖檢視」。
- 筆記可用 `==重點==`、`[[術語/貨幣寬鬆]]`、`[[人物/安倍晉三]]`、`[[機構/世界貿易組織]]`。資料可另存 Markdown，帳號面板提供 JSON 完整備份。
- 個人功能有單機與登入模式。單機資料不會自動上傳。僅在自己的裝置保留離線私人資料。登入方式依 Supabase 的實際設定顯示。
- 卡庫從事件欄位依規則建立。可以另加、修改、隱藏或刪除，只在主動練習時記錄自評。
- 記憶地圖僅採用以該地為考點的有效卡。已評卡至少一半「忘記」顯示紅色，全部有效卡均「已熟悉」顯示綠色，其餘有評分的地點為黃色「還不熟」。未自評不著色，閱讀進度另計。不排定複習日期。
- 在「我的書庫」下載離線資料。三篇共用同一個公開檔案包。私有資料和登入請求不進入公開快取。

## 本機開發與發布

使用 Node 22.12 以上及 npm。在專案根目錄執行下列命令。

```sh
npm ci
npm test
npm run dev
npm run build
npm run preview
```

沒有雲端設定時可使用單機空間。啟用雲端時，在自己的 Supabase 專案執行 [資料表與資料列權限設定](supabase.sql)，並在本機 .env.local 提供 VITE_SUPABASE_URL 與 VITE_SUPABASE_PUBLISHABLE_KEY。只能使用前端可公開的 publishable key。切勿放入資料庫密碼、服務端金鑰或 OAuth secret。

發布時只將 dist 的內容上傳至 gh-pages 分支，包含 .nojekyll。設定驗證服務的 Site URL 指向實際網址並保留結尾斜線。登入設定見 [Supabase 的 Google 登入說明](https://supabase.com/docs/guides/auth/social-sign-in/auth-google)及[返回網址](https://supabase.com/docs/guides/auth/redirect-urls)。

## 圖資、來源和隱私

地圖使用 [Natural Earth](https://www.naturalearthdata.com/) 及 [World Atlas](https://github.com/topojson/world-atlas)，附[圖資授權聲明](public/world-atlas-license.txt)。不包含原書、頁面影像、辨識全文或個人資料。勿將個人筆記、匯出備份或任何秘密資訊加入版本管理。
