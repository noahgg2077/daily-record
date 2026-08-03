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
