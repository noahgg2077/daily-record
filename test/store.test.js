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
