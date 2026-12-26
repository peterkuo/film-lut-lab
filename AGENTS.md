# film-lut-lab 專案規則

此為獨立的 GitHub Pages 純靜態 Web App（**底片濾鏡實驗室 / Film LUT Lab**，9 人陪審團公投榜 #014）。先讀相鄰的 `../webapp-kit/AGENTS.md` 及其共用章節；無法存取時，讀 [完整規則快照](docs/WEBAPP-RULES.md)。用繁體中文溝通。

- 每次施工先依共用開工流程檢查規範更新，再依序讀本專案的 `README.md`、`docs/HANDOFF.md`、`docs/KNOWLEDGE.md`（必先讀完第一、二層，絕不擅改真人原話與憲法）、`docs/RIGHTS.md` 與 Git 工作區。
- 預設嚴格隔離不讀其他專案；寫入前先以 `../webapp-kit/tools/lock.mjs` 取得 `film-lut-lab` 鎖。
- **核心設計底線**：
  - 100% 純前端本機運算（WebGL1 主引擎＋Canvas 2D 自動降級），照片絕不上傳、免登入、零訂閱彈窗、零外部執行期 CDN。
  - 嚴防 iOS Safari 記憶體坑：無大型 AI 模型、無 FFmpeg.wasm／COOP/COEP；預覽自動降採樣（觸控 ≤ 1200px、桌機 ≤ 1440px），匯出上限 4096px。
  - 所有 `localStorage` 讀寫一律包在 `try/catch`，且只使用 `getItem`/`setItem`/`removeItem`（相容 `tools/history.mjs` 歷史封存隔離）。
  - 所有底片代號皆為自製暗房靈感命名（`NE100` / `P400` / `G200` / `T800` / `S400` / `V50` / `CC` / `TX400` / `HP400`），不冒用第三方官方商標。
- **目前階段（`v001 · Beta`）**：
  - 頁首以純文字不可點擊方式顯示 `v001 · Beta by TaiOne`（`version.js` 維持嚴格三位數 `'v001'`）。
  - `locales.js` 保留完整 18 語系共用骨架（`messages`），產品文案（`appText`）目前提供完整 `en` 與 `zh-TW` 雙語（其餘語系於 Beta 暫以英文備援，轉正前補齊全 18 語系並通過 5 角色黑盒假人驗貨）。
  - `tools/directory-names.json` 已填妥全 18 語系公開顯示名稱。
- App 交付內容修改後執行：
  1. `node tools/prepare-preview.mjs`
  2. `node --test tools/verify.mjs`
  3. `node ../webapp-kit/tools/stability-lint.mjs film-lut-lab --strict`
  4. `node ../webapp-kit/tools/stability-smoke.mjs film-lut-lab`
- **新 App 首發 GH 單線解耦**：本對話僅完成本機驗收提交、交接標註待 GH 發布、登記 Local 清單與釋放鎖，嚴禁自行執行 `gh repo create` 或推送遠端，統一由常駐窗口「GH 發布員」單線排隊發布。
