# film-lut-lab 專案交接

**狀態：本機已驗收提交，待 GH 發布員單線建倉與 Pages 發布**

## 目標與使用情境

- 產品：**底片濾鏡與顆粒實驗室 / Film LUT Lab**（9 人陪審團公投榜 #014，攝影設計與繪畫工藝）
- 對標：VSCO / Dazz Cam / NOMO CAM
- 80/20 純淨核心：免訂閱、零廣告、零上傳，以純前端 WebGL 還原經典負片／鎢絲燈／正片／黑白曲線、顆粒、暗角、紅暈（Halation）、漏光、石英日期印記，支援自訂預設 JSON 備份與 `.cube` 3D LUT 匯出。
- 主要裝置：全裝置（桌面 `1280×800` 雙欄暗房工作台＋手機 `390×844` 首屏單手大拇指工作流＋短橫螢幕 `844×390` 左右佈局）。
- 裝置分類／語系定位：`(C) 可泛化工具`（無地區法規限制，不標記 `data-region`）。

## 施工前查核與適用條件

- 查核日期：2026-12-26（本對話一次授權建立、實作、驗收、本機提交、登記 Local 清單並釋放鎖，嚴禁本對話建倉推送 GitHub）。
- 已閱讀規範：`../webapp-kit/AGENTS.md`、`START.md`、`publishing.md`、`design.md`、`languages.md`、`legal.md`、`docs/TASTE.md`。
- 不適用項目：無 Siri 捷徑（R035/R038 不適用）、無音訊（R020 無聲音訊防休眠無衝突）。
- 分享按鈕歸類（R053）：屬**帶參數配方創作型工具**，主頁右上提供「分享配方」按鈕（僅編碼 `#stock=...` 數值參數，絕不含照片），輸出含可讀摘要文字＋連結（符合 R102）。
- 破壞性操作保護（R099）：「重置」與「刪除預設」皆提供 4.2 秒 Top Layer `popover="manual"` Undo Toast（R098）。
- 頂列減肥（R100）：主頁頂列不常駐文字型語系下拉，`<select id="language">` 收進「？」說明頁頂端顯眼處。

## 預覽編號與交付狀態

- 版號：`v001 · Beta`（`version.js` 為 `'v001'`，頁首低調顯示 `v001 · Beta by TaiOne`）。
- 離線單檔：`offline.html` 已由 `node tools/prepare-preview.mjs` 產出並與原始碼同步。
- 18 語系公開名稱：`tools/directory-names.json` 已填妥全 18 語系（繁中 `底片濾鏡實驗室`、簡中 `胶片滤镜实验室`）。
- 公開清單與 GH 發布狀態：
  - GitHub 遠端倉：`peterkuo/film-lut-lab`（**尚未建立**，待 GH 發布員單線排隊建倉、`main` 推送、啟用 Pages 與投遞 `directory-queue`）
  - 預期正式網址：`https://peterkuo.github.io/film-lut-lab/`
  - Local 清單：`catalog.mjs --add film-lut-lab` 與 `--refresh` 將於本機提交後立即執行。

## 檔案分工、資料保存與快取機制

- `index.html` / `style.css`：語意結構、無印系消光深炭暗房色彩 Tokens、RWD 與安全區 `--top-gap`。
- `film-stocks.js`：9 款自製暗房靈感底片參數矩陣與 H&D 曲線＋3 組內建程式化範例場景（暮色港灣／暖光靜物／雨夜霓虹）。
- `film-engine.js`：WebGL1 即時渲染引擎＋等價 Canvas 2D 自動降級引擎＋`.cube` 3D LUT（17×17×17）匯出＋EXIF 轉向與智慧降採樣載入。
- `app.js`：狀態、30 步復原堆疊、自訂預設 CRUD（`schemaVersion: 1`）、JSON 備份匯出入、`#stock=...` 配方分享、分割對比與按住原圖、快捷鍵（`Ctrl+S`/`⌘S`、`Ctrl+Z`、`Space`、`?`）、全域錯誤逃生列、PWA `beforeinstallprompt` 安裝引導。
- `locales.js`：保留全 18 語系 `messages` 共用骨架，產品文案 `appText` 提供完整 `en` 與 `zh-TW`（Beta 期其餘語系回退英文）。
- `localStorage` 鍵：`film-lut-lab.language`、`film-lut-lab.presets`（全數包覆 `try/catch` 且僅使用 `getItem`/`setItem`/`removeItem`，相容 `history.mjs` 隔離）。
- `sw.js`：預快取完整清單（含 `./film-stocks.js` 與 `./film-engine.js`），瀏覽器自動查版與安裝版手動更新快取隔離。
- `site.js`：GoatCounter 固定路徑 `/film-lut-lab/`（僅正式站線上頂層頁面統計一次，不含私人參數／離線版／本機預覽）。

## 授權與素材來源

- 全部程式、SVG 圖示、`icons/app-{180,192,512}.png`、3 組程式化範例場景皆由本專案自行產生，零外部素材或執行期 CDN。
- MIT License（`© 2026 TaiOne`），詳細紀錄見 `docs/RIGHTS.md`。

## 已測項目與結果（2026-12-26）

- `node tools/prepare-preview.mjs`：PASS（產出 `v001` 與 `offline.html`）。
- `node --test tools/verify.mjs`：PASS（20 / 20 通過，含 18 語系骨架、單檔完整性、SW 快取清單、孤兒 ID、GoatCounter 隔離、歷史封存防護、底片色彩曲線與 `.cube` 格式測試）。
- `node ../webapp-kit/tools/stability-lint.mjs film-lut-lab --strict`：PASS（0 error / 0 warn）。
- `node ../webapp-kit/tools/stability-smoke.mjs film-lut-lab`：PASS（5 / 5 gates）。
- 無頭 Edge（SwiftShader WebGL）CDP 專項驗證：PASS
  - WebGL 即時引擎啟動成功（`engine: "WebGL"`、`1200×800`）。
  - 0 `console.error`、0 `pageerror`、0 HTTP >= 400 錯誤。
  - 桌面 `1280×800`、手機直向 `390×844`（`exportBottom: 740`，核心工作區完整落於首屏內）、手機橫向 `844×390` 均零水平溢位、零裁切、零被遮擋控件、零過小觸控按鈕。
  - 語系實測：`zh-TW`（`底片濾鏡實驗室`）、`de` 無爆版、`ar` `dir="rtl"` 無爆版。
  - 核心流程走通：9 款底片即時切換並驗證畫素變化（`NE100`/`P400` `72,82,91` → `TX400` `60,60,60` → `T800` `56,79,125`）、範例場景切換、分割對比、曝光滑桿、漏光樣式、石英日期印記、自訂預設儲存與 `localStorage` 寫入、重置＋Top Layer Undo Toast 復原、匯出對話框開啟、損毀 `localStorage` 自癒重載、`file://offline.html` 實開互動與雙連結保留。
  - 已檢視桌面與手機雙語截圖並修復兩項細節：區分「開啟照片」與「分享配方」圖示、優化暮色港灣左側樹影與雲層柔和度。

## 待實機與後續項目

- 待 GH 發布員單線執行：`gh repo create peterkuo/film-lut-lab --public`、推送 `main`、啟用 GitHub Pages、驗證正式站 `https://peterkuo.github.io/film-lut-lab/` 與 GoatCounter 請求，並投遞 `directory-queue`。
- 實機待測：iPhone／iPad Safari 相簿上傳（含 HEIC/EXIF 轉向照片與高畫素 12MP–48MP 記憶體表現）、Android Chrome 安裝與檔案匯出、`beforeinstallprompt`、真實觸控拖曳分割線、手機螢幕鍵盤對預設命名欄位的捲動表現。
- Beta 轉正式版前待辦：補齊剩餘 16 語系 `appText` 翻譯、完成 5 角色黑盒假人驗貨（Persona QA），再移除 `Beta` 標記並升版。

## GitHub 發布紀錄（GH 發布員）
- **發布時間**：2026-12-26T10:58:15.788Z
- **GitHub 儲存庫**：https://github.com/peterkuo/film-lut-lab（Public，分支 `main`）
- **Pages 來源**：`main` 根目錄（`/`）
- **正式網址**：https://peterkuo.github.io/film-lut-lab/
- **發布版號**：v001
- **公關佇列**：已透過 `publish-app.mjs film-lut-lab --sync --queue` 投遞至 `webApps` 待合批收錄。

- 2026-12-27 (v002): 依 R105/R154 補齊 `[hidden] { display: none !important; }` / `#toast:not(:popover-open):not(.show)` 防護，`stability-lint` 0 錯誤與 `stability-smoke` 8/8 通過。
