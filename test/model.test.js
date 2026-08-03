import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DAY_VERSION, newEntryId, blankEntry, blankDay, isValidScore,
  normalizeEntry, normalizeDay, findRunning, isEntryEmpty, isDayEmpty
} from "../js/model.js";

test("blankDay 的形狀", () => {
  const d = blankDay();
  assert.equal(d.v, DAY_VERSION);
  assert.deepEqual(d.entries, []);
  assert.deepEqual(d.pains, ["", "", ""]);
  assert.equal(d.updatedAt, 0);
});

test("blankEntry 的預設值，未評分是 null", () => {
  const e = blankEntry();
  assert.equal(e.start, null);
  assert.equal(e.end, null);
  assert.equal(e.task, "");
  assert.equal(e.score, null);
  assert.equal(e.note, "");
  assert.ok(e.id.length > 1);
});

test("blankEntry 可覆寫欄位", () => {
  const e = blankEntry({ start: "09:12", task: "報價單" });
  assert.equal(e.start, "09:12");
  assert.equal(e.task, "報價單");
  assert.equal(e.score, null);
});

test("newEntryId 不重複", () => {
  const ids = new Set(Array.from({ length: 500 }, () => newEntryId()));
  assert.equal(ids.size, 500);
});

test("isValidScore 只接受 -10 到 10 的整數", () => {
  assert.equal(isValidScore(0), true, "0 是合法分數");
  assert.equal(isValidScore(-10), true);
  assert.equal(isValidScore(10), true);
  assert.equal(isValidScore(11), false);
  assert.equal(isValidScore(-11), false);
  assert.equal(isValidScore(1.5), false);
  assert.equal(isValidScore(null), false);
  assert.equal(isValidScore("3"), false);
});

test("normalizeEntry 保留 0 分，不得變成 null", () => {
  assert.equal(normalizeEntry({ score: 0 }).score, 0);
  assert.equal(normalizeEntry({ score: null }).score, null);
  assert.equal(normalizeEntry({ score: 99 }).score, null, "超出範圍視為未評分");
  assert.equal(normalizeEntry({ score: "3" }).score, null, "字串不算分數");
});

test("normalizeEntry 修正壞掉的時間而不拋錯", () => {
  const e = normalizeEntry({ start: "0912", end: "2570", task: 123, note: null });
  assert.equal(e.start, "09:12");
  assert.equal(e.end, null);
  assert.equal(e.task, "", "非字串的任務名稱歸零");
  assert.equal(e.note, "");
});

test("normalizeDay 對垃圾輸入回傳空白資料而不拋錯", () => {
  for (const junk of [null, undefined, 42, "abc", [], { entries: "no" }]) {
    const d = normalizeDay(junk);
    assert.equal(d.v, DAY_VERSION);
    assert.ok(Array.isArray(d.entries));
    assert.ok(Array.isArray(d.pains));
  }
});

test("normalizeDay 保留合法資料", () => {
  const d = normalizeDay({
    v: 1,
    entries: [{ id: "e1", start: "09:00", end: "10:00", task: "A", score: 0, note: "n" }],
    pains: ["痛點一"],
    updatedAt: 123
  });
  assert.equal(d.entries.length, 1);
  assert.equal(d.entries[0].score, 0);
  assert.deepEqual(d.pains, ["痛點一"]);
  assert.equal(d.updatedAt, 123);
});

test("normalizeDay 的 pains 為空陣列時補回三行", () => {
  assert.deepEqual(normalizeDay({ pains: [] }).pains, ["", "", ""]);
});

test("findRunning 找出有開始沒結束的那段", () => {
  const day = normalizeDay({
    entries: [
      { id: "a", start: "09:00", end: "10:00" },
      { id: "b", start: "10:00", end: null },
      { id: "c", start: "11:00", end: null }
    ]
  });
  assert.equal(findRunning(day).id, "b", "回傳第一個未結束的");
});

test("findRunning 忽略連開始都沒有的空卡片", () => {
  const day = normalizeDay({ entries: [{ id: "a", start: null, end: null }] });
  assert.equal(findRunning(day), null);
});

test("findRunning 對空資料回 null", () => {
  assert.equal(findRunning(blankDay()), null);
  assert.equal(findRunning(null), null);
});

test("isEntryEmpty 與 isDayEmpty", () => {
  assert.equal(isEntryEmpty(blankEntry()), true);
  assert.equal(isEntryEmpty(blankEntry({ score: 0 })), false, "0 分算有填");
  assert.equal(isEntryEmpty(blankEntry({ task: "x" })), false);
  assert.equal(isDayEmpty(blankDay()), true);
  assert.equal(isDayEmpty(normalizeDay({ pains: ["痛"] })), false);
  assert.equal(isDayEmpty(normalizeDay({ pains: ["   "] })), true, "只有空白算空");
});
