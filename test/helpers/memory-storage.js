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
