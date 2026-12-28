# 卡希諾 X（casino-x）

**先讀 CLAUDE.md，再讀 PROGRESS.md，從未完成的步驟接著做。**

## 使用者已決定的事
- 遊戲標題：**卡希諾 X**
- 美術風格：**A 復古金碧賭場**（深紅地毯金色花紋、墨綠絨布、黃銅金邊、暖色燈光、襯線標題字）。新美術一律沿用。
- 人物：圓頭素面人偶（有一點 Q、頭大身體短，身體與四肢看不出接縫），**沒有五官、頭髮與衣服**，全身單色，六位玩家只用顏色區分，**不用紅色**（和地毯太像）；荷官是黑色加紅領結。頭上的「表情」泡泡是另一項功能，要保留。
- 撲克牌：2–10 照真牌排花色；J、Q、K 用素面人偶加帽子／皇冠，好看好辨識即可。

## 工作守則
- 小修改不整檔重寫，只改需要改的地方。
- 對話只回報摘要，不貼整份程式碼。
- 需要決定的事先依判斷執行，原因寫進 PROGRESS.md。
- 介面文字一律繁體中文（台灣）。
- 只有 gh 未登入、權限不足、需要花錢、同一問題修 3 次仍失敗時才停下來問。

## 零費用限制（必須遵守）
- 不得使用任何付費或需要綁信用卡的服務、API、素材；不使用付費 TURN 或自架伺服器。
- repo 必須是 public，只用 GitHub Pages 與標準 GitHub-hosted runner。
- 籌碼純虛擬：不儲值、不兌現、不含任何金流，首頁必須註明。
- 任何金鑰都不得 commit 進 repo。

## Git 流程（每一步、每款遊戲都要完整執行）
1. 從最新 main 開分支 `feature/步驟名`。
2. 分小段 commit。
3. `npm test` 與 `npm run build` 通過。
4. push → `gh pr create` → `gh pr merge --merge --delete-branch`。
5. 切回 main、pull、刪除本地分支，再做下一步。

禁止把所有步驟併成一次推送。最後本地與遠端只留 main。每步在該步的分支內更新 PROGRESS.md。

## 技術
- TypeScript、Vite、Vitest、Trystero（預設 Nostr 策略）。畫面用 Canvas 2D 與 DOM，不用遊戲引擎。
- 2D 俯視；鏡頭平穩跟隨，不旋轉、不縮放、不震動。禁止 3D 與第一人稱。
- 圖形與音效全部由程式產生，不下載素材。
- Vite base 為 `/casino-x/`，push 到 main 後由 GitHub Actions 部署到 Pages。
- 1–6 人；房號是 roomId，密碼用 Trystero 的 password。不存檔，房主離開即結束。

## 架構
- `src/core`、`src/games/*/rules.ts`、`src/config`：純邏輯，不得碰 DOM，並要有測試。
- `src/core/casino.ts`：房主端的莊家與記帳，唯一能改共用錢包的地方。加入者只送「想做什麼」。
- 下注一律 `ctx.wager()` 先扣款，開獎後 `ctx.settle()` 結算；延遲開獎用 `ctx.later()`，收工時會自動跑完。
- 每款遊戲一個資料夾 `src/games/<id>/`：`rules.ts`（規則）與 `ui.ts`（畫面），放進去就會自動登錄；沒有的顯示「施工中」。
- 看不見的資訊（牌堆、地雷位置、莊家暗牌）要在 `view()` 拿掉再傳出去。
- 數值集中在 `src/config`：`balance.ts`（目標、時間、樓層）、`odds/*.ts`（賠率）、`items.ts`（道具）。

## 指令
- `npm run dev`：本機開發
- `npm test`：單元測試
- `npm run build`：型別檢查與打包
