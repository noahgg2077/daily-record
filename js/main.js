import { nowHHMM, todayISO } from "./clock.js";
import { blankEntry, findRunning, normalizeDay } from "./model.js";
import { createStore } from "./store.js";
import { renderEntryCard } from "./ui/entry-card.js";
import { openMenu } from "./ui/menu.js";

const store = createStore();
const listEl = document.getElementById("list");
const btnEl = document.getElementById("mainbtn");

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

/** 以當天實際資料為準，重建 meta:running。 */
function syncRunningMeta() {
  const running = findRunning(day);
  const meta = store.getMeta("running");
  if (running) {
    store.setMeta("running", { date, entryId: running.id });
  } else if (meta && meta.date === date) {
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
  store.setMeta("running", { date, entryId: entry.id });
  save();
  renderList();
  renderMainButton();
  const card = listEl.querySelector(`[data-id="${entry.id}"] .task-input`);
  if (card) card.focus();
}

function stopEntry(ref) {
  ref.entry.end = nowHHMM();
  if (ref.date === date) {
    save();
  } else {
    const other = store.loadDay(ref.date);
    const target = other.entries.find(e => e.id === ref.entryId);
    if (target) target.end = ref.entry.end;
    store.saveDay(ref.date, other);
    store.flush();
  }
  store.clearMeta("running");
  renderList();
  renderMainButton();
}

function renderMainButton() {
  const ref = runningRef();
  const b = document.createElement("button");
  b.type = "button";

  if (ref && ref.date === date) {
    b.className = "stop";
    b.textContent = "結束這段";
    b.addEventListener("click", () => stopEntry(ref));
  } else if (ref) {
    b.textContent = "開始一段";
    b.addEventListener("click", () => {
      openMenu({
        title: `${ref.date} 的「${ref.entry.task || "未命名"}」從 ${ref.entry.start} 開始，還沒有結束時間。`,
        items: [
          { label: `跳到 ${ref.date} 去補結束時間`, onSelect: () => load(ref.date) },
          { label: "先不管它，直接開始新的一段", onSelect: startEntry }
        ]
      });
    });
  } else {
    b.textContent = "開始一段";
    b.addEventListener("click", startEntry);
  }

  btnEl.replaceChildren(b);
}

function load(nextDate) {
  store.flush();
  date = nextDate;
  day = store.loadDay(date);
  renderList();
  renderMainButton();
}

// 離開頁面前把待寫入的資料落地，避免防抖期間關掉 App 就掉最後一筆。
addEventListener("pagehide", () => store.flush());
addEventListener("visibilitychange", () => { if (document.hidden) store.flush(); });

load(date);
