import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parseTimeInput, nowHHMM, duration, formatDuration, todayISO, shiftISO
} from "../js/clock.js";

test("parseTimeInput 接受四位數字", () => {
  assert.equal(parseTimeInput("0912"), "09:12");
  assert.equal(parseTimeInput("1045"), "10:45");
  assert.equal(parseTimeInput("  0912  "), "09:12", "前後空白會被去掉");
});

test("parseTimeInput 接受三位數字，第一位當小時", () => {
  assert.equal(parseTimeInput("930"), "09:30");
});

test("parseTimeInput 接受已經有冒號的格式", () => {
  assert.equal(parseTimeInput("9:12"), "09:12");
  assert.equal(parseTimeInput("09:12"), "09:12");
  assert.equal(parseTimeInput("0:00"), "00:00", "午夜");
});

test("parseTimeInput 拒絕不合法的時間", () => {
  assert.equal(parseTimeInput("2570"), null, "25 點不存在");
  assert.equal(parseTimeInput("2400"), null, "24:00 不接受，午夜用 00:00");
  assert.equal(parseTimeInput("0999"), null, "99 分不存在");
  assert.equal(parseTimeInput("12"), null, "位數不足");
  assert.equal(parseTimeInput("123456"), null, "位數過多");
  assert.equal(parseTimeInput(""), null);
  assert.equal(parseTimeInput(null), null);
  assert.equal(parseTimeInput(undefined), null);
  assert.equal(parseTimeInput("09-12"), null, "夾雜分隔符不接受");
  assert.equal(parseTimeInput("09.12"), null, "夾雜分隔符不接受");
  assert.equal(parseTimeInput("a9!b1@2#"), null, "夾雜雜訊不接受");
  assert.equal(parseTimeInput("-100"), null, "負號不接受");
});

test("nowHHMM 補零到兩位", () => {
  assert.equal(nowHHMM(new Date(2026, 7, 3, 9, 5)), "09:05");
  assert.equal(nowHHMM(new Date(2026, 7, 3, 23, 59)), "23:59");
});

test("duration 算出分鐘數", () => {
  assert.equal(duration("09:12", "10:05"), 53);
  assert.equal(duration("09:00", "09:00"), 0, "開始等於結束是 0 分鐘，不是 null");
});

test("duration 跨午夜加 24 小時", () => {
  assert.equal(duration("23:40", "00:15"), 35);
});

test("duration 缺少任一端就回 null", () => {
  assert.equal(duration("09:12", null), null);
  assert.equal(duration(null, "10:05"), null);
  assert.equal(duration(null, null), null);
});

test("formatDuration 以中文呈現", () => {
  assert.equal(formatDuration(0), "0分");
  assert.equal(formatDuration(53), "53分");
  assert.equal(formatDuration(60), "1小時");
  assert.equal(formatDuration(65), "1小時5分");
  assert.equal(formatDuration(125), "2小時5分");
  assert.equal(formatDuration(null), "");
});

test("todayISO 使用本地時間，不使用 UTC", () => {
  // 台灣時區 UTC+8。本地時間 8/3 早上 7 點，UTC 仍是 8/2 23 點。
  // 若誤用 toISOString() 這裡會得到 "2026-08-02"。
  assert.equal(todayISO(new Date(2026, 7, 3, 7, 0)), "2026-08-03");
  assert.equal(todayISO(new Date(2026, 7, 3, 23, 30)), "2026-08-03");
  assert.equal(todayISO(new Date(2026, 0, 1, 0, 0)), "2026-01-01");
});

test("shiftISO 前後位移日期並正確跨月跨年", () => {
  assert.equal(shiftISO("2026-08-03", -1), "2026-08-02");
  assert.equal(shiftISO("2026-08-03", 1), "2026-08-04");
  assert.equal(shiftISO("2026-08-01", -1), "2026-07-31");
  assert.equal(shiftISO("2026-01-01", -1), "2025-12-31");
  assert.equal(shiftISO("2028-02-28", 1), "2028-02-29", "2028 是閏年");
});
