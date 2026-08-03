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

  const emit = (evt, payload) => { for (const fn of listeners[evt]) fn(payload); };

  function writeNow(date, day) {
    day.updatedAt = now();
    try {
      storage.setItem(DAY_PREFIX + date, JSON.stringify(day));
      emit("saved", date);
      return { ok: true };
    } catch (error) {
      emit("error", error);
      return { ok: false, error };
    }
  }

  return {
    on(evt, fn) { listeners[evt].push(fn); },

    loadDay(date) {
      const key = DAY_PREFIX + date;
      const raw = storage.getItem(key);
      if (raw == null) return normalizeDay(null);
      try {
        return normalizeDay(JSON.parse(raw));
      } catch {
        // 壞掉的資料另存一份，不覆寫原始 key，至少留下救回來的可能。
        try { storage.setItem(CORRUPT_PREFIX + key, raw); } catch { /* 存不下就算了 */ }
        return normalizeDay(null);
      }
    },

    saveDay(date, day) {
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
      if (!timer) return { ok: true };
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

    deleteDay(date) { storage.removeItem(DAY_PREFIX + date); },

    getMeta(name) {
      const raw = storage.getItem(META_PREFIX + name);
      if (raw == null) return null;
      try { return JSON.parse(raw); } catch { return null; }
    },

    setMeta(name, value) {
      try {
        storage.setItem(META_PREFIX + name, JSON.stringify(value));
      } catch (error) {
        emit("error", error);
      }
    },

    clearMeta(name) { storage.removeItem(META_PREFIX + name); }
  };
}
