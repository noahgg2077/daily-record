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
