import { nowHHMM, shiftISO, todayISO } from "./clock.js";
import { blankEntry, findRunning, isDayEmpty, normalizeDay, shouldNudgeBackup } from "./model.js";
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

// 這次開啟期間是否已被關掉。刻意不寫進 localStorage：
// 關掉只代表「現在不想理」，下次開啟仍應提醒。
let nudgeDismissed = false;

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
    if (!nudgeDismissed && shouldNudgeBackup(store.getMeta("lastExport"), Date.now(), store.listDays().length > 0)) {
      renderBanner(bannerEl, {
        kind: "nudge",
        text: "超過 14 天沒有匯出備份了。資料只存在這支手機上，點這裡匯出一份。",
        onClick: exportBackup,
        onDismiss: () => { nudgeDismissed = true; },
        dismissible: true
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

// 註冊 Service Worker 讓 App 可離線開啟。註冊失敗（或環境不支援）只影響
// 離線能力，App 本身照常運作，不彈訊息打擾使用者。
if ("serviceWorker" in navigator) {
  addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {
      // 註冊失敗只影響離線能力，App 本身照常運作，不打擾使用者。
    });
  });
}

// 盡量請求持久化儲存，避免瀏覽器在空間不足時清掉這支 App 的資料。
// Safari 支援不完整，失敗（或不支援）不影響任何功能，沒有東西依賴其結果。
if (navigator.storage && navigator.storage.persist) {
  navigator.storage.persist().catch(() => {});
}
