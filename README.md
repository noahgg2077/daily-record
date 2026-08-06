# 每日紀錄

裝在 iPhone 主畫面的每日工作紀錄 PWA。一天多筆「時段 + 任務 + 評分（−10～+10）+ 說明」，加一份「痛點與需求」。

零相依、零建置、離線可用。資料存在手機本機的 localStorage，沒有伺服器、沒有帳號、沒有同步。

<img width="869" height="1884" alt="image" src="https://github.com/user-attachments/assets/e5a5743b-6ce6-49b7-aa06-ff5a969a050a" />
<!-- 建議在這裡放一張 iPhone 實機截圖：![畫面](docs/screenshot.png) -->

---

## 使用

### 裝到 iPhone

用 **Safari** 開 <https://noahgg2077.github.io/daily-record/>（Chrome 不行，iOS 上只有 Safari 能加到主畫面）→ 分享鈕 → 加入主畫面。

從主畫面開啟會是全螢幕、沒有網址列，離線也能用。

### 備份（唯一真的會讓你痛的事）

資料只有你手機裡這一份。iOS 會回收它認為長期沒在用的網站資料——加到主畫面的 PWA 相對安全，但 Apple 從來沒保證過永不刪除。

定期用「⋯」→「匯出備份（JSON）」存一份到 iCloud 雲碟。超過 14 天沒匯出，App 會自己在頂端提醒你。

---

## 開發

沒有任何相依套件，不需要 `npm install`，不需要建置工具。

**本機預覽**

```bash
python -m http.server 8080
```

然後開 `http://localhost:8080/`。Service Worker 需要 HTTPS 或 localhost，用 `file://` 直接開檔案不行。

**執行測試**（80 個，全部針對純函式層）

```bash
node --test "test/**/*.test.js"
```

> 引號不能省。`node --test test/` 這種目錄形式在 Node 24.16 的 Windows 版會把目錄當成模組解析而失敗。

**重新產生圖示**（需要 Pillow）

```bash
python tools/make-icons.py
```

### 改版流程

1. 改程式碼

2. **把 `sw.js` 裡的 `CACHE_VERSION` +1**（例如 `"v1"` → `"v2"`）

   > 這步是整個更新機制。`sw.js` 用 Service Worker 預先快取所有檔案，快取名稱是 `CACHE_PREFIX + CACHE_VERSION`。版本號沒變，瀏覽器就認為快取還是新的，**永遠不會去拿新檔案**——你會一直看到舊版，而且完全不會知道為什麼。

3. commit、push

4. 等 GitHub Pages 更新（通常一兩分鐘）

5. 手機上把 App 關掉再開**兩次**才會生效——第一次開啟時在背景抓新版，第二次開啟才切換

### 部署設定

已經設好了，這節只是備忘：GitHub Pages 從 `main` 分支的 `/ (root)` 直接發布（Settings → Pages）。push 到 `main` 就會自動更新，沒有 build step。

---

## 架構

| 檔案                    | 職責                    |
| --------------------- | --------------------- |
| `js/clock.js`         | 純函式：時間解析、時長計算、日期位移    |
| `js/model.js`         | 純函式：資料結構、寬容正規化、備份提醒判斷 |
| `js/store.js`         | 唯一存取 localStorage 的模組 |
| `js/export.js`        | JSON 備份與 CSV 匯出       |
| `js/ui/day-header.js` | 日期列與橫幅                |
| `js/ui/entry-card.js` | 任務卡片                  |
| `js/ui/pains.js`      | 痛點與需求                 |
| `js/ui/menu.js`       | 底部彈出動作面板              |
| `js/main.js`          | 唯一持有狀態（當前日期、當日資料）的地方  |
| `sw.js`               | Service Worker，預先快取   |
| `tools/make-icons.py` | 產生圖示的一次性腳本            |
| `legacy/`             | 最初的兩份 HTML 原型，留作對照    |

`clock.js` 與 `model.js` 不碰 DOM 也不碰儲存；`ui/*.js` 只負責渲染與拋事件，不改資料。

所以：評分互動出問題看 `entry-card.js`，時間算錯看 `clock.js`，儲存出問題看 `store.js`。

### 資料格式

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

- `score: null` 是「還沒評分」，`score: 0` 是「不好不壞」——兩者在匯出與統計時**必須分得開**
- `end: null` 代表這段還沒結束

匯出的 CSV 欄位為 `日期,開始,結束,時長分鐘,任務,評分,說明`，痛點另以 `【痛點與需求】` 標記的列輸出。

### 文件

規格在 `docs/superpowers/specs/`，實作計畫在 `docs/superpowers/plans/`。有衝突時**以倉庫裡的程式碼為準**——實作過程中修掉了多處計畫本身的缺陷。
