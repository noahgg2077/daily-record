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

test("deleteDay 會丟掉同一天還在防抖佇列裡的寫入", async () => {
  const storage = new MemoryStorage();
  const store = createStore({ storage, delay: 20 });

  store.saveDay("2026-08-03", dayWith("即將被刪除"));
  store.deleteDay("2026-08-03");
  store.flush();
  await wait(40);

  assert.equal(storage.getItem("day:2026-08-03"), null, "刪除後不該有殘留的防抖寫入把資料寫回來");
  assert.deepEqual(store.listDays(), [], "listDays 也不該看到這天");
});

test("deleteDay 不會影響其他日期待寫入的資料", () => {
  const storage = new MemoryStorage();
  const store = createStore({ storage, delay: 20 });

  store.saveDay("2026-08-03", dayWith("A"));
  store.deleteDay("2026-08-02");
  const result = store.flush();

  assert.equal(result.ok, true);
  assert.equal(store.loadDay("2026-08-03").entries[0].task, "A", "刪別的日期不該波及這天待寫入的資料");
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

test("換日期時，前一天待寫入的資料會先落地，不會被覆蓋抵銷", () => {
  const storage = new MemoryStorage();
  const store = createStore({ storage, delay: 30 });

  store.saveDay("2026-08-03", dayWith("A"));
  store.saveDay("2026-08-02", dayWith("B"));

  const savedA = JSON.parse(storage.getItem("day:2026-08-03"));
  assert.equal(savedA.entries[0].task, "A", "換日期時前一天應該立即同步寫入，不能被新日期的排程蓋掉");

  const result = store.flush();
  assert.equal(result.ok, true);
  assert.equal(store.loadDay("2026-08-02").entries[0].task, "B", "新日期仍會在 debounce 之後正常寫入");
});

test("flush 在上一次自動寫入失敗後回報失敗", async () => {
  const storage = new MemoryStorage();
  const store = createStore({ storage, delay: 20 });
  storage.failOnSet = true;
  const errors = [];
  store.on("error", e => errors.push(e));

  store.saveDay("2026-08-03", dayWith("x"));
  await wait(40);

  const result = store.flush();
  assert.equal(result.ok, false, "上一次 debounce 觸發的寫入已經失敗，flush 不該回報成功");
  assert.equal(result.error.name, "QuotaExceededError");
  assert.equal(errors.length, 1, "debounce 觸發時的寫入失敗應該已經發出一次 error");
});

test("corrupt 備份寫入失敗時發出 error 事件，仍回傳空白且不覆寫原始資料", () => {
  const storage = new MemoryStorage();
  storage.setItem("day:2026-08-03", "{這不是 JSON");
  const store = createStore({ storage });
  const errors = [];
  store.on("error", e => errors.push(e));
  storage.failOnSet = true;

  const d = store.loadDay("2026-08-03");

  assert.deepEqual(d.entries, [], "備份寫入失敗時仍要回傳空白 Day，不能拋錯");
  assert.equal(errors.length, 1, "備份寫入失敗不能被靜默吞掉，要發出 error 事件");
  assert.equal(storage.getItem("day:2026-08-03"), "{這不是 JSON", "原始壞掉的資料不受影響");
});

test("setMeta 失敗時回傳 {ok:false} 並發出 error 事件，成功時回傳 {ok:true}", () => {
  const storage = new MemoryStorage();
  const store = createStore({ storage });

  const ok = store.setMeta("running", { date: "2026-08-03" });
  assert.deepEqual(ok, { ok: true });

  storage.failOnSet = true;
  const errors = [];
  store.on("error", e => errors.push(e));
  const fail = store.setMeta("running", { date: "2026-08-04" });

  assert.equal(fail.ok, false);
  assert.equal(fail.error.name, "QuotaExceededError");
  assert.equal(errors.length, 1);
});

test("saveDay 時會發出 saving 事件", () => {
  const store = createStore({ storage: new MemoryStorage() });
  let count = 0;
  store.on("saving", () => count++);
  store.saveDay("2026-08-03", dayWith("x"));
  assert.equal(count, 1);
});

test("on 對未知事件名稱拋出明確錯誤", () => {
  const store = createStore({ storage: new MemoryStorage() });
  assert.throws(
    () => store.on("typo", () => {}),
    e => e instanceof Error && !(e instanceof TypeError) && /typo/.test(e.message)
  );
});

test("某一天寫入失敗後，另一天寫入成功不會把失敗記錄洗掉", async () => {
  const storage = new MemoryStorage();
  const store = createStore({ storage, delay: 20 });

  store.saveDay("2026-08-03", dayWith("A"));
  storage.failOnSet = true;
  // 換日期觸發跨日同步寫入：這會嘗試落地 2026-08-03，但此時 storage 會失敗。
  store.saveDay("2026-08-02", dayWith("B"));
  storage.failOnSet = false;
  // 讓 2026-08-02 的 debounce 寫入正常成功。
  await wait(40);

  const result = store.flush();
  assert.equal(result.ok, false, "2026-08-03 從未真正寫入成功，flush 不該回報成功");
  assert.deepEqual(store.failures(), ["day:2026-08-03"]);
  assert.equal(storage.getItem("day:2026-08-03"), null, "失敗的那天真的沒有寫入 storage");
  assert.equal(store.loadDay("2026-08-02").entries[0].task, "B", "另一天仍然正常寫入成功");
});

test("setMeta 成功不會把先前的日寫入失敗洗掉", () => {
  const storage = new MemoryStorage();
  const store = createStore({ storage, delay: 20 });

  storage.failOnSet = true;
  store.saveDay("2026-08-03", dayWith("x"));
  const dayResult = store.flush();
  assert.equal(dayResult.ok, false);

  storage.failOnSet = false;
  const metaResult = store.setMeta("running", { date: "2026-08-02" });
  assert.deepEqual(metaResult, { ok: true });

  const result = store.flush();
  assert.equal(result.ok, false, "先前那天的寫入失敗不該被無關的 setMeta 成功洗掉");
  assert.deepEqual(store.failures(), ["day:2026-08-03"]);
});

test("同一個 key 重新寫入成功後，失敗記錄會被清掉", () => {
  const storage = new MemoryStorage();
  const store = createStore({ storage, delay: 20 });

  storage.failOnSet = true;
  store.saveDay("2026-08-03", dayWith("x"));
  const failResult = store.flush();
  assert.equal(failResult.ok, false);

  storage.failOnSet = false;
  store.saveDay("2026-08-03", dayWith("y"));
  const okResult = store.flush();

  assert.deepEqual(okResult, { ok: true });
  assert.deepEqual(store.failures(), []);
});

test("deleteDay 會清掉該日的失敗記錄", () => {
  const storage = new MemoryStorage();
  const store = createStore({ storage, delay: 20 });

  storage.failOnSet = true;
  store.saveDay("2026-08-03", dayWith("x"));
  store.flush();
  assert.deepEqual(store.failures(), ["day:2026-08-03"]);

  store.deleteDay("2026-08-03");
  assert.deepEqual(store.failures(), []);
  assert.deepEqual(store.flush(), { ok: true });
});

test("failures() 在一切正常時是空陣列", () => {
  const store = createStore({ storage: new MemoryStorage() });
  assert.deepEqual(store.failures(), []);
  store.saveDay("2026-08-03", dayWith("x"));
  store.flush();
  store.setMeta("running", { date: "2026-08-03" });
  assert.deepEqual(store.failures(), []);
});

test("corrupt 備份寫入失敗會被記在 failures() 裡，且用的是 corrupt: 前綴的 key", () => {
  const storage = new MemoryStorage();
  storage.setItem("day:2026-08-03", "{這不是 JSON");
  const store = createStore({ storage });
  storage.failOnSet = true;

  store.loadDay("2026-08-03");

  assert.deepEqual(store.failures(), ["corrupt:day:2026-08-03"]);
});
