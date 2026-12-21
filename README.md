# JT Atlas｜世界知識圖誌

以世界地圖為入口的繁體中文閱讀工具。從一個地方找到相關國家、會場或海域，再沿著連線讀事件。也可從議題、年表和術語搜尋。

[開啟網站](https://xax89.github.io/jt-atlas/)

## 首本書

張道宜、劉燕婷等著，易博士《圖解簡明世界局勢》2020 年版。預行編目標示 2019 年 12 月，初版一刷欄標示 2020 年 12 月 5 日。網站依封面標示的版本編排，敘事、統計與預測保留書中時點。

全書 420 頁，扣除封面、扉頁、目錄、空白和書末資料後，有 398 頁閱讀摘要。內容涵蓋 67 題、140 則事件、191 個地點、214 個詞條、351 筆事件年表與 58 則卷首大事。182 頁另有圖解或旁欄判讀，其中部分數據重整為比較表。按「比較表」可查閱 41 張表，按「校註」可看 45 頁的資料口徑、圖文差異與核對依據。

從「議題索引」開啟[圖表集](https://xax89.github.io/jt-atlas/#charts)，可翻閱 21 張圖表，或從地圖的事件頁直接看同一題的圖表。試著切換[軍費排名的比較基準](https://xax89.github.io/jt-atlas/#charts=33)、依進口占比排列[原料貿易](https://xax89.github.io/jt-atlas/#charts=215)，或勾選地區加總[溫室氣體排放占比](https://xax89.github.io/jt-atlas/#charts=310)。圖表下方可展開資料表。折線圖只標記書中列出的年份，時間間距按比例繪製。

地圖上的連線代表事件中的角色。同頁並列的地點另以書頁索引呈現。圖表依原書重新整理，保留比較單位、時點與必要的讀圖限制。網站沒有收錄掃描圖、逐字全文或每張原表的所有數據。

## 操作

- 在「議題索引」或「我的書庫」選「書頁與圖表」。搜尋「PDF 37」或「書頁 33」都能開啟[軍費與 GDP 占比](https://xax89.github.io/jt-atlas/#page=33)。也可讀[排放占比的圖例校註](https://xax89.github.io/jt-atlas/#page=310)。
- 從地點進入「書頁與圖表」即可在該地點內篩選，按「清除篩選」回到整本書。選取段落後可製成附有來源頁碼的個人卡片。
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
