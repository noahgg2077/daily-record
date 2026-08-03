import { test } from "node:test";
import assert from "node:assert/strict";
import { NUDGE_AFTER_MS, shouldNudgeBackup } from "../js/model.js";

const DAY = 24 * 60 * 60 * 1000;
const NOW = 1754203920000;

test("提醒週期是 14 天", () => {
  assert.equal(NUDGE_AFTER_MS, 14 * DAY);
});

test("沒有任何資料時不提醒", () => {
  assert.equal(shouldNudgeBackup(null, NOW, false), false);
});

test("有資料但從沒匯出過就提醒", () => {
  assert.equal(shouldNudgeBackup(null, NOW, true), true);
});

test("14 天內匯出過就不提醒", () => {
  assert.equal(shouldNudgeBackup(NOW - 13 * DAY, NOW, true), false);
  assert.equal(shouldNudgeBackup(NOW, NOW, true), false);
});

test("超過 14 天沒匯出就提醒", () => {
  assert.equal(shouldNudgeBackup(NOW - 15 * DAY, NOW, true), true);
});

test("壞掉的 lastExport 當作沒匯出過", () => {
  assert.equal(shouldNudgeBackup("昨天", NOW, true), true);
  assert.equal(shouldNudgeBackup(NaN, NOW, true), true);
});
