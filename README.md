# 每日紀錄

裝在 iPhone 主畫面的每日工作紀錄 PWA。一天多筆「時段 + 任務 + 評分（−10～+10）+ 說明」，加一份「痛點與需求」。資料存在手機本機，離線可用。

## 先讀這兩件事

這個 App 只有兩個地方會讓你日後踩坑，兩個都跟「你自己」有關，不是程式會壞：

**一、資料只存在你的手機裡。** 沒有伺服器、沒有同步、沒有第二份。iOS 會回收它認為長期沒在用的網站資料，加到主畫面的 PWA 相對安全，但 Apple 從來沒保證過永不刪除。所以請定期用「⋯」→「匯出備份（JSON）」存一份到 iCloud 雲碟。超過 14 天沒匯出，App 會自己在頂端提醒你。

**二、改完程式要把快取版本號 +1。** 見下方「改版流程」。忘記的話你會一直看到舊版，而且完全不會知道為什麼。

## 部署到 GitHub Pages

1. 在 GitHub 網頁建立一個**空的**倉庫（不要勾 README、.gitignore、LICENSE，勾了會跟本地衝突）
2. 在這個資料夾接上並推送：

   ```bash
   git remote add origin https://github.com/<你的帳號>/<倉庫名稱>.git
   ```

   ```bash
   git push -u origin main
   ```

3. 到倉庫的 **Settings → Pages**，Source 選 `Deploy from a branch`，分支選 `main`、資料夾選 `/ (root)`，按 Save
4. 等一到兩分鐘，網址會是 `https://<你的帳號>.github.io/<倉庫名稱>/`

推送時 GitHub 會要求認證。如果沒有跳出瀏覽器授權視窗，最省事的方式是安裝 GitHub CLI 後執行 `gh auth login`。

## 裝到 iPhone

用 **Safari** 開上面那個網址（Chrome 不行，iOS 上只有 Safari 能加到主畫面）→ 分享鈕 → 加入主畫面。

裝好之後從主畫面開啟，會是全螢幕、沒有網址列，離線也能用。

## 改版流程

1. 改程式碼
2. **把 `sw.js` 裡的 `CACHE_VERSION` 版本號 +1**（例如 `"v1"` → `"v2"`）
3. commit、push
4. 等 GitHub Pages 更新（通常一兩分鐘）
5. 手機上把 App 關掉再開兩次才會生效 —— 第一次開啟時在背景抓新版，第二次開啟才切換

第 2 步是整個更新機制。`sw.js` 用 Service Worker 把所有檔案預先快取起來，快取名稱是 `CACHE_PREFIX + CACHE_VERSION`。版本號沒變，瀏覽器就認為快取還是新的，永遠不會去拿新檔案。

## 開發

沒有任何相依套件，不需要 `npm install`，不需要建置工具。

執行測試（80 個，全部針對純函式層）：

```bash
node --test "test/**/*.test.js"
```

> 注意引號不能省。`node --test test/` 這種目錄形式在 Node 24.16 的 Windows 版會把目錄當成模組解析而失敗。

本機預覽：

```bash
python -m http.server 8080
```

然後開 `http://localhost:8080/`。Service Worker 需要 HTTPS 或 localhost，所以用 `file://` 直接開檔案是不行的。

重新產生圖示（需要 Pillow）：

```bash
python tools/make-icons.py
```

## 架構

| 檔案 | 職責 |
|---|---|
| `js/clock.js` | 純函式：時間解析、時長計算、日期位移 |
| `js/model.js` | 純函式：資料結構、寬容正規化、備份提醒判斷 |
| `js/store.js` | 唯一存取 localStorage 的模組 |
| `js/export.js` | JSON 備份與 CSV 匯出 |
| `js/ui/day-header.js` | 日期列與橫幅 |
| `js/ui/entry-card.js` | 任務卡片 |
| `js/ui/pains.js` | 痛點與需求 |
| `js/ui/menu.js` | 底部彈出動作面板 |
| `js/main.js` | 唯一持有狀態（當前日期、當日資料）的地方 |
| `sw.js` | Service Worker，預先快取 |
| `tools/make-icons.py` | 產生圖示的一次性腳本 |
| `legacy/` | 最初的兩份 HTML 原型，留作對照 |

`clock.js` 與 `model.js` 不碰 DOM 也不碰儲存；`ui/*.js` 只負責渲染與拋事件，不改資料。所以評分互動出問題只要看 `entry-card.js`，時間算錯只要看 `clock.js`，儲存出問題只要看 `store.js`。

規格文件在 `docs/superpowers/specs/`，實作計畫在 `docs/superpowers/plans/`。有衝突時**以倉庫裡的程式碼為準** —— 實作過程中修掉了多處計畫本身的缺陷。

## 資料格式

一天一筆，key 是 `day:YYYY-MM-DD`：

```js
{
  v: 1,
  entries: [
    { id: "e…", start: "09:12", end: "10:05", task: "整理報價單", score: -4, note: "被打斷" }
  ],
  pains: ["", "", ""],
  updatedAt: 1754203920000
}
```

`score: null` 是「還沒評分」，`score: 0` 是「不好不壞」，兩者在匯出與統計時都必須分得開。`end: null` 代表這段還沒結束。

匯出的 CSV 欄位為 `日期,開始,結束,時長分鐘,任務,評分,說明`，痛點另以 `【痛點與需求】` 標記的列輸出。
