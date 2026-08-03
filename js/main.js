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
