# 每日紀錄 PWA 實作計畫

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 做出一個可加到 iPhone 主畫面、離線可用、資料存在本機的每日工作紀錄 PWA。

**Architecture:** 無打包工具，瀏覽器原生 ES 模組。純函式層（`clock`、`model`）不碰 DOM 與儲存；`store` 是唯一存取 localStorage 的模組；`ui/*` 只渲染與拋事件；`main.js` 是唯一持有狀態的地方。純函式層以 `node --test` 做自動化測試，DOM 層以瀏覽器模擬 iPhone 尺寸手動驗證。

**Tech Stack:** 原生 HTML / CSS / JavaScript（ES modules）、localStorage、Service Worker、Node 24 內建測試執行器、Pillow（產圖示）、Python `http.server`（本機預覽）。

**規格來源：** `docs/superpowers/specs/2026-08-03-daily-record-pwa-design.md`

> **關於 Task 2-10 的程式碼區塊：** 這些區塊是撰寫計畫當下的設計意圖。實作與審查過程中發現並修正了多處真實缺陷，**倉庫裡出貨的程式碼才是準據**，`docs/superpowers/specs/` 下的規格文件亦已同步。修正紀錄見 `.superpowers/sdd/progress.md`。

---

## Global Constraints

- 不使用任何 npm 套件、不使用打包工具。`package.json` 只為了宣告 `"type": "module"` 而存在，不得出現 `dependencies` 或 `devDependencies`。
- 測試一律用 `node --test`（Node 24 內建）。執行指令固定為 `node --test "test/**/*.test.js"`。注意：`node --test test/` 這種目錄形式在 Node 24.16 的 Windows 上會把目錄當模組解析而失敗，不要用。
- 所有 `.js` 使用 ES module 語法（`import` / `export`），瀏覽器以 `<script type="module">` 載入。
- **所有輸入框字級必須 ≥ 16px**，避免 iOS 聚焦時自動放大畫面。
- **`score: 0` 與 `score: null` 必須嚴格區分**：0 是「不好不壞」，null 是「尚未評分」。任何轉換、序列化、顯示都不得把兩者混為一談。
- **日期一律以裝置本地時間計算**，禁止使用 `toISOString()` 產生日期字串。
- 介面文字一律繁體中文。
- 不使用 Vibration API（iOS Safari 不支援）。
- 每個 Task 結束時提交一次 commit。
- Commit message 結尾加上：`Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>`

## 檔案結構

| 檔案 | 職責 |
|---|---|
| `index.html` | 畫面骨架與 meta 標籤 |
| `css/app.css` | 全部樣式 |
| `manifest.json` | PWA 宣告 |
| `sw.js` | Service Worker，預先快取 |
| `icons/icon-{180,192,512}.png` | 圖示 |
| `tools/make-icons.py` | 產生圖示的腳本 |
| `js/clock.js` | 純函式：時間解析、格式化、時長、日期位移 |
| `js/model.js` | 純函式：資料結構、驗證、正規化 |
| `js/store.js` | 唯一存取 localStorage 的模組 |
| `js/export.js` | JSON / CSV 匯出、匯入解析 |
| `js/ui/day-header.js` | 日期列與橫幅區 |
| `js/ui/entry-card.js` | 任務卡片 |
| `js/ui/pains.js` | 痛點與需求區 |
| `js/ui/menu.js` | 底部彈出選單（動作面板） |
| `js/main.js` | 狀態、事件接線 |
| `test/*.test.js` | Node 測試 |
| `test/helpers/memory-storage.js` | localStorage 測試替身 |
| `legacy/` | 既有的兩份 HTML、PDF、PNG |
| `.claude/launch.json` | 本機預覽伺服器設定 |

---

### Task 1: 專案骨架與測試環境

**Files:**
- Create: `package.json`
- Create: `test/smoke.test.js`
- Create: `.claude/launch.json`
- Create: `.gitignore`
- Move: `每日紀錄.html`, `daily-record.html`, `每日紀錄表 A4（一頁兩張）.pdf`, `每日紀錄/` → `legacy/`

**Interfaces:**
- Consumes: 無
- Produces: 可執行的 `node --test "test/**/*.test.js"`；可用的本機預覽伺服器 `daily`

- [ ] **Step 1: 建立 `package.json`**

```json
{
  "name": "daily-record",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "description": "每日工作紀錄 PWA"
}
```

- [ ] **Step 2: 建立 `.gitignore`**

```
.DS_Store
Thumbs.db
*.log
```

- [ ] **Step 3: 寫一個確認測試環境可用的 smoke test**

建立 `test/smoke.test.js`：

```js
import { test } from "node:test";
import assert from "node:assert/strict";

test("測試環境可執行 ES modules", () => {
  assert.equal(1 + 1, 2);
});
```

- [ ] **Step 4: 執行測試確認環境正常**

```bash
node --test "test/**/*.test.js"
```

Expected: `# pass 1`、`# fail 0`

- [ ] **Step 5: 建立本機預覽設定 `.claude/launch.json`**

```json
{
  "version": "0.0.1",
  "configurations": [
    {
      "name": "daily",
      "runtimeExecutable": "python",
      "runtimeArgs": ["-m", "http.server", "8080"],
      "port": 8080
    }
  ]
}
```

- [ ] **Step 6: 把舊檔案搬進 `legacy/`**

```bash
mkdir -p legacy && git mv "每日紀錄.html" "daily-record.html" "每日紀錄表 A4（一頁兩張）.pdf" "每日紀錄" legacy/
```

- [ ] **Step 7: 確認搬移後倉庫狀態乾淨**

```bash
git status --short
```

Expected: 只看到 `R` （renamed）與 `A`（added）項目，沒有 `??` 未追蹤的舊檔案。

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "chore: set up test harness and move prototypes to legacy/

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```

---

### Task 2: `clock.js` —— 時間純函式

**Files:**
- Create: `js/clock.js`
- Test: `test/clock.test.js`

**Interfaces:**
- Consumes: 無
- Produces:
  - `parseTimeInput(raw: string|null) → "HH:MM" | null`
  - `nowHHMM(d?: Date) → "HH:MM"`
  - `duration(start: string|null, end: string|null) → number | null`（分鐘）
  - `formatDuration(mins: number|null) → string`
  - `todayISO(d?: Date) → "YYYY-MM-DD"`
  - `shiftISO(iso: string, days: number) → "YYYY-MM-DD"`

- [ ] **Step 1: 寫失敗的測試**

建立 `test/clock.test.js`：

```js
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseTimeInput, nowHHMM, duration, formatDuration, todayISO, shiftISO
} from "../js/clock.js";

test("parseTimeInput 接受四位數字", () => {
  assert.equal(parseTimeInput("0912"), "09:12");
  assert.equal(parseTimeInput("1045"), "10:45");
  assert.equal(parseTimeInput("  0912  "), "09:12", "前後空白會被去掉");
});

test("parseTimeInput 接受三位數字，第一位當小時", () => {
  assert.equal(parseTimeInput("930"), "09:30");
});

test("parseTimeInput 接受已經有冒號的格式", () => {
  assert.equal(parseTimeInput("9:12"), "09:12");
  assert.equal(parseTimeInput("09:12"), "09:12");
  assert.equal(parseTimeInput("0:00"), "00:00", "午夜");
});

test("parseTimeInput 拒絕不合法的時間", () => {
  assert.equal(parseTimeInput("2570"), null, "25 點不存在");
  assert.equal(parseTimeInput("2400"), null, "24:00 不接受，午夜用 00:00");
  assert.equal(parseTimeInput("0999"), null, "99 分不存在");
  assert.equal(parseTimeInput("12"), null, "位數不足");
  assert.equal(parseTimeInput("123456"), null, "位數過多");
  assert.equal(parseTimeInput("09-12"), null, "夾雜分隔符不接受");
  assert.equal(parseTimeInput("09.12"), null, "夾雜分隔符不接受");
  assert.equal(parseTimeInput("a9!b1@2#"), null, "夾雜雜訊不接受");
  assert.equal(parseTimeInput("-100"), null, "負號不接受");
  assert.equal(parseTimeInput(""), null);
  assert.equal(parseTimeInput(null), null);
  assert.equal(parseTimeInput(undefined), null);
});

test("nowHHMM 補零到兩位", () => {
  assert.equal(nowHHMM(new Date(2026, 7, 3, 9, 5)), "09:05");
  assert.equal(nowHHMM(new Date(2026, 7, 3, 23, 59)), "23:59");
});

test("duration 算出分鐘數", () => {
  assert.equal(duration("09:12", "10:05"), 53);
  assert.equal(duration("09:00", "09:00"), 0, "開始等於結束是 0 分鐘，不是 null");
});

test("duration 跨午夜加 24 小時", () => {
  assert.equal(duration("23:40", "00:15"), 35);
});

test("duration 缺少任一端就回 null", () => {
  assert.equal(duration("09:12", null), null);
  assert.equal(duration(null, "10:05"), null);
  assert.equal(duration(null, null), null);
});

test("formatDuration 以中文呈現", () => {
  assert.equal(formatDuration(0), "0分");
  assert.equal(formatDuration(53), "53分");
  assert.equal(formatDuration(60), "1小時");
  assert.equal(formatDuration(65), "1小時5分");
  assert.equal(formatDuration(125), "2小時5分");
  assert.equal(formatDuration(null), "");
});

test("todayISO 使用本地時間，不使用 UTC", () => {
  // 台灣時區 UTC+8。本地時間 8/3 早上 7 點，UTC 仍是 8/2 23 點。
  // 若誤用 toISOString() 這裡會得到 "2026-08-02"。
  assert.equal(todayISO(new Date(2026, 7, 3, 7, 0)), "2026-08-03");
  assert.equal(todayISO(new Date(2026, 7, 3, 23, 30)), "2026-08-03");
  assert.equal(todayISO(new Date(2026, 0, 1, 0, 0)), "2026-01-01");
});

test("shiftISO 前後位移日期並正確跨月跨年", () => {
  assert.equal(shiftISO("2026-08-03", -1), "2026-08-02");
  assert.equal(shiftISO("2026-08-03", 1), "2026-08-04");
  assert.equal(shiftISO("2026-08-01", -1), "2026-07-31");
  assert.equal(shiftISO("2026-01-01", -1), "2025-12-31");
  assert.equal(shiftISO("2028-02-28", 1), "2028-02-29", "2028 是閏年");
});
```

- [ ] **Step 2: 執行測試確認失敗**

```bash
node --test test/clock.test.js
```

Expected: FAIL，錯誤訊息為 `Cannot find module` 或找不到 `js/clock.js`

- [ ] **Step 3: 實作 `js/clock.js`**

```js
const pad = n => String(n).padStart(2, "0");

/** 把使用者輸入的時間正規化成 "HH:MM"，無法解析時回 null。 */
export function parseTimeInput(raw) {
  if (raw == null) return null;
  const s = String(raw).trim();
  if (s === "") return null;

  let h, m;
  const colon = s.match(/^(\d{1,2}):(\d{2})$/);
  if (colon) {
    h = Number(colon[1]);
    m = Number(colon[2]);
  } else {
    // 必須整串都是數字。不剝除雜訊字元 —— 那會把 "-100" 讀成 01:00，
    // 而規格要求無法解析的輸入必須被拒絕、讓欄位標紅。
    if (s.match(/^\d{3}$/)) {
      h = Number(s.slice(0, 1));
      m = Number(s.slice(1));
    } else if (s.match(/^\d{4}$/)) {
      h = Number(s.slice(0, 2));
      m = Number(s.slice(2));
    } else {
      return null;
    }
  }

  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return `${pad(h)}:${pad(m)}`;
}

/** 當下時刻的 "HH:MM"。 */
export function nowHHMM(d = new Date()) {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function toMinutes(hhmm) {
  const t = parseTimeInput(hhmm);
  if (t === null) return null;
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

/** 兩個時刻之間的分鐘數。結束早於開始時視為跨午夜。 */
export function duration(start, end) {
  const a = toMinutes(start);
  const b = toMinutes(end);
  if (a === null || b === null) return null;
  return b >= a ? b - a : b + 1440 - a;
}

/** 把分鐘數寫成中文。 */
export function formatDuration(mins) {
  if (mins == null) return "";
  if (mins < 60) return `${mins}分`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h}小時` : `${h}小時${m}分`;
}

/** 本地時間的 "YYYY-MM-DD"。刻意不用 toISOString()，那會依 UTC 換日。 */
export function todayISO(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** 以本地時間位移日期字串。 */
export function shiftISO(iso, days) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return todayISO(dt);
}
```

- [ ] **Step 4: 執行測試確認通過**

```bash
node --test test/clock.test.js
```

Expected: `# pass 11`、`# fail 0`

- [ ] **Step 5: Commit**

```bash
git add js/clock.js test/clock.test.js
git commit -m "feat: add clock module for time parsing and duration

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```

---

### Task 3: `model.js` —— 資料結構與正規化

**Files:**
- Create: `js/model.js`
- Test: `test/model.test.js`

**Interfaces:**
- Consumes: `clock.parseTimeInput`
- Produces:
  - `DAY_VERSION: 1`
  - `newEntryId(now?: number) → string`
  - `blankEntry(overrides?: object) → Entry`
  - `blankDay() → Day`
  - `isValidScore(n: unknown) → boolean`
  - `normalizeEntry(raw: unknown) → Entry`
  - `normalizeDay(raw: unknown) → Day`
  - `findRunning(day: Day) → Entry | null`
  - `isEntryEmpty(entry: Entry) → boolean`
  - `isDayEmpty(day: Day) → boolean`
  - 型別：`Entry = { id, start, end, task, score, note }`、`Day = { v, entries, pains, updatedAt }`

- [ ] **Step 1: 寫失敗的測試**

建立 `test/model.test.js`：

```js
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DAY_VERSION, newEntryId, blankEntry, blankDay, isValidScore,
  normalizeEntry, normalizeDay, findRunning, isEntryEmpty, isDayEmpty
} from "../js/model.js";

test("blankDay 的形狀", () => {
  const d = blankDay();
  assert.equal(d.v, DAY_VERSION);
  assert.deepEqual(d.entries, []);
  assert.deepEqual(d.pains, ["", "", ""]);
  assert.equal(d.updatedAt, 0);
});

test("blankEntry 的預設值，未評分是 null", () => {
  const e = blankEntry();
  assert.equal(e.start, null);
  assert.equal(e.end, null);
  assert.equal(e.task, "");
  assert.equal(e.score, null);
  assert.equal(e.note, "");
  assert.ok(e.id.length > 1);
});

test("blankEntry 可覆寫欄位", () => {
  const e = blankEntry({ start: "09:12", task: "報價單" });
  assert.equal(e.start, "09:12");
  assert.equal(e.task, "報價單");
  assert.equal(e.score, null);
});

test("newEntryId 不重複", () => {
  const ids = new Set(Array.from({ length: 500 }, () => newEntryId()));
  assert.equal(ids.size, 500);
});

test("isValidScore 只接受 -10 到 10 的整數", () => {
  assert.equal(isValidScore(0), true, "0 是合法分數");
  assert.equal(isValidScore(-10), true);
  assert.equal(isValidScore(10), true);
  assert.equal(isValidScore(11), false);
  assert.equal(isValidScore(-11), false);
  assert.equal(isValidScore(1.5), false);
  assert.equal(isValidScore(null), false);
  assert.equal(isValidScore("3"), false);
});

test("normalizeEntry 保留 0 分，不得變成 null", () => {
  assert.equal(normalizeEntry({ score: 0 }).score, 0);
  assert.equal(normalizeEntry({ score: null }).score, null);
  assert.equal(normalizeEntry({ score: 99 }).score, null, "超出範圍視為未評分");
  assert.equal(normalizeEntry({ score: "3" }).score, null, "字串不算分數");
});

test("normalizeEntry 修正壞掉的時間而不拋錯", () => {
  const e = normalizeEntry({ start: "0912", end: "2570", task: 123, note: null });
  assert.equal(e.start, "09:12");
  assert.equal(e.end, null);
  assert.equal(e.task, "", "非字串的任務名稱歸零");
  assert.equal(e.note, "");
});

test("normalizeDay 對垃圾輸入回傳空白資料而不拋錯", () => {
  for (const junk of [null, undefined, 42, "abc", [], { entries: "no" }]) {
    const d = normalizeDay(junk);
    assert.equal(d.v, DAY_VERSION);
    assert.ok(Array.isArray(d.entries));
    assert.ok(Array.isArray(d.pains));
  }
});

test("normalizeDay 保留合法資料", () => {
  const d = normalizeDay({
    v: 1,
    entries: [{ id: "e1", start: "09:00", end: "10:00", task: "A", score: 0, note: "n" }],
    pains: ["痛點一"],
    updatedAt: 123
  });
  assert.equal(d.entries.length, 1);
  assert.equal(d.entries[0].score, 0);
  assert.deepEqual(d.pains, ["痛點一"]);
  assert.equal(d.updatedAt, 123);
});

test("normalizeDay 的 pains 為空陣列時補回三行", () => {
  assert.deepEqual(normalizeDay({ pains: [] }).pains, ["", "", ""]);
});

test("findRunning 找出有開始沒結束的那段", () => {
  const day = normalizeDay({
    entries: [
      { id: "a", start: "09:00", end: "10:00" },
      { id: "b", start: "10:00", end: null },
      { id: "c", start: "11:00", end: null }
    ]
  });
  assert.equal(findRunning(day).id, "b", "回傳第一個未結束的");
});

test("findRunning 忽略連開始都沒有的空卡片", () => {
  const day = normalizeDay({ entries: [{ id: "a", start: null, end: null }] });
  assert.equal(findRunning(day), null);
});

test("findRunning 對空資料回 null", () => {
  assert.equal(findRunning(blankDay()), null);
  assert.equal(findRunning(null), null);
});

test("isEntryEmpty 與 isDayEmpty", () => {
  assert.equal(isEntryEmpty(blankEntry()), true);
  assert.equal(isEntryEmpty(blankEntry({ score: 0 })), false, "0 分算有填");
  assert.equal(isEntryEmpty(blankEntry({ task: "x" })), false);
  assert.equal(isDayEmpty(blankDay()), true);
  assert.equal(isDayEmpty(normalizeDay({ pains: ["痛"] })), false);
  assert.equal(isDayEmpty(normalizeDay({ pains: ["   "] })), true, "只有空白算空");
});
```

- [ ] **Step 2: 執行測試確認失敗**

```bash
node --test test/model.test.js
```

Expected: FAIL，找不到 `js/model.js`

- [ ] **Step 3: 實作 `js/model.js`**

```js
import { parseTimeInput } from "./clock.js";

export const DAY_VERSION = 1;

let idCounter = 0;

/** 產生一個不重複的 entry id。 */
export function newEntryId(now = Date.now()) {
  idCounter = (idCounter + 1) % 1e6;
  return `e${now.toString(36)}${idCounter.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function blankEntry(overrides = {}) {
  return {
    id: newEntryId(),
    start: null,
    end: null,
    task: "",
    score: null,
    note: "",
    ...overrides
  };
}

export function blankDay() {
  return { v: DAY_VERSION, entries: [], pains: ["", "", ""], updatedAt: 0 };
}

/** 只有 -10..10 的整數是分數。0 是合法分數，null 代表尚未評分。 */
export function isValidScore(n) {
  return Number.isInteger(n) && n >= -10 && n <= 10;
}

const asString = v => (typeof v === "string" ? v : "");

/** 把任何輸入整成一個合法的 Entry，絕不拋錯。 */
export function normalizeEntry(raw) {
  const e = raw && typeof raw === "object" ? raw : {};
  return {
    id: asString(e.id) || newEntryId(),
    start: parseTimeInput(e.start),
    end: parseTimeInput(e.end),
    task: asString(e.task),
    score: isValidScore(e.score) ? e.score : null,
    note: asString(e.note)
  };
}

/** 把任何輸入整成一個合法的 Day，絕不拋錯。 */
export function normalizeDay(raw) {
  const d = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const entries = Array.isArray(d.entries) ? d.entries.map(normalizeEntry) : [];
  const pains = Array.isArray(d.pains) && d.pains.length ? d.pains.map(asString) : ["", "", ""];
  return {
    v: DAY_VERSION,
    entries,
    pains,
    updatedAt: Number.isFinite(d.updatedAt) ? d.updatedAt : 0
  };
}

/** 進行中的段落＝有開始時間但沒有結束時間。不另存狀態。 */
export function findRunning(day) {
  if (!day || !Array.isArray(day.entries)) return null;
  return day.entries.find(e => e.start && !e.end) || null;
}

export function isEntryEmpty(entry) {
  return !entry.start && !entry.end && !entry.task.trim()
    && entry.score === null && !entry.note.trim();
}

export function isDayEmpty(day) {
  return day.entries.every(isEntryEmpty) && day.pains.every(p => !p.trim());
}
```

- [ ] **Step 4: 執行測試確認通過**

```bash
node --test test/model.test.js
```

Expected: `# pass 14`、`# fail 0`

- [ ] **Step 5: Commit**

```bash
git add js/model.js test/model.test.js
git commit -m "feat: add model module with tolerant normalization

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```

---

### Task 4: `store.js` —— localStorage 存取層

**Files:**
- Create: `js/store.js`
- Create: `test/helpers/memory-storage.js`
- Test: `test/store.test.js`

**Interfaces:**
- Consumes: `model.normalizeDay`
- Produces: `createStore(options?) → Store`
  - `options`: `{ storage?, delay?: number, now?: () => number }`
  - `store.on(event: "saving"|"saved"|"error", fn)`
  - `store.loadDay(date) → Day`
  - `store.saveDay(date, day) → void`（防抖；存活參照，換日期時先把上一天落地）
  - `store.flush() → { ok: boolean, error?: Error }`（無待寫入資料時回報模組健康狀態）
  - `store.listDays() → string[]`（新到舊）
  - `store.loadAllDays() → { [date]: Day }`
  - `store.deleteDay(date) → void`
  - `store.getMeta(name) → any | null`
  - `store.setMeta(name, value) → { ok: boolean, error?: Error }`
  - `store.clearMeta(name) → void`
  - `store.failures() → string[]`（尚未寫入成功的 key，已排序）

- [ ] **Step 1: 建立 localStorage 測試替身**

建立 `test/helpers/memory-storage.js`：

```js
/** 最小可用的 localStorage 替身。failOnSet 為 true 時模擬配額滿。 */
export class MemoryStorage {
  constructor() {
    this.map = new Map();
    this.failOnSet = false;
  }
  get length() { return this.map.size; }
  key(i) { return [...this.map.keys()][i] ?? null; }
  getItem(k) { return this.map.has(k) ? this.map.get(k) : null; }
  setItem(k, v) {
    if (this.failOnSet) {
      const err = new Error("QuotaExceededError");
      err.name = "QuotaExceededError";
      throw err;
    }
    this.map.set(k, String(v));
  }
  removeItem(k) { this.map.delete(k); }
}
```

- [ ] **Step 2: 寫失敗的測試**

建立 `test/store.test.js`：

```js
import { test } from "node:test";
import assert from "node:assert/strict";
import { createStore } from "../js/store.js";
import { blankDay, blankEntry } from "../js/model.js";
import { MemoryStorage } from "./helpers/memory-storage.js";

const wait = ms => new Promise(r => setTimeout(r, ms));

function dayWith(task) {
  const d = blankDay();
  d.entries.push(blankEntry({ task }));
  return d;
}

test("沒有資料的日期回傳空白 Day", () => {
  const store = createStore({ storage: new MemoryStorage() });
  const d = store.loadDay("2026-08-03");
  assert.deepEqual(d.entries, []);
});

test("存了再讀回得到同樣的內容", () => {
  const store = createStore({ storage: new MemoryStorage(), delay: 5 });
  store.saveDay("2026-08-03", dayWith("報價單"));
  store.flush();
  assert.equal(store.loadDay("2026-08-03").entries[0].task, "報價單");
});

test("防抖：連續多次改動只寫入一次", async () => {
  const storage = new MemoryStorage();
  let writes = 0;
  const orig = storage.setItem.bind(storage);
  storage.setItem = (k, v) => { writes++; orig(k, v); };

  const store = createStore({ storage, delay: 20 });
  store.saveDay("2026-08-03", dayWith("a"));
  store.saveDay("2026-08-03", dayWith("ab"));
  store.saveDay("2026-08-03", dayWith("abc"));
  await wait(60);

  assert.equal(writes, 1);
  assert.equal(store.loadDay("2026-08-03").entries[0].task, "abc", "寫入的是最後一次的內容");
});

test("寫入時更新 updatedAt", () => {
  const store = createStore({ storage: new MemoryStorage(), now: () => 999 });
  store.saveDay("2026-08-03", dayWith("x"));
  store.flush();
  assert.equal(store.loadDay("2026-08-03").updatedAt, 999);
});

test("寫入失敗時發出 error 事件，不靜默吞掉", () => {
  const storage = new MemoryStorage();
  storage.failOnSet = true;
  const store = createStore({ storage });
  const errors = [];
  store.on("error", e => errors.push(e));

  store.saveDay("2026-08-03", dayWith("x"));
  const result = store.flush();

  assert.equal(result.ok, false);
  assert.equal(errors.length, 1);
  assert.equal(errors[0].name, "QuotaExceededError");
});

test("寫入成功發出 saved 事件", () => {
  const store = createStore({ storage: new MemoryStorage() });
  const saved = [];
  store.on("saved", d => saved.push(d));
  store.saveDay("2026-08-03", dayWith("x"));
  store.flush();
  assert.deepEqual(saved, ["2026-08-03"]);
});

test("JSON 壞掉時回空白資料，並把原始字串留在 corrupt: 前綴下", () => {
  const storage = new MemoryStorage();
  storage.setItem("day:2026-08-03", "{這不是 JSON");
  const store = createStore({ storage });

  const d = store.loadDay("2026-08-03");

  assert.deepEqual(d.entries, [], "壞資料視為空白");
  assert.equal(storage.getItem("corrupt:day:2026-08-03"), "{這不是 JSON", "原始字串保留");
  assert.equal(storage.getItem("day:2026-08-03"), "{這不是 JSON", "不覆寫原本的 key");
});

test("listDays 由新到舊，且不含 meta 與 corrupt", () => {
  const storage = new MemoryStorage();
  const store = createStore({ storage });
  for (const d of ["2026-08-01", "2026-08-03", "2026-08-02"]) {
    store.saveDay(d, dayWith(d));
    store.flush();
  }
  store.setMeta("running", { date: "2026-08-03" });
  storage.setItem("corrupt:day:2026-07-01", "x");

  assert.deepEqual(store.listDays(), ["2026-08-03", "2026-08-02", "2026-08-01"]);
});

test("loadAllDays 回傳全部日期的資料", () => {
  const store = createStore({ storage: new MemoryStorage() });
  store.saveDay("2026-08-01", dayWith("一")); store.flush();
  store.saveDay("2026-08-02", dayWith("二")); store.flush();

  const all = store.loadAllDays();
  assert.deepEqual(Object.keys(all).sort(), ["2026-08-01", "2026-08-02"]);
  assert.equal(all["2026-08-02"].entries[0].task, "二");
});

test("deleteDay 移除該日資料", () => {
  const store = createStore({ storage: new MemoryStorage() });
  store.saveDay("2026-08-03", dayWith("x")); store.flush();
  store.deleteDay("2026-08-03");
  assert.deepEqual(store.listDays(), []);
});

test("meta 的存取與清除", () => {
  const store = createStore({ storage: new MemoryStorage() });
  assert.equal(store.getMeta("running"), null);
  store.setMeta("running", { date: "2026-08-02", entryId: "e1" });
  assert.deepEqual(store.getMeta("running"), { date: "2026-08-02", entryId: "e1" });
  store.clearMeta("running");
  assert.equal(store.getMeta("running"), null);
});

test("meta 內容壞掉時回 null 而不拋錯", () => {
  const storage = new MemoryStorage();
  storage.setItem("meta:running", "{壞掉");
  const store = createStore({ storage });
  assert.equal(store.getMeta("running"), null);
});

test("flush 在沒有待寫入資料時是安全的", () => {
  const store = createStore({ storage: new MemoryStorage() });
  assert.deepEqual(store.flush(), { ok: true });
});
```

- [ ] **Step 3: 執行測試確認失敗**

```bash
node --test test/store.test.js
```

Expected: FAIL，找不到 `js/store.js`

- [ ] **Step 4: 實作 `js/store.js`**

```js
import { normalizeDay } from "./model.js";

const DAY_PREFIX = "day:";
const META_PREFIX = "meta:";
const CORRUPT_PREFIX = "corrupt:";

/**
 * 唯一存取 localStorage 的模組。
 * 所有寫入失敗都會以 "error" 事件對外通報，絕不靜默失敗。
 */
export function createStore({
  storage = globalThis.localStorage,
  delay = 300,
  now = () => Date.now()
} = {}) {
  const listeners = { saving: [], saved: [], error: [] };
  let timer = null;
  let pending = null;
  // key（例如 "day:2026-08-03"、"meta:running"、"corrupt:day:2026-08-03"）
  // → 該 key 最近一次寫入失敗的 Error。只有對「同一個 key」的成功寫入
  // 才能清掉它自己的紀錄；任何其他 key 的成功都不能把它洗掉。
  const failedKeys = new Map();

  const emit = (evt, payload) => { for (const fn of listeners[evt]) fn(payload); };

  function writeNow(date, day) {
    day.updatedAt = now();
    const key = DAY_PREFIX + date;
    try {
      storage.setItem(key, JSON.stringify(day));
      failedKeys.delete(key);
      emit("saved", date);
      return { ok: true };
    } catch (error) {
      failedKeys.set(key, error);
      emit("error", error);
      return { ok: false, error };
    }
  }

  return {
    on(evt, fn) {
      if (!listeners[evt]) {
        throw new Error(`未知的事件名稱 "${evt}"，合法值為 saving、saved、error`);
      }
      listeners[evt].push(fn);
    },

    loadDay(date) {
      const key = DAY_PREFIX + date;
      const raw = storage.getItem(key);
      if (raw == null) return normalizeDay(null);
      try {
        return normalizeDay(JSON.parse(raw));
      } catch {
        // 壞掉的資料另存一份，不覆寫原始 key，至少留下救回來的可能。
        // 這份備份寫入失敗一樣要通報，不能靜默吞掉——它是唯一保留壞資料的機會。
        const corruptKey = CORRUPT_PREFIX + key;
        try {
          storage.setItem(corruptKey, raw);
          failedKeys.delete(corruptKey);
        } catch (error) {
          failedKeys.set(corruptKey, error);
          emit("error", error);
        }
        return normalizeDay(null);
      }
    },

    // saveDay 存的是傳入物件的「活參照」，不是快照：呼叫端在多次按鍵之間
    // 持續修改同一個記憶體中的 day 物件，計時器觸發時寫入的就是那個物件
    // 當下的內容（last-write-wins）。這是刻意設計，不要改成存快照。
    saveDay(date, day) {
      if (pending && pending.date !== date) {
        // 換日期了：先把上一個日期待寫入的資料同步落地，
        // 不能讓它被新日期的排程直接覆蓋、憑空消失。
        const p = pending;
        pending = null;
        clearTimeout(timer);
        timer = null;
        writeNow(p.date, p.day);
      }
      pending = { date, day };
      emit("saving");
      clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        const p = pending;
        pending = null;
        writeNow(p.date, p.day);
      }, delay);
    },

    flush() {
      if (!timer) {
        if (failedKeys.size === 0) return { ok: true };
        return { ok: false, error: failedKeys.values().next().value };
      }
      clearTimeout(timer);
      timer = null;
      const p = pending;
      pending = null;
      return writeNow(p.date, p.day);
    },

    listDays() {
      const out = [];
      for (let i = 0; i < storage.length; i++) {
        const k = storage.key(i);
        if (k && k.startsWith(DAY_PREFIX)) out.push(k.slice(DAY_PREFIX.length));
      }
      return out.sort().reverse();
    },

    loadAllDays() {
      const out = {};
      for (const date of this.listDays()) out[date] = this.loadDay(date);
      return out;
    },

    deleteDay(date) {
      // 同一天若還有防抖佇列裡待寫入的資料，必須先丟掉，否則後面某次
      // flush()（例如呼叫端接著 load() 觸發的那次）會把這個已刪除的
      // 日期重新寫回 storage——使用者看到「已刪除」，資料卻又復活。
      // 別的日期的待寫入資料不受影響，照原本的排程繼續寫。
      if (pending && pending.date === date) {
        pending = null;
        clearTimeout(timer);
        timer = null;
      }
      storage.removeItem(DAY_PREFIX + date);
      // 這天不再需要寫入了，之前的失敗紀錄（如果有）就此解除。
      failedKeys.delete(DAY_PREFIX + date);
    },

    getMeta(name) {
      const raw = storage.getItem(META_PREFIX + name);
      if (raw == null) return null;
      try { return JSON.parse(raw); } catch { return null; }
    },

    setMeta(name, value) {
      const key = META_PREFIX + name;
      try {
        storage.setItem(key, JSON.stringify(value));
        failedKeys.delete(key);
        return { ok: true };
      } catch (error) {
        failedKeys.set(key, error);
        emit("error", error);
        return { ok: false, error };
      }
    },

    clearMeta(name) { storage.removeItem(META_PREFIX + name); },

    failures() {
      return [...failedKeys.keys()].sort();
    }
  };
}
```

- [ ] **Step 5: 執行測試確認通過**

```bash
node --test test/store.test.js
```

Expected: `# pass 27`、`# fail 0`

- [ ] **Step 6: Commit**

```bash
git add js/store.js test/store.test.js test/helpers/memory-storage.js
git commit -m "feat: add localStorage store with debounce and failure reporting

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```

---

### Task 5: `export.js` —— 匯出與匯入

**Files:**
- Create: `js/export.js`
- Test: `test/export.test.js`

**Interfaces:**
- Consumes: `model.normalizeDay`、`clock.duration`
- Produces:
  - `BACKUP_APP: "daily-record"`、`BACKUP_VERSION: 1`
  - `toBackupJSON(days: {[date]: Day}, exportedAt?: number) → string`
  - `parseBackupJSON(text: string) → { ok: true, days } | { ok: false, error: string }`
  - `toCSV(days: {[date]: Day}) → string`
  - `backupFilename(todayIso: string) → string`
  - `csvFilename(todayIso: string) → string`

- [ ] **Step 1: 寫失敗的測試**

建立 `test/export.test.js`：

```js
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BACKUP_APP, BACKUP_VERSION, toBackupJSON, parseBackupJSON, toCSV,
  backupFilename, csvFilename
} from "../js/export.js";
import { blankDay, blankEntry, normalizeDay } from "../js/model.js";

function sampleDays() {
  const d = blankDay();
  d.entries.push(blankEntry({ id: "e1", start: "09:12", end: "10:05", task: "報價單", score: -4, note: "被打斷" }));
  d.entries.push(blankEntry({ id: "e2", start: "10:10", end: "10:40", task: "會議", score: 0, note: "" }));
  d.entries.push(blankEntry({ id: "e3", start: "11:00", end: null, task: "進行中", score: null, note: "" }));
  d.pains = ["東西太多", "", "  "];
  return { "2026-08-03": d };
}

test("匯出的 JSON 帶有辨識資訊", () => {
  const obj = JSON.parse(toBackupJSON(sampleDays(), 1754203920000));
  assert.equal(obj.app, BACKUP_APP);
  assert.equal(obj.v, BACKUP_VERSION);
  assert.equal(obj.exportedAt, 1754203920000);
  assert.ok(obj.days["2026-08-03"]);
});

test("JSON round-trip 拿回一模一樣的資料", () => {
  const days = sampleDays();
  const parsed = parseBackupJSON(toBackupJSON(days));
  assert.equal(parsed.ok, true);
  assert.deepEqual(parsed.days, days);
});

test("round-trip 保留 0 分與 null 的差異", () => {
  const parsed = parseBackupJSON(toBackupJSON(sampleDays()));
  const entries = parsed.days["2026-08-03"].entries;
  assert.equal(entries[1].score, 0);
  assert.equal(entries[2].score, null);
});

test("匯入拒絕不是 JSON 的內容", () => {
  const r = parseBackupJSON("這不是 JSON");
  assert.equal(r.ok, false);
  assert.match(r.error, /JSON/);
});

test("匯入拒絕別的 App 的備份檔", () => {
  const r = parseBackupJSON(JSON.stringify({ app: "something-else", v: 1, days: {} }));
  assert.equal(r.ok, false);
  assert.match(r.error, /每日紀錄/);
});

test("匯入拒絕不支援的版本", () => {
  const r = parseBackupJSON(JSON.stringify({ app: BACKUP_APP, v: 99, days: {} }));
  assert.equal(r.ok, false);
  assert.match(r.error, /版本/);
});

test("匯入拒絕格式錯誤的日期，且整批不寫入", () => {
  const r = parseBackupJSON(JSON.stringify({
    app: BACKUP_APP, v: BACKUP_VERSION,
    days: { "2026-08-03": blankDay(), "八月三號": blankDay() }
  }));
  assert.equal(r.ok, false);
  assert.match(r.error, /日期/);
  assert.equal(r.days, undefined, "驗證未過不得回傳部分資料");
});

test("匯入時把壞掉的欄位正規化掉", () => {
  const r = parseBackupJSON(JSON.stringify({
    app: BACKUP_APP, v: BACKUP_VERSION,
    days: { "2026-08-03": { entries: [{ score: 999, start: "2570" }] } }
  }));
  assert.equal(r.ok, true);
  assert.equal(r.days["2026-08-03"].entries[0].score, null);
  assert.equal(r.days["2026-08-03"].entries[0].start, null);
});

test("CSV 的表頭與 BOM", () => {
  const csv = toCSV(sampleDays());
  assert.ok(csv.startsWith("\uFEFF"), "帶 BOM，Excel 才不會亂碼");
  assert.equal(csv.split("\r\n")[0], "\uFEFF日期,開始,結束,時長分鐘,任務,評分,說明");
});

test("CSV 逐列輸出，含時長", () => {
  const rows = toCSV(sampleDays()).split("\r\n");
  assert.equal(rows[1], '"2026-08-03","09:12","10:05","53","報價單","-4","被打斷"');
});

test("CSV 的 0 分輸出 0，未評分輸出空字串", () => {
  const rows = toCSV(sampleDays()).split("\r\n");
  assert.ok(rows[2].includes('"0"'), "0 分要出現");
  assert.equal(rows[3], '"2026-08-03","11:00","","","進行中","",""', "未評分與未結束都是空字串");
});

test("CSV 把痛點放在標記列，空白的痛點不輸出", () => {
  const rows = toCSV(sampleDays()).split("\r\n");
  assert.equal(rows[4], '"2026-08-03","","","","【痛點與需求】","","東西太多"');
  assert.equal(rows.length, 5, "空字串與只有空白的痛點都略過");
});

test("CSV 跳脫雙引號", () => {
  const d = blankDay();
  d.entries.push(blankEntry({ task: '他說 "好"', start: "09:00", end: "09:30" }));
  const rows = toCSV({ "2026-08-03": d }).split("\r\n");
  assert.ok(rows[1].includes('"他說 ""好"""'));
});

test("CSV 略過完全空白的列", () => {
  const d = blankDay();
  d.entries.push(blankEntry());
  assert.equal(toCSV({ "2026-08-03": d }).split("\r\n").length, 1, "只剩表頭");
});

test("CSV 依日期排序", () => {
  const days = { "2026-08-05": blankDay(), "2026-08-01": blankDay() };
  days["2026-08-05"].entries.push(blankEntry({ task: "後" }));
  days["2026-08-01"].entries.push(blankEntry({ task: "先" }));
  const rows = toCSV(days).split("\r\n");
  assert.ok(rows[1].includes("先"));
  assert.ok(rows[2].includes("後"));
});

test("檔名帶日期", () => {
  assert.equal(backupFilename("2026-08-03"), "每日紀錄備份_2026-08-03.json");
  assert.equal(csvFilename("2026-08-03"), "每日紀錄_2026-08-03.csv");
});
```

- [ ] **Step 2: 執行測試確認失敗**

```bash
node --test test/export.test.js
```

Expected: FAIL，找不到 `js/export.js`

- [ ] **Step 3: 實作 `js/export.js`**

```js
import { normalizeDay, isEntryEmpty } from "./model.js";
import { duration } from "./clock.js";

export const BACKUP_APP = "daily-record";
export const BACKUP_VERSION = 1;

const CSV_HEADER = "日期,開始,結束,時長分鐘,任務,評分,說明";
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const FORMULA_LEAD_RE = /^[=+\-@]/;

/** 使用者輸入的文字欄位若以 =、+、-、@ 開頭，前面加單引號，避免被試算表當公式執行。 */
const escapeFormula = v => (FORMULA_LEAD_RE.test(v) ? `'${v}` : v);

const q = v => `"${String(v ?? "").replace(/"/g, '""')}"`;

/** 完整備份，可再匯入。 */
export function toBackupJSON(days, exportedAt = Date.now()) {
  return JSON.stringify({ app: BACKUP_APP, v: BACKUP_VERSION, exportedAt, days }, null, 2);
}

/** 驗證整份備份檔；任一處不合格就整批拒絕，不做部分匯入。 */
export function parseBackupJSON(text) {
  let obj;
  try {
    obj = JSON.parse(text);
  } catch {
    return { ok: false, error: "這個檔案不是有效的 JSON" };
  }
  if (!obj || typeof obj !== "object") return { ok: false, error: "這個檔案不是有效的 JSON" };
  if (obj.app !== BACKUP_APP) return { ok: false, error: "這不是「每日紀錄」的備份檔" };
  if (obj.v !== BACKUP_VERSION) return { ok: false, error: `不支援的備份版本：${obj.v}` };
  if (!obj.days || typeof obj.days !== "object" || Array.isArray(obj.days)) return { ok: false, error: "備份檔裡沒有任何日期資料" };

  const days = {};
  for (const [date, day] of Object.entries(obj.days)) {
    if (!DATE_RE.test(date)) return { ok: false, error: `日期格式錯誤：${date}` };
    days[date] = normalizeDay(day);
  }
  return { ok: true, days };
}

/** 給電腦端分析用的 CSV，不負責匯回。 */
export function toCSV(days) {
  const lines = [CSV_HEADER];
  for (const date of Object.keys(days).sort()) {
    const day = normalizeDay(days[date]);
    for (const e of day.entries) {
      if (isEntryEmpty(e)) continue;
      const mins = duration(e.start, e.end);
      lines.push([
        date,
        e.start ?? "",
        e.end ?? "",
        mins ?? "",
        escapeFormula(e.task),
        e.score === null ? "" : e.score,
        escapeFormula(e.note)
      ].map(q).join(","));
    }
    for (const p of day.pains) {
      if (p.trim()) lines.push([date, "", "", "", "【痛點與需求】", "", escapeFormula(p)].map(q).join(","));
    }
  }
  return "﻿" + lines.join("\r\n");
}

export const backupFilename = todayIso => `每日紀錄備份_${todayIso}.json`;
export const csvFilename = todayIso => `每日紀錄_${todayIso}.csv`;
```

- [ ] **Step 4: 執行測試確認通過**

```bash
node --test test/export.test.js
```

Expected: `# pass 21`、`# fail 0`

- [ ] **Step 5: 執行全部測試，確認沒有互相影響**

```bash
node --test "test/**/*.test.js"
```

Expected: `# fail 0`

- [ ] **Step 6: Commit**

```bash
git add js/export.js test/export.test.js
git commit -m "feat: add JSON backup and CSV export

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```

---

### Task 6: 畫面骨架與任務卡片

**Files:**
- Create: `index.html`
- Create: `css/app.css`
- Create: `js/ui/entry-card.js`
- Create: `js/main.js`

**Interfaces:**
- Consumes: `clock.*`、`model.*`、`store.createStore`
- Produces:
  - `renderEntryCard(entry: Entry, handlers) → HTMLElement`
    - `handlers.onPatch(patch: Partial<Entry>) → void`
    - `handlers.onDelete() → void`
  - DOM 錨點 id：`#app`、`#header`、`#banner`、`#list`、`#pains`、`#mainbtn`

**重要：不做全畫面重繪。** 文字輸入與滑桿只更新自己的 DOM，否則使用者打字打到一半焦點會被抽掉。只有「換日期」「新增卡片」「刪除卡片」才重繪列表。

- [ ] **Step 1: 建立 `index.html`**

```html
<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="light only">
<meta name="theme-color" content="#1a1a1a">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="apple-mobile-web-app-title" content="每日紀錄">
<title>每日紀錄</title>
<link rel="stylesheet" href="css/app.css">
</head>
<body>
  <div id="app">
    <header id="header"></header>
    <div id="banner"></div>
    <main id="list"></main>
    <section id="pains"></section>
    <div id="mainbtn"></div>
  </div>
  <script type="module" src="js/main.js"></script>
</body>
</html>
```

- [ ] **Step 2: 建立 `css/app.css`**

```css
:root {
  color-scheme: light only;
  --ink: #1a1a1a;
  --line: #d8d8d8;
  --muted: #8a8a8a;
  --bg: #f2f2f5;
  --card: #ffffff;
  --accent: #1a1a1a;
  --danger: #c0261b;
  --bar-h: 76px;
}

* { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }

html, body {
  margin: 0;
  background: var(--bg);
  color: var(--ink);
  font-family: "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", system-ui, sans-serif;
  -webkit-text-size-adjust: 100%;
  overscroll-behavior: none;
}

/* 所有輸入元件字級一律 >=16px，低於此值 iOS 會在聚焦時自動放大畫面且不縮回。 */
input, button, textarea, select { font: inherit; font-size: 16px; }

#app {
  max-width: 640px;
  margin: 0 auto;
  padding: 0 12px calc(var(--bar-h) + env(safe-area-inset-bottom) + 24px);
}

#list { display: block; }

/* ---- 任務卡片 ---- */
.card {
  background: var(--card);
  border-radius: 14px;
  padding: 12px 14px 14px;
  margin-bottom: 12px;
  box-shadow: 0 1px 2px rgba(0,0,0,.06);
}
.card.running { box-shadow: 0 0 0 2px var(--accent); }

.card-timerow {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--muted);
  margin-bottom: 8px;
}
.time-btn {
  border: 0;
  background: transparent;
  color: var(--ink);
  padding: 6px 4px;
  min-height: 44px;
  cursor: pointer;
}
.time-btn.empty { color: var(--muted); }
.time-input {
  width: 5.5em;
  border: 0;
  border-bottom: 2px solid var(--accent);
  background: transparent;
  padding: 6px 2px;
  min-height: 44px;
}
.time-input.invalid { border-bottom-color: var(--danger); color: var(--danger); }
.dur { margin-left: auto; font-size: 14px; }
.running-tag { margin-left: auto; font-size: 14px; color: var(--accent); font-weight: 700; }
.card-del {
  border: 0; background: transparent; color: var(--muted);
  font-size: 20px; line-height: 1; padding: 6px 8px; min-height: 44px; cursor: pointer;
}

.task-input, .note-input {
  width: 100%;
  border: 0;
  border-bottom: 1px solid var(--line);
  background: transparent;
  padding: 10px 2px;
  min-height: 44px;
}
.task-input { font-weight: 600; }
.note-input { border-bottom: 0; color: #444; }

/* ---- 評分 ---- */
.score-wrap { padding: 10px 0 2px; text-align: center; }
.score-row { display: flex; align-items: center; justify-content: center; gap: 14px; }
.score-step {
  border: 1px solid var(--line); background: #fff; border-radius: 999px;
  width: 44px; height: 44px; cursor: pointer;
}
.score-value {
  font-size: 40px; font-weight: 700; min-width: 2.6em;
  border: 0; background: transparent; text-align: center;
  padding: 0; cursor: pointer; font-variant-numeric: tabular-nums;
}
.score-value.unset { color: var(--muted); }
.score-value.pos { color: #1c6b2f; }
.score-value.neg { color: var(--danger); }

/* 拒絕閃示：不能只靠文字顏色，負分數本身就是紅字，會蓋掉這個訊號。
   改用背景色 + 外框光暈，不論控制項原本是什麼顏色都看得出來。 */
.rejected {
  background: #fdecea;
  box-shadow: 0 0 0 2px var(--danger);
  border-radius: 8px;
}
.score-input {
  font-size: 40px; font-weight: 700; width: 3em; text-align: center;
  border: 0; border-bottom: 2px solid var(--accent); background: transparent;
}
.score-input.invalid { border-bottom-color: var(--danger); color: var(--danger); }
input[type=range].slider {
  -webkit-appearance: none; appearance: none;
  width: 100%; height: 44px; background: transparent; margin: 4px 0 0;
}
input[type=range].slider::-webkit-slider-runnable-track {
  height: 4px; background: var(--line); border-radius: 2px;
}
input[type=range].slider::-webkit-slider-thumb {
  -webkit-appearance: none; appearance: none;
  width: 30px; height: 30px; border-radius: 50%;
  background: var(--accent); margin-top: -13px;
}
.scale { display: flex; justify-content: space-between; color: var(--muted); font-size: 13px; }

/* ---- 空狀態 ---- */
.empty-hint { text-align: center; color: var(--muted); padding: 48px 20px; line-height: 1.9; }
```

- [ ] **Step 3: 實作 `js/ui/entry-card.js`**

```js
import { duration, formatDuration, parseTimeInput } from "../clock.js";

/** 每個控制項目前掛著的「移除 .rejected」計時器 id，讓重複觸發不會互相打架。 */
const rejectedTimers = new WeakMap();

/**
 * 關閉行內編輯器：把 input 換回原本的顯示控制項（button）。
 * 不合法輸入走這裡時傳入 { reject: true }：不寫入任何值，只是把控制項換回來，
 * 並短暫套用 .rejected 讓使用者看到「這次輸入被拒絕了」；
 * 使用者按 Escape 主動取消則不傳，安靜復原、沒有紅色提示。
 *
 * 無論哪個分支，一律先清掉這個控制項上一輪可能還沒結束的閃示：
 * 否則「打錯→閃紅→1.2 秒內又打對」會讓剛存好的正確值被舊計時器誤判成拒絕狀態，
 * Escape 取消也可能繼承前一次殘留的紅框，兩次連續拒絕還會互相搶著把 class 提早拿掉。
 */
function closeEditor(input, control, { reject = false } = {}) {
  input.replaceWith(control);

  const pending = rejectedTimers.get(control);
  if (pending !== undefined) clearTimeout(pending);
  control.classList.remove("rejected");

  if (reject) {
    control.classList.add("rejected");
    const id = setTimeout(() => {
      control.classList.remove("rejected");
      rejectedTimers.delete(control);
    }, 1200);
    rejectedTimers.set(control, id);
  } else {
    rejectedTimers.delete(control);
  }
}

/** 建立一張任務卡片。卡片自行更新內部 DOM，不觸發整頁重繪。 */
export function renderEntryCard(entry, { onPatch, onDelete }) {
  const el = document.createElement("div");
  el.className = "card";
  el.dataset.id = entry.id;

  const timeRow = document.createElement("div");
  timeRow.className = "card-timerow";

  const startBtn = timeButton("start");
  const dash = document.createElement("span");
  dash.textContent = "–";
  const endBtn = timeButton("end");

  const tail = document.createElement("span");

  const del = document.createElement("button");
  del.className = "card-del";
  del.type = "button";
  del.textContent = "×";
  del.setAttribute("aria-label", "刪除這段");
  del.addEventListener("click", () => onDelete());

  timeRow.append(startBtn, dash, endBtn, tail, del);

  const task = document.createElement("input");
  task.className = "task-input";
  task.type = "text";
  task.placeholder = "任務";
  task.value = entry.task;
  task.addEventListener("input", () => onPatch({ task: task.value }));

  const scoreWrap = buildScore();

  const note = document.createElement("input");
  note.className = "note-input";
  note.type = "text";
  note.placeholder = "說明（選填）";
  note.value = entry.note;
  note.addEventListener("input", () => onPatch({ note: note.value }));

  el.append(timeRow, task, scoreWrap, note);
  refreshTime();
  return el;

  // ---- 時間 ----
  function timeButton(field) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "time-btn";
    b.addEventListener("click", () => editTime(field, b));
    return b;
  }

  function editTime(field, btn) {
    const input = document.createElement("input");
    input.className = "time-input";
    input.type = "text";
    input.inputMode = "numeric";
    input.placeholder = "0912";
    input.value = entry[field] ?? "";
    btn.replaceWith(input);
    input.focus();
    input.select();

    const commit = () => {
      const raw = input.value.trim();
      if (raw === "") {
        entry[field] = null;
        onPatch({ [field]: null });
        closeEditor(input, btn);
        refreshTime();
        return;
      }
      const parsed = parseTimeInput(raw);
      if (parsed === null) {
        closeEditor(input, btn, { reject: true }); // 不合法：不寫入，還原並閃紅提示
        return;
      }
      entry[field] = parsed;
      onPatch({ [field]: parsed });
      closeEditor(input, btn);
      refreshTime();
    };

    input.addEventListener("blur", commit);
    input.addEventListener("keydown", e => {
      if (e.key === "Enter") {
        input.blur();
      } else if (e.key === "Escape") {
        input.removeEventListener("blur", commit); // 明確取消：不觸發 commit，不寫入，不閃紅
        closeEditor(input, btn);
      }
    });
    input.addEventListener("input", () => {
      const raw = input.value.trim();
      input.classList.toggle("invalid", raw !== "" && parseTimeInput(raw) === null);
    });
  }

  function refreshTime() {
    setTimeBtn(startBtn, entry.start, "開始時間");
    setTimeBtn(endBtn, entry.end, "結束時間");
    tail.className = "";
    if (entry.start && !entry.end) {
      tail.className = "running-tag";
      tail.textContent = "進行中";
      el.classList.add("running");
    } else {
      el.classList.remove("running");
      const mins = duration(entry.start, entry.end);
      tail.className = "dur";
      tail.textContent = formatDuration(mins);
    }
  }

  function setTimeBtn(btn, value, label) {
    btn.textContent = value ?? "--:--";
    btn.classList.toggle("empty", !value);
    btn.setAttribute("aria-label", label);
  }

  // ---- 評分 ----
  function buildScore() {
    const wrap = document.createElement("div");
    wrap.className = "score-wrap";

    const row = document.createElement("div");
    row.className = "score-row";

    const minus = stepButton("−", -1);
    const value = document.createElement("button");
    value.type = "button";
    value.className = "score-value";
    const plus = stepButton("＋", 1);
    row.append(minus, value, plus);

    const slider = document.createElement("input");
    slider.className = "slider";
    slider.type = "range";
    slider.min = "-10";
    slider.max = "10";
    slider.step = "1";
    slider.setAttribute("aria-label", "評分");

    const scale = document.createElement("div");
    scale.className = "scale";
    const left = document.createElement("span"); left.textContent = "−10";
    const right = document.createElement("span"); right.textContent = "+10";
    scale.append(left, right);

    wrap.append(row, slider, scale);

    slider.addEventListener("input", () => setScore(Number(slider.value)));
    value.addEventListener("click", editScore);

    refreshScore();
    return wrap;

    function stepButton(label, delta) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "score-step";
      b.textContent = label;
      b.addEventListener("click", () => {
        const base = entry.score ?? 0;
        setScore(Math.max(-10, Math.min(10, base + delta)));
      });
      return b;
    }

    function setScore(n) {
      entry.score = n;
      onPatch({ score: n });
      refreshScore();
    }

    /** 點數字進入輸入；清空即退回「尚未評分」。 */
    function editScore() {
      const input = document.createElement("input");
      input.className = "score-input";
      input.type = "text";
      // 刻意不設 inputMode="numeric"：iOS 的數字鍵盤沒有負號鍵，會讓 −10..−1 打不出來。
      input.value = entry.score === null ? "" : String(entry.score);
      input.placeholder = "—";
      value.replaceWith(input);
      input.focus();
      input.select();

      const isValidScore = n => Number.isInteger(n) && n >= -10 && n <= 10;

      const commit = () => {
        const raw = input.value.trim();
        if (raw === "") {
          entry.score = null;
          onPatch({ score: null });
          closeEditor(input, value);
          refreshScore();
          return;
        }
        const n = Number(raw);
        if (!isValidScore(n)) {
          closeEditor(input, value, { reject: true }); // 不合法：不寫入，還原並閃紅提示
          return;
        }
        entry.score = n;
        onPatch({ score: n });
        closeEditor(input, value);
        refreshScore();
      };

      input.addEventListener("blur", commit);
      input.addEventListener("keydown", e => {
        if (e.key === "Enter") {
          input.blur();
        } else if (e.key === "Escape") {
          input.removeEventListener("blur", commit); // 明確取消：不觸發 commit，不寫入，不閃紅
          closeEditor(input, value);
        }
      });
      input.addEventListener("input", () => {
        const raw = input.value.trim();
        input.classList.toggle("invalid", raw !== "" && !isValidScore(Number(raw)));
      });
    }

    function refreshScore() {
      const s = entry.score;
      value.textContent = s === null ? "—" : String(s);
      value.className = "score-value"
        + (s === null ? " unset" : s > 0 ? " pos" : s < 0 ? " neg" : "");
      slider.value = String(s ?? 0);
    }
  }
}
```

- [ ] **Step 4: 實作 `js/main.js`（本階段只做：載入當天、渲染卡片、存檔）**

```js
import { todayISO } from "./clock.js";
import { blankEntry, normalizeDay } from "./model.js";
import { createStore } from "./store.js";
import { renderEntryCard } from "./ui/entry-card.js";

const store = createStore();
const listEl = document.getElementById("list");

let date = todayISO();
let day = normalizeDay(null);

function save() { store.saveDay(date, day); }

function renderList() {
  listEl.replaceChildren();
  if (day.entries.length === 0) {
    const hint = document.createElement("p");
    hint.className = "empty-hint";
    hint.textContent = "今天還沒有紀錄。";
    listEl.append(hint);
    return;
  }
  for (const entry of day.entries) {
    listEl.append(renderEntryCard(entry, {
      onPatch: patch => { Object.assign(entry, patch); save(); },
      onDelete: () => {
        day.entries = day.entries.filter(e => e.id !== entry.id);
        save();
        renderList();
      }
    }));
  }
}

function load(nextDate) {
  store.flush();
  date = nextDate;
  day = store.loadDay(date);
  renderList();
}

// 離開頁面前把待寫入的資料落地，避免防抖期間關掉 App 就掉最後一筆。
addEventListener("pagehide", () => store.flush());
addEventListener("visibilitychange", () => { if (document.hidden) store.flush(); });

// 暫時提供的除錯入口，Task 8 會被真正的主按鈕取代。
globalThis.__addEntry = () => { day.entries.push(blankEntry()); save(); renderList(); };

load(date);
```

- [ ] **Step 5: 啟動預覽伺服器並在 iPhone 尺寸下檢查**

用 `preview_start` 啟動名為 `daily` 的伺服器，把視窗調成 390×844（iPhone 14 尺寸），開啟 `http://localhost:8080/`。

在瀏覽器主控台執行 `__addEntry()` 三次，確認：

1. 出現三張卡片，時間顯示 `--:--　–　--:--`
2. 大數字顯示「—」（灰色），滑桿把手在正中間
3. 拖動滑桿，數字即時變動；正數變綠、負數變紅
4. 點數字可輸入，清空後按 Enter 回到「—」
5. 點 `--:--` 可輸入 `0912`，離開焦點後變成 `09:12`
6. 只填開始時間時，右側顯示「進行中」且卡片有外框；補上結束時間後改顯示時長
7. 輸入 `2570` 後欄位變紅且停留在編輯狀態，不會寫入
8. 在任務欄連續打字，焦點不會被抽走
9. 重新整理頁面後，剛才輸入的內容仍在
10. 頁面沒有水平捲動

- [ ] **Step 6: 讀取主控台確認沒有錯誤**

用 `read_console_messages`，Expected: 沒有 error 層級訊息。

- [ ] **Step 7: Commit**

```bash
git add index.html css/app.css js/ui/entry-card.js js/main.js
git commit -m "feat: add app shell and entry card with slider scoring

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```

---

### Task 7: 底部主按鈕與跨日未結束處理

**Files:**
- Create: `js/ui/menu.js`
- Modify: `js/main.js`
- Modify: `css/app.css`（追加樣式）

**Interfaces:**
- Consumes: `model.findRunning`、`clock.nowHHMM`、`store.getMeta/setMeta/clearMeta`
- Produces:
  - `openMenu({ title?: string, items: MenuItem[] }) → void`
  - `MenuItem = { label: string, danger?: boolean, onSelect: () => void }`
  - `meta:running` 的形狀：`{ date: string, entryId: string }`

- [ ] **Step 1: 實作 `js/ui/menu.js`**

```js
/** 由下往上滑出的動作面板。點背景或「取消」關閉。 */
export function openMenu({ title = "", items }) {
  const back = document.createElement("div");
  back.className = "sheet-back";

  const sheet = document.createElement("div");
  sheet.className = "sheet";

  if (title) {
    const t = document.createElement("div");
    t.className = "sheet-title";
    t.textContent = title;
    sheet.append(t);
  }

  const close = () => back.remove();

  for (const item of items) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "sheet-item" + (item.danger ? " danger" : "");
    b.textContent = item.label;
    b.addEventListener("click", () => { close(); item.onSelect(); });
    sheet.append(b);
  }

  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.className = "sheet-item cancel";
  cancel.textContent = "取消";
  cancel.addEventListener("click", close);
  sheet.append(cancel);

  back.addEventListener("click", e => { if (e.target === back) close(); });
  back.append(sheet);
  document.body.append(back);
}
```

- [ ] **Step 2: 追加樣式到 `css/app.css`**

```css
/* ---- 底部主按鈕 ---- */
#mainbtn {
  position: fixed;
  left: 0; right: 0; bottom: 0;
  padding: 10px 12px calc(10px + env(safe-area-inset-bottom));
  background: linear-gradient(to top, var(--bg) 70%, rgba(242,242,245,0));
}
#mainbtn button {
  display: block;
  width: 100%;
  max-width: 616px;
  margin: 0 auto;
  min-height: 56px;
  border: 0;
  border-radius: 14px;
  background: var(--accent);
  color: #fff;
  -webkit-text-fill-color: #fff;
  font-size: 18px;
  font-weight: 700;
  cursor: pointer;
}
#mainbtn button:active { opacity: .8; }
#mainbtn button.stop { background: var(--danger); }

/* ---- 動作面板 ---- */
.sheet-back {
  position: fixed; inset: 0; z-index: 50;
  background: rgba(0,0,0,.35);
  display: flex; align-items: flex-end; justify-content: center;
}
.sheet {
  width: 100%; max-width: 640px;
  background: #fff;
  border-radius: 16px 16px 0 0;
  padding: 8px 8px calc(8px + env(safe-area-inset-bottom));
}
.sheet-title { color: var(--muted); font-size: 14px; padding: 12px 14px; line-height: 1.6; }
.sheet-item {
  display: block; width: 100%;
  border: 0; background: transparent;
  text-align: left; padding: 16px 14px; min-height: 56px;
  border-top: 1px solid var(--line);
  cursor: pointer;
}
.sheet-item.danger { color: var(--danger); }
.sheet-item.cancel { color: var(--muted); text-align: center; font-weight: 600; }
```

- [ ] **Step 3: 在 `js/main.js` 加入主按鈕邏輯**

把 Task 6 留下的除錯入口 `globalThis.__addEntry` 刪掉，並把 `js/main.js` 改成以下完整內容。

重點分工：**底部按鈕只看當天的資料**（`findRunning(day)`），不看索引；索引 `meta:running` 只服務 Task 8 的跨日提醒橫幅，且在它仍有效地指向別天未結束的段落時，當天的編輯動作不得覆蓋它。

```js
import { nowHHMM, shiftISO, todayISO } from "./clock.js";
import { blankEntry, findRunning, isDayEmpty, normalizeDay } from "./model.js";
import { createStore } from "./store.js";
import { renderEntryCard } from "./ui/entry-card.js";
import { renderBanner, renderDayHeader } from "./ui/day-header.js";
import { openMenu } from "./ui/menu.js";
import { renderPains } from "./ui/pains.js";
import { backupFilename, csvFilename, parseBackupJSON, toBackupJSON, toCSV } from "./export.js";

const store = createStore();
const listEl = document.getElementById("list");
const btnEl = document.getElementById("mainbtn");
const headerEl = document.getElementById("header");
const bannerEl = document.getElementById("banner");
const painsEl = document.getElementById("pains");

let date = todayISO();
let day = normalizeDay(null);
let saveError = null;   // 寫入失敗時常駐，成功寫入才清除

const header = renderDayHeader({
  onPrev: () => load(shiftISO(date, -1)),
  onNext: () => load(shiftISO(date, 1)),
  onToday: () => load(todayISO()),
  onPick: iso => load(iso),
  onMenu: () => openMainMenu()
});
headerEl.append(header.el);

store.on("saving", () => header.setStatus("儲存中…"));
store.on("saved", () => {
  header.setStatus("已儲存");
  // 只有在所有 key 都寫成功時才收掉紅色警示。某一天寫失敗、另一天寫成功，
  // 失敗那天的資料還是丟了，不能因為這次成功就假裝沒事。
  if (store.failures().length === 0) saveError = null;
  updateBanner();
});
store.on("error", () => {
  saveError = "儲存失敗，資料可能沒有存進去。請立刻用「⋯」→「匯出備份」保住現有紀錄。";
  header.setStatus("");
  updateBanner();
});

// updateBanner() 的重入鎖。runningRef() 可能同步呼叫 store.setMeta/clearMeta
// 去修補過期的 meta:running 索引；那些呼叫若寫入失敗，會同步 emit "error"，
// 而 "error" 監聽器會設定 saveError 並「重入」呼叫 updateBanner()。
// 見下方 updateBanner() 內的完整說明。
let updatingBanner = false;

/** 依優先級挑出唯一要顯示的橫幅。 */
function updateBanner() {
  // 這個鎖只讓最外層呼叫負責畫橫幅：runningRef() 內部觸發的 "error" 事件
  // 會重入呼叫這個函式，若沒有鎖擋住，內層呼叫會再次呼叫 runningRef()，
  // 一旦又寫入失敗就會無窮遞迴。有鎖之後，內層呼叫直接跳過、什麼都不畫，
  // 由外層呼叫在 runningRef() 執行完之後接手。
  if (updatingBanner) return;
  updatingBanner = true;
  try {
    // 一定要先呼叫 runningRef()，之後才讀 saveError：runningRef() 可能
    // 同步觸發 meta 寫入失敗，把 saveError 設成非 null。如果反過來先讀
    // saveError 再呼叫 runningRef()，讀到的會是寫入失敗「之前」的舊值——
    // 紅色警示會被內層的重入呼叫正確畫出來，但外層呼叫接著又用資訊橫幅
    // 或空白把它蓋掉。不要把這兩行的順序換回去。
    const ref = runningRef();
    if (saveError) {
      renderBanner(bannerEl, { kind: "error", text: saveError });
      return;
    }
    if (ref && ref.date !== date) {
      renderBanner(bannerEl, {
        kind: "info",
        text: `${ref.date} 有一段從 ${ref.entry.start} 開始還沒結束，點這裡去補。`,
        onClick: () => load(ref.date)
      });
      return;
    }
    renderBanner(bannerEl, null);
  } finally {
    updatingBanner = false;
  }
}

function save() { store.saveDay(date, day); }

function renderPainSection() {
  painsEl.replaceChildren(renderPains(day.pains, {
    onChange: next => { day.pains = next; save(); }
  }));
}

function renderList() {
  listEl.replaceChildren();
  if (day.entries.length === 0) {
    const hint = document.createElement("p");
    hint.className = "empty-hint";
    hint.textContent = "今天還沒有紀錄。";
    listEl.append(hint);
    return;
  }
  for (const entry of day.entries) {
    listEl.append(renderEntryCard(entry, {
      onPatch: patch => {
        Object.assign(entry, patch);
        if ("start" in patch || "end" in patch) syncRunningMeta();
        save();
        renderMainButton();
      },
      onDelete: () => {
        day.entries = day.entries.filter(e => e.id !== entry.id);
        save();
        renderList();
      }
    }));
  }
}

/**
 * 讓 meta:running 索引跟得上「今天」的實際資料，但絕不覆蓋一個仍然有效、
 * 指向別天未結束段落的索引——那是留給之後提醒用的，不能因為今天的編輯動作
 * 就被清掉或改指到今天。runningRef() 會驗證索引是否仍然成立，這裡直接借用
 * 它的結果做判斷，不再自己寫一套平行的驗證邏輯。
 */
function syncRunningMeta() {
  const running = findRunning(day);
  const ref = runningRef();
  if (running) {
    if (!ref || ref.date === date) {
      store.setMeta("running", { date, entryId: running.id });
    }
    // 否則：ref 有效地指向別天仍在跑的段落，保留它，不要動。
  } else if (ref && ref.date === date) {
    store.clearMeta("running");
  }
}

/**
 * 目前未結束的段落，可能不在當前檢視的日期。
 * 索引（meta:running）只是加速查找的捷徑；當它跟資料對不上時，
 * 以「目前畫面上這天」的實際資料為準重建索引，而不是直接當作沒有東西在跑——
 * 否則畫面上明明有一張卡片顯示「進行中」，按鈕卻會說「開始一段」。
 */
function runningRef() {
  const meta = store.getMeta("running");
  if (meta && meta.date && meta.entryId) {
    const target = meta.date === date ? day : store.loadDay(meta.date);
    const entry = target.entries.find(e => e.id === meta.entryId);
    if (entry && entry.start && !entry.end) return { ...meta, entry };
  }
  const running = findRunning(day);
  if (running) {
    store.setMeta("running", { date, entryId: running.id });
    return { date, entryId: running.id, entry: running };
  }
  if (meta) store.clearMeta("running");   // 索引過期而且這天也沒有真的在跑，才清掉
  return null;
}

function startEntry() {
  const entry = blankEntry({ start: nowHHMM() });
  day.entries.push(entry);
  // 用同一套判斷邏輯決定索引該不該動：如果索引仍有效地指向別天未結束的
  // 段落，這裡新開的今天段落不會去搶那個位置。
  syncRunningMeta();
  save();
  renderList();
  renderMainButton();
  const card = listEl.querySelector(`[data-id="${entry.id}"] .task-input`);
  if (card) card.focus();
}

/** 按鈕只處理「目前畫面上這天」的段落，entry 必為 findRunning(day) 的結果。 */
function stopEntry(entry) {
  entry.end = nowHHMM();
  save();
  // 索引若指向的正是這筆剛結束的段落就一併清掉；若指向別天仍有效的段落則保留。
  syncRunningMeta();
  renderList();
  renderMainButton();
}

function renderMainButton() {
  const running = findRunning(day);
  const b = document.createElement("button");
  b.type = "button";

  if (running) {
    b.className = "stop";
    b.textContent = "結束這段";
    b.addEventListener("click", () => stopEntry(running));
  } else {
    b.textContent = "開始一段";
    b.addEventListener("click", () => {
      const ref = runningRef();
      if (ref && ref.date !== date) {
        openMenu({
          title: `${ref.date} 的「${ref.entry.task || "未命名"}」從 ${ref.entry.start} 開始，還沒有結束時間。`,
          items: [
            { label: `跳到 ${ref.date} 去補結束時間`, onSelect: () => load(ref.date) },
            { label: "先不管它，直接開始新的一段", onSelect: startEntry }
          ]
        });
      } else {
        startEntry();
      }
    });
  }

  btnEl.replaceChildren(b);
}

function load(nextDate) {
  store.flush();
  date = nextDate;
  day = store.loadDay(date);
  header.setDate(date);
  renderList();
  renderPainSection();
  renderMainButton();
  updateBanner();
}

function openMainMenu() {
  openMenu({
    items: [
      { label: "沿用上一天的任務", onSelect: copyPrevDay },
      { label: "匯出備份（JSON）", onSelect: exportBackup },
      { label: "匯出表格（CSV）", onSelect: exportCsv },
      { label: "從備份還原", onSelect: importBackup },
      { label: "刪除這天", danger: true, onSelect: deleteToday }
    ]
  });
}

/** 往前找 14 天內最近一筆有紀錄的日期，只複製任務名稱。 */
function copyPrevDay() {
  const apply = () => {
    let cursor = date;
    for (let i = 0; i < 14; i++) {
      cursor = shiftISO(cursor, -1);
      const src = store.loadDay(cursor);
      const tasks = src.entries.map(e => e.task).filter(t => t.trim());
      if (tasks.length) {
        day.entries = tasks.map(task => blankEntry({ task }));
        // 新的 entries 都是全新的 id：如果今天原本有一段在跑，meta:running
        // 指的 id 現在已經不存在於 day.entries 裡了。晚一點會自我修復
        // （runningRef() 找不到就清掉），但其他每個會改動 entries 的地方
        // 都是當下就重建索引，這裡沒理由不一樣。
        syncRunningMeta();
        save();
        renderList();
        renderMainButton();
        header.setStatus(`已沿用 ${cursor}`);
        return;
      }
    }
    header.setStatus("前 14 天沒有可沿用的紀錄");
  };

  if (isDayEmpty(day)) { apply(); return; }
  openMenu({
    title: "這一天已經有內容，沿用上一天會覆蓋掉現在的任務清單。",
    items: [{ label: "確定覆蓋", danger: true, onSelect: apply }]
  });
}

/**
 * 交出檔案。優先用 iOS 的分享面板（可存進「檔案」App 或 iCloud 雲碟），
 * 不支援或分享失敗時退回一般下載。
 *
 * 回傳值刻意區分「怎麼交出去的」而不是單純的成功/失敗布林值：呼叫端
 * （exportBackup）需要知道究竟是透過分享面板送出、還是退回瀏覽器下載，
 * 才能決定該講哪一句話——分享成功才能講「已匯出」；退回下載時，blob URL
 * 的錨點下載在 iOS 上不保證真的被使用者接住，講同一句話等於謊報備份成功。
 *
 *   { outcome: "shared" }     使用者透過分享面板送出，可信度最高
 *   { outcome: "downloaded", shareFailed } 退回瀏覽器下載；shareFailed 為 true
 *                             代表分享面板「嘗試過但失敗」（非使用者取消），
 *                             呼叫端可藉此告知使用者分享沒有成功、只能用下載。
 *   { outcome: "cancelled" }  使用者在分享面板自己按取消，什麼都沒發生
 */
async function deliverFile(filename, text, mime) {
  const file = new File([text], filename, { type: mime });
  let shareFailed = false;
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename });
      return { outcome: "shared" };
    } catch (err) {
      if (err && err.name === "AbortError") return { outcome: "cancelled" };   // 使用者自己取消
      shareFailed = true;   // 分享面板本身出錯（非取消），退回下載但要如實告知
    }
  }
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { outcome: "downloaded", shareFailed };
}

function pickTextFile() {
  return new Promise(resolve => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "application/json,.json";
    input.addEventListener("change", async () => {
      const f = input.files && input.files[0];
      resolve(f ? await f.text() : null);
    });
    input.click();
  });
}

async function exportBackup() {
  store.flush();
  const text = toBackupJSON(store.loadAllDays());
  const result = await deliverFile(backupFilename(todayISO()), text, "application/json");
  if (result.outcome === "cancelled") return;   // 使用者自己取消，不能宣稱已備份

  // 不論是分享成功還是退回下載，檔案至少已經交出去過一次，
  // 「距離上次匯出多久」這個提醒指標就該更新——否則桌面版（下載是
  // 常態路徑）的使用者會被反覆催促匯出，儘管他其實一直都有在做。
  store.setMeta("lastExport", Date.now());
  if (result.outcome === "shared") {
    header.setStatus("已匯出，建議存到 iCloud 雲碟");
  } else if (result.shareFailed) {
    // 分享面板「嘗試過但失敗」，不是使用者取消：如實告知分享沒有成功，
    // 只退回了下載，而下載在 iOS 上不保證真的被存下來。
    header.setStatus("分享失敗，已改用下載，請確認它真的存好了");
  } else {
    header.setStatus("已下載備份檔，請確認它真的存好了");
  }
  updateBanner();
}

async function exportCsv() {
  store.flush();
  const text = toCSV(store.loadAllDays());
  await deliverFile(csvFilename(todayISO()), text, "text/csv");
}

/**
 * 把還原結果（總天數、失敗的日期清單）轉成誠實的狀態文字：
 * 全部成功、部分失敗（列出哪幾天）、全部失敗（絕不能說「還原完成」）。
 * 失敗清單超過 5 天就只列前 5 天，後面用「等 N 天」收尾，避免狀態列被撐爆。
 */
function describeRestoreResult(count, failedDates) {
  if (failedDates.length === 0) return `已還原 ${count} 天`;
  if (failedDates.length === count) return "還原失敗，一天都沒寫進去";

  const ok = count - failedDates.length;
  const shown = failedDates.slice(0, 5);
  const rest = failedDates.length - shown.length;
  const list = rest > 0 ? `${shown.join("、")} 等 ${rest} 天` : shown.join("、");
  return `已還原 ${ok} 天，但這幾天寫入失敗：${list}`;
}

async function importBackup() {
  const text = await pickTextFile();
  if (text === null) return;

  const parsed = parseBackupJSON(text);
  if (!parsed.ok) {
    openMenu({ title: `匯入失敗：${parsed.error}`, items: [] });
    return;
  }

  const count = Object.keys(parsed.days).length;
  openMenu({
    title: `這份備份有 ${count} 天的紀錄。還原會覆蓋掉現在裝置上同一天的資料，無法復原。`,
    items: [{
      label: "確定還原",
      danger: true,
      onSelect: () => {
        // 逐天寫入、逐天 flush：任一天寫入失敗（例如儲存空間爆掉）不會中止
        // 迴圈——後面幾天照樣嘗試——但也不能因此謊報「全部還原成功」，
        // 所以記下哪些日期失敗，在最終狀態文字裡誠實反映結果、並讓使用者
        // 知道具體是哪幾天沒救回來。真正的錯誤細節則交給既有的
        // store "error" → saveError → 紅色橫幅那條路徑。
        const failedDates = [];
        for (const [d, dayData] of Object.entries(parsed.days)) {
          store.saveDay(d, dayData);
          const result = store.flush();
          if (!result.ok) failedDates.push(d);
        }
        store.clearMeta("running");
        load(date);
        header.setStatus(describeRestoreResult(count, failedDates));
      }
    }]
  });
}

function deleteToday() {
  openMenu({
    title: `刪除 ${date} 的全部紀錄，無法復原。`,
    items: [{
      label: "確定刪除",
      danger: true,
      onSelect: () => {
        store.deleteDay(date);
        const meta = store.getMeta("running");
        if (meta && meta.date === date) store.clearMeta("running");
        load(date);
        header.setStatus("已刪除");
      }
    }]
  });
}

// 離開頁面前把待寫入的資料落地，避免防抖期間關掉 App 就掉最後一筆。
addEventListener("pagehide", () => store.flush());
addEventListener("visibilitychange", () => { if (document.hidden) store.flush(); });

load(date);
```

- [ ] **Step 4: 在瀏覽器驗證主按鈕**

視窗 390×844，開 `http://localhost:8080/`：

1. 初始顯示「開始一段」（深色）
2. 點下去 → 新卡片出現，開始時間是當下時刻，任務欄自動取得焦點，按鈕變成紅色的「結束這段」
3. 點「結束這段」→ 結束時間抵上，顯示時長，按鈕變回「開始一段」
4. 手動把某張卡片的結束時間清空 → 按鈕變成「結束這段」
5. 主控台執行 `localStorage.getItem("meta:running")` 確認索引正確
6. 切到主控台把日期改成昨天測跨日：
   - 執行 `localStorage.setItem("meta:running", JSON.stringify({date:"2026-08-02", entryId:"x"}))` 且該 entry 不存在
   - 重新整理，按鈕應為「開始一段」，且 `meta:running` 已被自動清除
7. 底部按鈕固定在畫面下方，捲動時不移動，也沒有蓋住最後一張卡片

- [ ] **Step 5: 讀取主控台確認沒有錯誤**

Expected: 沒有 error 層級訊息。

- [ ] **Step 6: Commit**

```bash
git add js/ui/menu.js js/main.js css/app.css
git commit -m "feat: add start/stop button with cross-day running entry handling

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```

---

### Task 8: 日期列、儲存狀態與橫幅

**Files:**
- Create: `js/ui/day-header.js`
- Modify: `js/main.js`
- Modify: `css/app.css`（追加樣式）

**Interfaces:**
- Consumes: `clock.shiftISO`、`clock.todayISO`
- Produces:
  - `renderDayHeader({ onPrev, onNext, onToday, onPick, onMenu }) → { el, setDate, setStatus }`
  - `renderBanner(container, banner | null) → void`
    - `banner = { kind: "error"|"info"|"nudge", text: string, onClick?: () => void, dismissible?: boolean }`
  - 橫幅優先級：`error` > `info` > `nudge`，同時只顯示最高的一條

- [ ] **Step 1: 實作 `js/ui/day-header.js`**

```js
/** 日期列：前後切換、原生日期選擇器、今天、選單入口、儲存狀態。 */
export function renderDayHeader({ onPrev, onNext, onToday, onPick, onMenu }) {
  const el = document.createElement("div");
  el.className = "dayhead";

  const prev = iconButton("‹", "前一天", onPrev);
  const next = iconButton("›", "後一天", onNext);

  const dateBtn = document.createElement("button");
  dateBtn.type = "button";
  dateBtn.className = "date-btn";

  // 疊一個透明的原生 date input，點日期文字就叫出 iOS 的日期選擇器。
  const picker = document.createElement("input");
  picker.type = "date";
  picker.className = "date-picker";
  picker.addEventListener("change", () => { if (picker.value) onPick(picker.value); });
  dateBtn.addEventListener("click", () => {
    if (typeof picker.showPicker === "function") picker.showPicker();
    else picker.click();
  });

  const dateWrap = document.createElement("span");
  dateWrap.className = "date-wrap";
  dateWrap.append(dateBtn, picker);

  const today = document.createElement("button");
  today.type = "button";
  today.className = "text-btn";
  today.textContent = "今天";
  today.addEventListener("click", onToday);

  const status = document.createElement("span");
  status.className = "save-status";

  const menu = iconButton("⋯", "更多", onMenu);
  menu.classList.add("menu-btn");

  el.append(prev, dateWrap, next, today, status, menu);

  let hideTimer = null;

  return {
    el,
    setDate(iso) {
      dateBtn.textContent = iso;
      picker.value = iso;
    },
    setStatus(text) {
      status.textContent = text;
      clearTimeout(hideTimer);
      if (text === "已儲存") {
        hideTimer = setTimeout(() => {
          if (status.textContent === "已儲存") status.textContent = "";
        }, 1500);
      }
    }
  };

  function iconButton(label, aria, handler) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "icon-btn";
    b.textContent = label;
    b.setAttribute("aria-label", aria);
    b.addEventListener("click", handler);
    return b;
  }
}

const PRIORITY = { error: 3, info: 2, nudge: 1 };

/** 只顯示優先級最高的一條橫幅。傳 null 清空。 */
export function renderBanner(container, banner) {
  container.replaceChildren();
  if (!banner) return;

  const el = document.createElement("div");
  el.className = `banner banner-${banner.kind}`;
  el.dataset.priority = String(PRIORITY[banner.kind]);

  const text = document.createElement("span");
  text.className = "banner-text";
  text.textContent = banner.text;
  el.append(text);

  if (banner.onClick) {
    el.classList.add("clickable");
    el.addEventListener("click", banner.onClick);
  }

  if (banner.dismissible) {
    const x = document.createElement("button");
    x.type = "button";
    x.className = "banner-close";
    x.textContent = "×";
    x.setAttribute("aria-label", "關閉");
    x.addEventListener("click", e => { e.stopPropagation(); container.replaceChildren(); });
    el.append(x);
  }

  container.append(el);
}
```

- [ ] **Step 2: 追加樣式到 `css/app.css`**

```css
/* ---- 日期列 ---- */
.dayhead {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: calc(8px + env(safe-area-inset-top)) 0 8px;
}
.icon-btn {
  border: 0; background: transparent; color: var(--ink);
  font-size: 24px; line-height: 1;
  width: 44px; min-height: 44px; cursor: pointer;
}
.menu-btn { margin-left: 0; }
.text-btn {
  border: 1px solid var(--line); background: #fff;
  border-radius: 999px; padding: 0 12px; min-height: 36px; cursor: pointer;
}
.date-wrap { position: relative; }
.date-btn {
  border: 0; background: transparent; color: var(--ink);
  font-size: 20px; font-weight: 700; padding: 6px 4px; min-height: 44px; cursor: pointer;
}
.date-picker {
  position: absolute; left: 0; bottom: 0;
  width: 1px; height: 1px; opacity: 0; pointer-events: none;
}
.save-status { margin-left: auto; font-size: 13px; color: var(--muted); }

/* ---- 橫幅 ---- */
.banner {
  display: flex; align-items: center; gap: 8px;
  border-radius: 10px; padding: 10px 12px; margin-bottom: 10px;
  font-size: 14px; line-height: 1.5;
}
.banner.clickable { cursor: pointer; }
.banner-text { flex: 1; }
.banner-error { background: #fdecea; color: var(--danger); font-weight: 600; }
.banner-info  { background: #e8f0fe; color: #14417d; }
.banner-nudge { background: #fff4e0; color: #7a4b00; }
.banner-close {
  border: 0; background: transparent; color: inherit;
  font-size: 18px; line-height: 1; padding: 4px 6px; min-height: 44px; cursor: pointer;
}
```

- [ ] **Step 3: 在 `js/main.js` 接上日期列與橫幅**

把 `js/main.js` 改成以下完整內容。

`updateBanner()` 的兩個細節不能簡化掉，否則會退回成真實存在過的缺陷：
1. **先呼叫 `runningRef()`、後讀 `saveError`。** `runningRef()` 會同步寫 localStorage 修復索引，那次寫入若失敗會巢狀觸發錯誤處理器並設定 `saveError`。先讀就會拿到過期的值。
2. **重入旗標。** 有了第 1 點，巢狀呼叫會再次進入 `runningRef()`，可能無限遞迴。旗標讓巢狀那次直接返回，由最外層負責繪製。

```js
import { nowHHMM, shiftISO, todayISO } from "./clock.js";
import { blankEntry, findRunning, normalizeDay } from "./model.js";
import { createStore } from "./store.js";
import { renderEntryCard } from "./ui/entry-card.js";
import { renderBanner, renderDayHeader } from "./ui/day-header.js";
import { openMenu } from "./ui/menu.js";

const store = createStore();
const listEl = document.getElementById("list");
const btnEl = document.getElementById("mainbtn");
const headerEl = document.getElementById("header");
const bannerEl = document.getElementById("banner");

let date = todayISO();
let day = normalizeDay(null);
let saveError = null;   // 寫入失敗時常駐，成功寫入才清除

const header = renderDayHeader({
  onPrev: () => load(shiftISO(date, -1)),
  onNext: () => load(shiftISO(date, 1)),
  onToday: () => load(todayISO()),
  onPick: iso => load(iso),
  onMenu: () => openMainMenu()      // Task 9 實作，此時先留空函式
});
headerEl.append(header.el);

store.on("saving", () => header.setStatus("儲存中…"));
store.on("saved", () => {
  header.setStatus("已儲存");
  // 只有在所有 key 都寫成功時才收掉紅色警示。某一天寫失敗、另一天寫成功，
  // 失敗那天的資料還是丟了，不能因為這次成功就假裝沒事。
  if (store.failures().length === 0) saveError = null;
  updateBanner();
});
store.on("error", () => {
  saveError = "儲存失敗，資料可能沒有存進去。請立刻用「⋯」→「匯出備份」保住現有紀錄。";
  header.setStatus("");
  updateBanner();
});

// updateBanner() 的重入鎖。runningRef() 可能同步呼叫 store.setMeta/clearMeta
// 去修補過期的 meta:running 索引；那些呼叫若寫入失敗，會同步 emit "error"，
// 而 "error" 監聽器會設定 saveError 並「重入」呼叫 updateBanner()。
// 見下方 updateBanner() 內的完整說明。
let updatingBanner = false;

/** 依優先級挑出唯一要顯示的橫幅。 */
function updateBanner() {
  // 這個鎖只讓最外層呼叫負責畫橫幅：runningRef() 內部觸發的 "error" 事件
  // 會重入呼叫這個函式，若沒有鎖擋住，內層呼叫會再次呼叫 runningRef()，
  // 一旦又寫入失敗就會無窮遞迴。有鎖之後，內層呼叫直接跳過、什麼都不畫，
  // 由外層呼叫在 runningRef() 執行完之後接手。
  if (updatingBanner) return;
  updatingBanner = true;
  try {
    // 一定要先呼叫 runningRef()，之後才讀 saveError：runningRef() 可能
    // 同步觸發 meta 寫入失敗，把 saveError 設成非 null。如果反過來先讀
    // saveError 再呼叫 runningRef()，讀到的會是寫入失敗「之前」的舊值——
    // 紅色警示會被內層的重入呼叫正確畫出來，但外層呼叫接著又用資訊橫幅
    // 或空白把它蓋掉。不要把這兩行的順序換回去。
    const ref = runningRef();
    if (saveError) {
      renderBanner(bannerEl, { kind: "error", text: saveError });
      return;
    }
    if (ref && ref.date !== date) {
      renderBanner(bannerEl, {
        kind: "info",
        text: `${ref.date} 有一段從 ${ref.entry.start} 開始還沒結束，點這裡去補。`,
        onClick: () => load(ref.date)
      });
      return;
    }
    renderBanner(bannerEl, null);
  } finally {
    updatingBanner = false;
  }
}

function openMainMenu() { openMenu({ items: [] }); }

function save() { store.saveDay(date, day); }

function renderList() {
  listEl.replaceChildren();
  if (day.entries.length === 0) {
    const hint = document.createElement("p");
    hint.className = "empty-hint";
    hint.textContent = "今天還沒有紀錄。";
    listEl.append(hint);
    return;
  }
  for (const entry of day.entries) {
    listEl.append(renderEntryCard(entry, {
      onPatch: patch => {
        Object.assign(entry, patch);
        if ("start" in patch || "end" in patch) syncRunningMeta();
        save();
        renderMainButton();
      },
      onDelete: () => {
        day.entries = day.entries.filter(e => e.id !== entry.id);
        save();
        renderList();
      }
    }));
  }
}

/**
 * 讓 meta:running 索引跟得上「今天」的實際資料，但絕不覆蓋一個仍然有效、
 * 指向別天未結束段落的索引——那是留給之後提醒用的，不能因為今天的編輯動作
 * 就被清掉或改指到今天。runningRef() 會驗證索引是否仍然成立，這裡直接借用
 * 它的結果做判斷，不再自己寫一套平行的驗證邏輯。
 */
function syncRunningMeta() {
  const running = findRunning(day);
  const ref = runningRef();
  if (running) {
    if (!ref || ref.date === date) {
      store.setMeta("running", { date, entryId: running.id });
    }
    // 否則：ref 有效地指向別天仍在跑的段落，保留它，不要動。
  } else if (ref && ref.date === date) {
    store.clearMeta("running");
  }
}

/**
 * 目前未結束的段落，可能不在當前檢視的日期。
 * 索引（meta:running）只是加速查找的捷徑；當它跟資料對不上時，
 * 以「目前畫面上這天」的實際資料為準重建索引，而不是直接當作沒有東西在跑——
 * 否則畫面上明明有一張卡片顯示「進行中」，按鈕卻會說「開始一段」。
 */
function runningRef() {
  const meta = store.getMeta("running");
  if (meta && meta.date && meta.entryId) {
    const target = meta.date === date ? day : store.loadDay(meta.date);
    const entry = target.entries.find(e => e.id === meta.entryId);
    if (entry && entry.start && !entry.end) return { ...meta, entry };
  }
  const running = findRunning(day);
  if (running) {
    store.setMeta("running", { date, entryId: running.id });
    return { date, entryId: running.id, entry: running };
  }
  if (meta) store.clearMeta("running");   // 索引過期而且這天也沒有真的在跑，才清掉
  return null;
}

function startEntry() {
  const entry = blankEntry({ start: nowHHMM() });
  day.entries.push(entry);
  // 用同一套判斷邏輯決定索引該不該動：如果索引仍有效地指向別天未結束的
  // 段落，這裡新開的今天段落不會去搶那個位置。
  syncRunningMeta();
  save();
  renderList();
  renderMainButton();
  const card = listEl.querySelector(`[data-id="${entry.id}"] .task-input`);
  if (card) card.focus();
}

/** 按鈕只處理「目前畫面上這天」的段落，entry 必為 findRunning(day) 的結果。 */
function stopEntry(entry) {
  entry.end = nowHHMM();
  save();
  // 索引若指向的正是這筆剛結束的段落就一併清掉；若指向別天仍有效的段落則保留。
  syncRunningMeta();
  renderList();
  renderMainButton();
}

function renderMainButton() {
  const running = findRunning(day);
  const b = document.createElement("button");
  b.type = "button";

  if (running) {
    b.className = "stop";
    b.textContent = "結束這段";
    b.addEventListener("click", () => stopEntry(running));
  } else {
    b.textContent = "開始一段";
    b.addEventListener("click", () => {
      const ref = runningRef();
      if (ref && ref.date !== date) {
        openMenu({
          title: `${ref.date} 的「${ref.entry.task || "未命名"}」從 ${ref.entry.start} 開始，還沒有結束時間。`,
          items: [
            { label: `跳到 ${ref.date} 去補結束時間`, onSelect: () => load(ref.date) },
            { label: "先不管它，直接開始新的一段", onSelect: startEntry }
          ]
        });
      } else {
        startEntry();
      }
    });
  }

  btnEl.replaceChildren(b);
}

function load(nextDate) {
  store.flush();
  date = nextDate;
  day = store.loadDay(date);
  header.setDate(date);
  renderList();
  renderMainButton();
  updateBanner();
}

// 離開頁面前把待寫入的資料落地，避免防抖期間關掉 App 就掉最後一筆。
addEventListener("pagehide", () => store.flush());
addEventListener("visibilitychange", () => { if (document.hidden) store.flush(); });

load(date);
```

- [ ] **Step 4: 在瀏覽器驗證日期列**

視窗 390×844：

1. 標題顯示今天日期
2. `‹` `›` 可前後換日，資料跟著換
3. 「今天」可跳回今天
4. 點日期文字叫出日期選擇器，選了會跳過去
5. 打字時右上出現「儲存中…」，接著「已儲存」，一秒半後消失
6. 主控台執行以下程式碼模擬寫入失敗，確認紅色橫幅出現且不會自動消失：

```js
const orig = Storage.prototype.setItem;
Storage.prototype.setItem = function () { const e = new Error("quota"); e.name = "QuotaExceededError"; throw e; };
```

7. 還原 `Storage.prototype.setItem = orig;` 後再改一次資料，紅色橫幅消失
8. 製造跨日未結束（在昨天建一段只有開始時間的紀錄，切回今天），確認藍色提示橫幅出現且可點擊跳轉

- [ ] **Step 5: Commit**

```bash
git add js/ui/day-header.js js/main.js css/app.css
git commit -m "feat: add date navigation, save status and banner system

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```

---

### Task 9: 痛點區與「⋯」選單

> **實作後註記：** 本 Task 的 `js/main.js` 片段已被 Task 8 步驟 3 的完整檔案列表取代——那份列表是實際出貨的版本，包含本 Task 的選單、匯出匯入與刪除邏輯，以及審查後的修正（刪除當天時丟棄同日待寫入資料、匯出狀態不誇大、還原逐日回報）。以下片段保留作為設計意圖的說明。

**Files:**
- Create: `js/ui/pains.js`
- Modify: `js/main.js`
- Modify: `css/app.css`（追加樣式）

**Interfaces:**
- Consumes: `export.*`、`store.*`、`model.blankEntry`、`model.isDayEmpty`
- Produces:
  - `renderPains(pains: string[], { onChange: (pains: string[]) => void }) → HTMLElement`
  - `openMainMenu()`：沿用上一天 / 匯出 JSON / 匯出 CSV / 匯入 JSON / 刪除這天

- [ ] **Step 1: 實作 `js/ui/pains.js`**

```js
/** 一天一份的痛點與需求，預設收合。 */
export function renderPains(pains, { onChange }) {
  const details = document.createElement("details");
  details.className = "pains";

  const summary = document.createElement("summary");
  const filled = pains.filter(p => p.trim()).length;
  summary.textContent = filled ? `痛點與需求（${filled}）` : "痛點與需求";
  details.append(summary);

  const box = document.createElement("div");
  box.className = "pain-box";
  details.append(box);

  const list = [...pains];

  function drawRows() {
    box.replaceChildren();
    list.forEach((value, i) => {
      const row = document.createElement("div");
      row.className = "pain-row";

      const num = document.createElement("span");
      num.textContent = `${i + 1}.`;

      const input = document.createElement("input");
      input.type = "text";
      input.value = value;
      input.addEventListener("input", () => {
        list[i] = input.value;
        summary.textContent = list.filter(p => p.trim()).length
          ? `痛點與需求（${list.filter(p => p.trim()).length}）`
          : "痛點與需求";
        onChange([...list]);
      });

      row.append(num, input);
      box.append(row);
    });

    const add = document.createElement("button");
    add.type = "button";
    add.className = "pain-add";
    add.textContent = "＋ 再加一條";
    add.addEventListener("click", () => {
      list.push("");
      onChange([...list]);
      drawRows();
    });
    box.append(add);
  }

  drawRows();
  return details;
}
```

- [ ] **Step 2: 追加樣式到 `css/app.css`**

```css
/* ---- 痛點與需求 ---- */
.pains {
  background: var(--card);
  border-radius: 14px;
  padding: 4px 14px;
  margin-bottom: 12px;
  box-shadow: 0 1px 2px rgba(0,0,0,.06);
}
.pains summary {
  cursor: pointer; padding: 14px 0; font-weight: 600; min-height: 44px;
}
.pain-box { padding-bottom: 8px; }
.pain-row { display: flex; align-items: center; gap: 8px; }
.pain-row span { color: var(--muted); width: 20px; }
.pain-row input {
  flex: 1; min-width: 0;
  border: 0; border-bottom: 1px dotted var(--line);
  background: transparent; padding: 10px 2px; min-height: 44px;
}
.pain-add {
  border: 0; background: transparent; color: var(--muted);
  padding: 12px 0; min-height: 44px; cursor: pointer;
}
```

- [ ] **Step 3: 在 `js/main.js` 接上痛點區**

```js
import { renderPains } from "./ui/pains.js";

const painsEl = document.getElementById("pains");

function renderPainSection() {
  painsEl.replaceChildren(renderPains(day.pains, {
    onChange: next => { day.pains = next; save(); }
  }));
}
```

在 `load()` 的 `renderList()` 之後呼叫 `renderPainSection()`。

- [ ] **Step 4: 實作檔案下載與讀取的輔助函式（加在 `js/main.js`）**

```js
import { backupFilename, csvFilename, parseBackupJSON, toBackupJSON, toCSV } from "./export.js";

/**
 * 交出檔案。優先用 iOS 的分享面板（可存進「檔案」App 或 iCloud 雲碟），
 * 不支援時退回一般下載。
 */
async function deliverFile(filename, text, mime) {
  const file = new File([text], filename, { type: mime });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename });
      return true;
    } catch (err) {
      if (err && err.name === "AbortError") return false;   // 使用者自己取消
    }
  }
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

function pickTextFile() {
  return new Promise(resolve => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "application/json,.json";
    input.addEventListener("change", async () => {
      const f = input.files && input.files[0];
      resolve(f ? await f.text() : null);
    });
    input.click();
  });
}
```

- [ ] **Step 5: 用真正的內容取代 `openMainMenu`**

```js
function openMainMenu() {
  openMenu({
    items: [
      { label: "沿用上一天的任務", onSelect: copyPrevDay },
      { label: "匯出備份（JSON）", onSelect: exportBackup },
      { label: "匯出表格（CSV）", onSelect: exportCsv },
      { label: "從備份還原", onSelect: importBackup },
      { label: "刪除這天", danger: true, onSelect: deleteToday }
    ]
  });
}

/** 往前找 14 天內最近一筆有紀錄的日期，只複製任務名稱。 */
function copyPrevDay() {
  const apply = () => {
    let cursor = date;
    for (let i = 0; i < 14; i++) {
      cursor = shiftISO(cursor, -1);
      const src = store.loadDay(cursor);
      const tasks = src.entries.map(e => e.task).filter(t => t.trim());
      if (tasks.length) {
        day.entries = tasks.map(task => blankEntry({ task }));
        save();
        renderList();
        renderMainButton();
        header.setStatus(`已沿用 ${cursor}`);
        return;
      }
    }
    header.setStatus("前 14 天沒有可沿用的紀錄");
  };

  if (isDayEmpty(day)) { apply(); return; }
  openMenu({
    title: "這一天已經有內容，沿用上一天會覆蓋掉現在的任務清單。",
    items: [{ label: "確定覆蓋", danger: true, onSelect: apply }]
  });
}

async function exportBackup() {
  store.flush();
  const text = toBackupJSON(store.loadAllDays());
  const ok = await deliverFile(backupFilename(todayISO()), text, "application/json");
  if (ok) {
    store.setMeta("lastExport", Date.now());
    header.setStatus("已匯出，建議存到 iCloud 雲碟");
    updateBanner();
  }
}

async function exportCsv() {
  store.flush();
  const text = toCSV(store.loadAllDays());
  await deliverFile(csvFilename(todayISO()), text, "text/csv");
}

async function importBackup() {
  const text = await pickTextFile();
  if (text === null) return;

  const parsed = parseBackupJSON(text);
  if (!parsed.ok) {
    openMenu({ title: `匯入失敗：${parsed.error}`, items: [] });
    return;
  }

  const count = Object.keys(parsed.days).length;
  openMenu({
    title: `這份備份有 ${count} 天的紀錄。還原會覆蓋掉現在裝置上同一天的資料，無法復原。`,
    items: [{
      label: "確定還原",
      danger: true,
      onSelect: () => {
        for (const [d, dayData] of Object.entries(parsed.days)) {
          store.saveDay(d, dayData);
          store.flush();
        }
        store.clearMeta("running");
        load(date);
        header.setStatus(`已還原 ${count} 天`);
      }
    }]
  });
}

function deleteToday() {
  openMenu({
    title: `刪除 ${date} 的全部紀錄，無法復原。`,
    items: [{
      label: "確定刪除",
      danger: true,
      onSelect: () => {
        store.deleteDay(date);
        const meta = store.getMeta("running");
        if (meta && meta.date === date) store.clearMeta("running");
        load(date);
        header.setStatus("已刪除");
      }
    }]
  });
}
```

- [ ] **Step 6: 在瀏覽器驗證選單**

視窗 390×844：

1. 點「⋯」動作面板由下方滑出，點背景可關閉
2. 建立幾筆資料後「匯出備份」，下載的 JSON 打開看得到 `"app": "daily-record"`
3. 「匯出表格」下載的 CSV 用文字編輯器打開，欄位與內容正確
4. 全部刪光後「從備份還原」選剛才的 JSON，二次確認後資料回來
5. 匯入一個隨便的文字檔，出現「這不是「每日紀錄」的備份檔」且資料沒有被動到
6. 在昨天建幾筆有任務名稱的紀錄，今天「沿用上一天」→ 任務名稱複製過來，時間與評分是空的
7. 當天已有內容時「沿用上一天」會先要求確認
8. 「刪除這天」二次確認後資料消失
9. 痛點區預設收合，展開可輸入，填了之後標題顯示數量，「＋ 再加一條」可增加行數
10. 重新整理後痛點內容還在

- [ ] **Step 7: 執行全部測試確認純函式層沒被改壞**

```bash
node --test "test/**/*.test.js"
```

Expected: `# fail 0`

- [ ] **Step 8: Commit**

```bash
git add js/ui/pains.js js/main.js css/app.css
git commit -m "feat: add pain points section and main menu with backup/restore

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```

---

### Task 10: 備份提醒

**Files:**
- Modify: `js/main.js`

**Interfaces:**
- Consumes: `store.getMeta("lastExport")`
- Produces: `shouldNudgeBackup(lastExport, now, hasData) → boolean`（匯出到 `js/main.js` 之外不需要，但需獨立成純函式以便測試）
- Test: `test/nudge.test.js`

實際上把判斷邏輯放進 `js/model.js` 才能測試。

- [ ] **Step 1: 寫失敗的測試**

建立 `test/nudge.test.js`：

```js
import { test } from "node:test";
import assert from "node:assert/strict";
import { NUDGE_AFTER_MS, shouldNudgeBackup } from "../js/model.js";

const DAY = 24 * 60 * 60 * 1000;
const NOW = 1754203920000;

test("提醒週期是 14 天", () => {
  assert.equal(NUDGE_AFTER_MS, 14 * DAY);
});

test("沒有任何資料時不提醒", () => {
  assert.equal(shouldNudgeBackup(null, NOW, false), false);
});

test("有資料但從沒匯出過就提醒", () => {
  assert.equal(shouldNudgeBackup(null, NOW, true), true);
});

test("14 天內匯出過就不提醒", () => {
  assert.equal(shouldNudgeBackup(NOW - 13 * DAY, NOW, true), false);
  assert.equal(shouldNudgeBackup(NOW, NOW, true), false);
});

test("超過 14 天沒匯出就提醒", () => {
  assert.equal(shouldNudgeBackup(NOW - 15 * DAY, NOW, true), true);
});

test("壞掉的 lastExport 當作沒匯出過", () => {
  assert.equal(shouldNudgeBackup("昨天", NOW, true), true);
  assert.equal(shouldNudgeBackup(NaN, NOW, true), true);
});
```

- [ ] **Step 2: 執行測試確認失敗**

```bash
node --test test/nudge.test.js
```

Expected: FAIL，`shouldNudgeBackup is not a function`

- [ ] **Step 3: 在 `js/model.js` 末端加入實作**

```js
export const NUDGE_AFTER_MS = 14 * 24 * 60 * 60 * 1000;

/**
 * 是否該提醒使用者備份。
 * 沒有任何資料就不吵；從沒匯出過、或距上次匯出超過 14 天才提醒。
 */
export function shouldNudgeBackup(lastExport, now, hasData) {
  if (!hasData) return false;
  if (!Number.isFinite(lastExport)) return true;
  return now - lastExport > NUDGE_AFTER_MS;
}
```

- [ ] **Step 4: 執行測試確認通過**

```bash
node --test test/nudge.test.js
```

Expected: `# pass 6`、`# fail 0`

- [ ] **Step 5: 在 `js/main.js` 的 `updateBanner()` 末端接上提醒**

把 `updateBanner()` 最後的 `renderBanner(bannerEl, null);` 換成：

```js
  if (!nudgeDismissed && shouldNudgeBackup(store.getMeta("lastExport"), Date.now(), store.listDays().length > 0)) {
    renderBanner(bannerEl, {
      kind: "nudge",
      text: "超過 14 天沒有匯出備份了。資料只存在這支手機上，點這裡匯出一份。",
      onClick: exportBackup,
      dismissible: true
    });
    return;
  }
  renderBanner(bannerEl, null);
```

並在 `js/main.js` 上方加入 import 與狀態：

```js
import { shouldNudgeBackup } from "./model.js";

// 這次開啟期間是否已被關掉。刻意不寫進 localStorage：
// 關掉只代表「現在不想理」，下次開啟仍應提醒。
let nudgeDismissed = false;
```

- [ ] **Step 6: 讓 `renderBanner` 的關閉鈕能回報**

`renderBanner` 的關閉鈕目前只清 DOM，`main.js` 無從得知。在 `js/ui/day-header.js` 中把關閉鈕的事件改成：

```js
    x.addEventListener("click", e => {
      e.stopPropagation();
      container.replaceChildren();
      if (banner.onDismiss) banner.onDismiss();
    });
```

`banner` 物件因此多一個可選欄位 `onDismiss?: () => void`。

Step 5 中傳給 `renderBanner` 的提醒橫幅補上這個欄位，完整寫法為：

```js
    renderBanner(bannerEl, {
      kind: "nudge",
      text: "超過 14 天沒有匯出備份了。資料只存在這支手機上，點這裡匯出一份。",
      onClick: exportBackup,
      onDismiss: () => { nudgeDismissed = true; },
      dismissible: true
    });
```

- [ ] **Step 7: 在瀏覽器驗證提醒**

1. 清空 localStorage 後重新整理 → 沒有提醒橫幅（沒有資料不該吵）
2. 建立一筆紀錄後重新整理 → 出現黃色提醒橫幅
3. 點「×」→ 橫幅消失；切換日期不會再出現（同一次開啟內）
4. 重新整理 → 橫幅回來
5. 執行「匯出備份」後重新整理 → 橫幅消失
6. 主控台執行 `localStorage.setItem("meta:lastExport", JSON.stringify(Date.now() - 15*24*3600*1000))` 後重新整理 → 橫幅回來
7. 同時製造儲存失敗時，只顯示紅色橫幅，黃色提醒被壓下去

- [ ] **Step 8: 執行全部測試**

```bash
node --test "test/**/*.test.js"
```

Expected: `# fail 0`

- [ ] **Step 9: Commit**

```bash
git add js/model.js js/main.js js/ui/day-header.js test/nudge.test.js
git commit -m "feat: nudge for backup after 14 days without export

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```

---

### Task 11: 圖示

**Files:**
- Create: `tools/make-icons.py`
- Create: `icons/icon-180.png`、`icons/icon-192.png`、`icons/icon-512.png`

**Interfaces:**
- Consumes: 無
- Produces: 三個 PNG 檔，供 `manifest.json` 與 `apple-touch-icon` 使用

- [ ] **Step 1: 寫圖示產生腳本 `tools/make-icons.py`**

```python
"""產生 PWA 圖示。執行：python tools/make-icons.py"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

BG = (26, 26, 26)
FG = (255, 255, 255)
TEXT = "記"
SIZES = [180, 192, 512]
FONT_CANDIDATES = [
    r"C:\Windows\Fonts\msjh.ttc",
    r"C:\Windows\Fonts\msjhbd.ttc",
    r"C:\Windows\Fonts\simhei.ttf",
]

out_dir = Path(__file__).resolve().parent.parent / "icons"
out_dir.mkdir(exist_ok=True)


def load_font(size):
    for path in FONT_CANDIDATES:
        if Path(path).exists():
            return ImageFont.truetype(path, size)
    raise SystemExit("找不到可用的中文字型，請調整 FONT_CANDIDATES")


for size in SIZES:
    img = Image.new("RGB", (size, size), BG)
    draw = ImageDraw.Draw(img)
    font = load_font(int(size * 0.56))
    box = draw.textbbox((0, 0), TEXT, font=font)
    x = (size - (box[2] - box[0])) / 2 - box[0]
    y = (size - (box[3] - box[1])) / 2 - box[1]
    draw.text((x, y), TEXT, font=font, fill=FG)
    path = out_dir / f"icon-{size}.png"
    img.save(path, "PNG")
    print(f"寫入 {path}")
```

- [ ] **Step 2: 執行腳本**

```bash
python tools/make-icons.py
```

Expected: 印出三行「寫入 …/icons/icon-180.png」等訊息

- [ ] **Step 3: 確認檔案存在且尺寸正確**

```bash
python -c "from PIL import Image; [print(p, Image.open(p).size) for p in ['icons/icon-180.png','icons/icon-192.png','icons/icon-512.png']]"
```

Expected：
```
icons/icon-180.png (180, 180)
icons/icon-192.png (192, 192)
icons/icon-512.png (512, 512)
```

- [ ] **Step 4: 目視確認圖示**

用 Read 工具開啟 `icons/icon-512.png`，確認深色底、白色「記」字置中、沒有裁切。

- [ ] **Step 5: Commit**

```bash
git add tools/make-icons.py icons/
git commit -m "feat: generate app icons

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```

---

### Task 12: PWA —— manifest 與 Service Worker

**Files:**
- Create: `manifest.json`
- Create: `sw.js`
- Modify: `index.html`（加入 manifest 與 apple-touch-icon 連結）
- Modify: `js/main.js`（註冊 Service Worker）

**Interfaces:**
- Consumes: `icons/*`
- Produces: 可安裝、可離線開啟的 PWA。快取名稱常數 `CACHE_NAME`，每次改版必須遞增。

- [ ] **Step 1: 建立 `manifest.json`**

```json
{
  "name": "每日紀錄",
  "short_name": "每日紀錄",
  "description": "每日工作紀錄：時段、任務、評分與痛點",
  "start_url": "./",
  "scope": "./",
  "display": "standalone",
  "orientation": "portrait",
  "background_color": "#f2f2f5",
  "theme_color": "#1a1a1a",
  "lang": "zh-Hant",
  "icons": [
    { "src": "icons/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "icons/icon-512.png", "sizes": "512x512", "type": "image/png" }
  ]
}
```

- [ ] **Step 2: 建立 `sw.js`**

```js
/*
 * 改版流程：修改任何被快取的檔案後，把 CACHE_NAME 的版本號 +1。
 * 沒有遞增的話使用者會一直拿到舊版。
 */
const CACHE_NAME = "daily-record-v1";

const ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./css/app.css",
  "./js/main.js",
  "./js/clock.js",
  "./js/model.js",
  "./js/store.js",
  "./js/export.js",
  "./js/ui/day-header.js",
  "./js/ui/entry-card.js",
  "./js/ui/pains.js",
  "./js/ui/menu.js",
  "./icons/icon-180.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(c => c.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;

  event.respondWith(
    caches.match(req).then(hit => {
      if (hit) {
        // 背景更新，下一次開啟就會拿到新版。
        fetch(req).then(res => {
          if (res && res.ok) caches.open(CACHE_NAME).then(c => c.put(req, res.clone()));
        }).catch(() => {});
        return hit;
      }
      return fetch(req).catch(() => caches.match("./index.html"));
    })
  );
});
```

- [ ] **Step 3: 在 `index.html` 的 `<head>` 加入兩行**

```html
<link rel="manifest" href="manifest.json">
<link rel="apple-touch-icon" href="icons/icon-180.png">
```

- [ ] **Step 4: 在 `js/main.js` 末端註冊 Service Worker**

```js
if ("serviceWorker" in navigator) {
  addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {
      // 註冊失敗只影響離線能力，App 本身照常運作，不打擾使用者。
    });
  });
}

// 盡量請求持久化儲存。Safari 支援不完整，失敗不影響任何功能。
if (navigator.storage && navigator.storage.persist) {
  navigator.storage.persist().catch(() => {});
}
```

- [ ] **Step 5: 驗證 Service Worker 註冊成功**

重新整理 `http://localhost:8080/` 後，主控台執行：

```js
navigator.serviceWorker.getRegistrations().then(r => console.log(r.length, r[0] && r[0].active && r[0].active.state));
```

Expected: `1 "activated"`

- [ ] **Step 6: 驗證檔案已被快取**

主控台執行：

```js
caches.open("daily-record-v1").then(c => c.keys()).then(k => console.log(k.length, k.map(r => new URL(r.url).pathname)));
```

Expected: 15 個項目，涵蓋 ASSETS 清單中的每個檔案

- [ ] **Step 7: 驗證離線可用**

用 `preview_stop` 停掉伺服器，重新整理頁面。

Expected: 頁面照常顯示，資料還在。重新 `preview_start` 後再確認一次正常。

- [ ] **Step 8: 驗證 manifest 沒有錯誤**

用 `read_network_requests` 確認 `manifest.json` 回應 200，且主控台沒有 manifest 相關警告。

- [ ] **Step 9: Commit**

```bash
git add manifest.json sw.js index.html js/main.js
git commit -m "feat: make the app installable and offline-capable

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```

---

### Task 13: 整體驗收與文件

**Files:**
- Create: `README.md`
- Create: `docs/驗收清單.md`

**Interfaces:**
- Consumes: 全部
- Produces: 部署說明與真機驗收清單

- [ ] **Step 1: 執行全部測試**

```bash
node --test "test/**/*.test.js"
```

Expected: `# fail 0`。記下總通過數填進 README。

- [ ] **Step 2: 在 390×844 走一次完整流程**

依序操作並確認每一步都正常：開始一段 → 打任務名稱 → 結束這段 → 拉滑桿 → 寫說明 → 再開一段 → 展開痛點填一條 → 切到昨天 → 切回今天 → 匯出 JSON → 刪除這天 → 從備份還原。

- [ ] **Step 3: 確認主控台全程沒有 error**

用 `read_console_messages` 搭配 `onlyErrors: true`。Expected: 空。

- [ ] **Step 4: 確認沒有水平捲動**

主控台執行：

```js
console.log(document.documentElement.scrollWidth, window.innerWidth);
```

Expected: 兩數相等。

- [ ] **Step 5: 確認所有輸入元件字級 ≥ 16px**

主控台執行：

```js
console.log([...document.querySelectorAll("input, button, textarea")]
  .map(el => parseFloat(getComputedStyle(el).fontSize))
  .filter(px => px < 16));
```

Expected: `[]`（空陣列）。有任何數字就要回頭改 CSS。

- [ ] **Step 6: 建立 `README.md`**

```markdown
# 每日紀錄

裝在 iPhone 主畫面的每日工作紀錄 PWA。資料存在手機本機，離線可用。

## 開發

沒有任何相依套件，不需要 `npm install`。

```bash
node --test "test/**/*.test.js"   # 執行測試
python -m http.server 8080   # 本機預覽 http://localhost:8080/
```

## 部署到 GitHub Pages

1. 在 GitHub 建立一個空的倉庫（不要勾選 README、.gitignore、LICENSE）
2. 接上並推送：

   ```bash
   git remote add origin https://github.com/<你的帳號>/<倉庫名稱>.git
   git push -u origin main
   ```

3. 到倉庫的 Settings → Pages，Source 選 `Deploy from a branch`，分支選 `main`、資料夾選 `/ (root)`，按 Save
4. 等一兩分鐘，網址會是 `https://<你的帳號>.github.io/<倉庫名稱>/`

## 裝到 iPhone

用 **Safari**（不能用 Chrome）開啟上面的網址 → 分享鈕 → 加入主畫面。

## 改版流程

改完程式碼後，**務必把 `sw.js` 裡的 `CACHE_NAME` 版本號 +1**，否則使用者會一直拿到舊版。接著 commit、push，等 GitHub Pages 更新，手機上關掉再開兩次即可生效。

## 架構

| 檔案 | 職責 |
|---|---|
| `js/clock.js` | 純函式：時間解析、時長計算、日期位移 |
| `js/model.js` | 純函式：資料結構、正規化、備份提醒判斷 |
| `js/store.js` | 唯一存取 localStorage 的模組 |
| `js/export.js` | JSON 備份與 CSV 匯出 |
| `js/ui/*.js` | 只渲染與拋事件，不改資料 |
| `js/main.js` | 唯一持有狀態的地方 |

規格見 `docs/superpowers/specs/2026-08-03-daily-record-pwa-design.md`。

## 資料與備份

資料存在瀏覽器的 localStorage，**不會上傳到任何地方**，也不會跟其他裝置同步。

iOS 會回收長期未使用網站的資料。加到主畫面的 PWA 相對安全，但 Apple 沒有保證。請定期用「⋯」→「匯出備份（JSON）」存一份到 iCloud 雲碟。超過 14 天沒匯出時，App 會自己提醒。
```

- [ ] **Step 7: 建立 `docs/驗收清單.md`**

```markdown
# 真機驗收清單

在 iPhone 上實際跑一遍，每項打勾。模擬器測不出來的項目標了 ★。

## 安裝

- [ ] ★ 用 Safari 開啟網址，分享 → 加入主畫面，圖示是深色底白色「記」字
- [ ] ★ 從主畫面開啟，**沒有網址列**（全螢幕）
- [ ] ★ 開啟後底部按鈕沒有被 Home Indicator（那條白線）壓到

## 離線

- [ ] ★ 開啟飛航模式，從主畫面開啟 App，畫面正常顯示、資料還在
- [ ] ★ 飛航模式下可以新增紀錄並存檔

## 輸入

- [ ] ★ 點任何輸入框，**畫面不會自動放大**
- [ ] 點時間叫出數字鍵盤，打 `0912` 離開焦點後變成 `09:12`
- [ ] 打 `2570` 欄位變紅，停在編輯狀態不會寫入
- [ ] 滑桿可以停在指定的整數（試著停在 -4 和 +7）
- [ ] 點大數字可直接輸入分數；清空後回到「—」
- [ ] −／＋ 按鈕可以一格一格微調

## 記錄流程

- [ ] 「開始一段」抵上當下時間，任務欄自動跳出鍵盤
- [ ] 關掉 App 過十分鐘再開，開始時間沒有跑掉
- [ ] 「結束這段」抵上時間並顯示正確時長
- [ ] 隔天打開，昨天沒結束的那段會出現藍色提示橫幅，點了跳過去
- [ ] 痛點區展開可輸入，「＋ 再加一條」有效

## 資料

- [ ] 完全關掉 App（從多工列滑掉）再開，資料還在
- [ ] 切到昨天、前天，資料各自獨立
- [ ] 「沿用上一天」只帶任務名稱，時間與評分是空的
- [ ] ★ 「匯出備份」叫出 iOS 分享面板，可以存進「檔案」→ iCloud 雲碟
- [ ] ★ 「匯出表格」的 CSV 可以存下來並用 Numbers 打開
- [ ] 「從備份還原」選剛才的 JSON，二次確認後資料回來
- [ ] 「刪除這天」二次確認後資料消失

## 外觀

- [ ] 畫面沒有左右晃動（水平捲動）
- [ ] 捲到底時最後一張卡片沒有被底部按鈕蓋住
- [ ] 深色模式下畫面仍然可讀（本 App 固定淺色）
```

- [ ] **Step 8: Commit**

```bash
git add README.md docs/驗收清單.md
git commit -m "docs: add README and device acceptance checklist

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```

---

## 完成後交給使用者的兩件事

1. **建立 GitHub 倉庫並推送**（README 的「部署到 GitHub Pages」一節有完整指令）
2. **依 `docs/驗收清單.md` 在 iPhone 上驗收**，特別是標 ★ 的六項

---

## Self-Review

**規格覆蓋檢查：**

| 規格章節 | 對應 Task |
|---|---|
| 三、使用流程（開始／結束、忘記按、事後補） | Task 6、7 |
| 四、日期列 | Task 8 |
| 四、任務卡片與評分 | Task 6 |
| 四、清除評分退回 null | Task 6（`editScore` 清空分支） |
| 四、跨日未結束的互動 | Task 7 |
| 四、底部主按鈕 | Task 7 |
| 四、痛點與需求 | Task 9 |
| 四、「⋯」選單（含沿用上一天、刪除這天） | Task 9 |
| 五、資料模型與 score null/0 | Task 3 |
| 五、`meta:running` 索引 | Task 7 |
| 五、本地時間、跨午夜 | Task 2 |
| 六、防抖存檔與已儲存提示 | Task 4、8 |
| 六、錯誤處理表五種情境 | Task 4（寫入失敗、JSON 壞掉、meta 過期）、5（匯入驗證）、6（時間無法解析） |
| 七、manifest / apple-touch-icon / SW | Task 11、12 |
| 七、iOS 三個坑（16px、safe-area、overscroll） | Task 6（CSS）、Task 13 Step 5 驗證 |
| 八、匯出 JSON / CSV、匯入、14 天提醒 | Task 5、9、10 |
| 八、`navigator.storage.persist()` | Task 12 |
| 九、檔案結構與模組邊界 | 全部 |
| 十、自動化測試四個模組 | Task 2、3、4、5、10 |
| 十、手動驗收清單 | Task 13 |
| 十一、部署 | Task 13（README） |

無遺漏。

**型別一致性檢查：**

- `Entry` 的六個欄位（`id`/`start`/`end`/`task`/`score`/`note`）在 Task 3、5、6、7 中名稱一致
- `Day` 的四個欄位（`v`/`entries`/`pains`/`updatedAt`）在 Task 3、4、5 中一致
- `store` 的方法名在 Task 4 定義、於 Task 6-10 使用，無出入
- `renderBanner` 的 `banner` 物件在 Task 8 定義為 `{kind, text, onClick?, dismissible?}`，Task 10 追加 `onDismiss?` 並同步修改 Task 8 的實作
- `openMenu` 的 `{title, items}` 在 Task 7 定義，Task 9 使用一致
- `blankEntry(overrides)` 的用法在 Task 3、7、9 一致

**已知的實作順序依賴：** Task 8 的 `openMainMenu` 先留空函式，Task 9 才補完；Task 10 需要回頭修改 Task 8 的 `renderBanner`。這兩處在對應 Task 的步驟中已明講。
