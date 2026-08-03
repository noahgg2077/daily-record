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

/** 依優先級挑出唯一要顯示的橫幅。 */
function updateBanner() {
  if (saveError) {
    renderBanner(bannerEl, { kind: "error", text: saveError });
    return;
  }
  const ref = runningRef();
  if (ref && ref.date !== date) {
    renderBanner(bannerEl, {
      kind: "info",
      text: `${ref.date} 有一段從 ${ref.entry.start} 開始還沒結束，點這裡去補。`,
      onClick: () => load(ref.date)
    });
    return;
  }
  renderBanner(bannerEl, null);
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
