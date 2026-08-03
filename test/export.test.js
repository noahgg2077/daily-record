import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BACKUP_APP, BACKUP_VERSION, toBackupJSON, parseBackupJSON, toCSV,
  backupFilename, csvFilename
} from "../js/export.js";
import { blankDay, blankEntry, normalizeDay } from "../js/model.js";

function sampleDays() {
  const d = blankDay();
  d.entries.push(blankEntry({ id: "e1", start: "09:12", end: "10:05", task: "報價單", score: -4, note: "被打斷" }));
  d.entries.push(blankEntry({ id: "e2", start: "10:10", end: "10:40", task: "會議", score: 0, note: "" }));
  d.entries.push(blankEntry({ id: "e3", start: "11:00", end: null, task: "進行中", score: null, note: "" }));
  d.pains = ["東西太多", "", "  "];
  return { "2026-08-03": d };
}

test("匯出的 JSON 帶有辨識資訊", () => {
  const obj = JSON.parse(toBackupJSON(sampleDays(), 1754203920000));
  assert.equal(obj.app, BACKUP_APP);
  assert.equal(obj.v, BACKUP_VERSION);
  assert.equal(obj.exportedAt, 1754203920000);
  assert.ok(obj.days["2026-08-03"]);
});

test("JSON round-trip 拿回一模一樣的資料", () => {
  const days = sampleDays();
  const parsed = parseBackupJSON(toBackupJSON(days));
  assert.equal(parsed.ok, true);
  assert.deepEqual(parsed.days, days);
});

test("round-trip 保留 0 分與 null 的差異", () => {
  const parsed = parseBackupJSON(toBackupJSON(sampleDays()));
  const entries = parsed.days["2026-08-03"].entries;
  assert.equal(entries[1].score, 0);
  assert.equal(entries[2].score, null);
});

test("匯入拒絕不是 JSON 的內容", () => {
  const r = parseBackupJSON("這不是 JSON");
  assert.equal(r.ok, false);
  assert.match(r.error, /JSON/);
});

test("匯入拒絕別的 App 的備份檔", () => {
  const r = parseBackupJSON(JSON.stringify({ app: "something-else", v: 1, days: {} }));
  assert.equal(r.ok, false);
  assert.match(r.error, /每日紀錄/);
});

test("匯入拒絕不支援的版本", () => {
  const r = parseBackupJSON(JSON.stringify({ app: BACKUP_APP, v: 99, days: {} }));
  assert.equal(r.ok, false);
  assert.match(r.error, /版本/);
});

test("匯入拒絕格式錯誤的日期，且整批不寫入", () => {
  const r = parseBackupJSON(JSON.stringify({
    app: BACKUP_APP, v: BACKUP_VERSION,
    days: { "2026-08-03": blankDay(), "八月三號": blankDay() }
  }));
  assert.equal(r.ok, false);
  assert.match(r.error, /日期/);
  assert.equal(r.days, undefined, "驗證未過不得回傳部分資料");
});

test("匯入時把壞掉的欄位正規化掉", () => {
  const r = parseBackupJSON(JSON.stringify({
    app: BACKUP_APP, v: BACKUP_VERSION,
    days: { "2026-08-03": { entries: [{ score: 999, start: "2570" }] } }
  }));
  assert.equal(r.ok, true);
  assert.equal(r.days["2026-08-03"].entries[0].score, null);
  assert.equal(r.days["2026-08-03"].entries[0].start, null);
});

test("CSV 的表頭與 BOM", () => {
  const csv = toCSV(sampleDays());
  assert.ok(csv.startsWith("﻿"), "帶 BOM，Excel 才不會亂碼");
  assert.equal(csv.split("\r\n")[0], "﻿日期,開始,結束,時長分鐘,任務,評分,說明");
});

test("CSV 逐列輸出，含時長", () => {
  const rows = toCSV(sampleDays()).split("\r\n");
  assert.equal(rows[1], '"2026-08-03","09:12","10:05","53","報價單","-4","被打斷"');
});

test("CSV 的 0 分輸出 0，未評分輸出空字串", () => {
  const rows = toCSV(sampleDays()).split("\r\n");
  assert.ok(rows[2].includes('"0"'), "0 分要出現");
  assert.equal(rows[3], '"2026-08-03","11:00","","","進行中","",""', "未評分與未結束都是空字串");
});

test("CSV 把痛點放在標記列，空白的痛點不輸出", () => {
  const rows = toCSV(sampleDays()).split("\r\n");
  assert.equal(rows[4], '"2026-08-03","","","","【痛點與需求】","","東西太多"');
  assert.equal(rows.length, 5, "空字串與只有空白的痛點都略過");
});

test("CSV 跳脫雙引號", () => {
  const d = blankDay();
  d.entries.push(blankEntry({ task: '他說 "好"', start: "09:00", end: "09:30" }));
  const rows = toCSV({ "2026-08-03": d }).split("\r\n");
  assert.ok(rows[1].includes('"他說 ""好"""'));
});

test("CSV 略過完全空白的列", () => {
  const d = blankDay();
  d.entries.push(blankEntry());
  assert.equal(toCSV({ "2026-08-03": d }).split("\r\n").length, 1, "只剩表頭");
});

test("CSV 依日期排序", () => {
  const days = { "2026-08-05": blankDay(), "2026-08-01": blankDay() };
  days["2026-08-05"].entries.push(blankEntry({ task: "後" }));
  days["2026-08-01"].entries.push(blankEntry({ task: "先" }));
  const rows = toCSV(days).split("\r\n");
  assert.ok(rows[1].includes("先"));
  assert.ok(rows[2].includes("後"));
});

test("檔名帶日期", () => {
  assert.equal(backupFilename("2026-08-03"), "每日紀錄備份_2026-08-03.json");
  assert.equal(csvFilename("2026-08-03"), "每日紀錄_2026-08-03.csv");
});

test("CSV 對以 =、+、-、@ 開頭的任務與說明加上單引號", () => {
  const d = blankDay();
  d.entries.push(blankEntry({ start: "09:00", end: "09:10", task: "=SUM(A1:A9)", note: "一般說明" }));
  d.entries.push(blankEntry({ start: "09:10", end: "09:20", task: "+1 人力", note: "一般說明" }));
  d.entries.push(blankEntry({ start: "09:20", end: "09:30", task: "-3 小時", note: "一般說明" }));
  d.entries.push(blankEntry({ start: "09:30", end: "09:40", task: "@提及某人", note: "一般說明" }));
  d.entries.push(blankEntry({ start: "09:40", end: "09:50", task: "正常任務", note: "=cmd" }));
  const rows = toCSV({ "2026-08-03": d }).split("\r\n");
  assert.ok(rows[1].includes('"\'=SUM(A1:A9)"'), "任務以 = 開頭要加單引號");
  assert.ok(rows[2].includes('"\'+1 人力"'), "任務以 + 開頭要加單引號");
  assert.ok(rows[3].includes('"\'-3 小時"'), "任務以 - 開頭要加單引號");
  assert.ok(rows[4].includes('"\'@提及某人"'), "任務以 @ 開頭要加單引號");
  assert.ok(rows[5].includes('"\'=cmd"'), "說明以 = 開頭要加單引號");
});

test("CSV 的痛點文字同樣會被加上單引號", () => {
  const d = blankDay();
  d.pains = ["=HYPERLINK(\"http://evil\")", "", ""];
  const rows = toCSV({ "2026-08-03": d }).split("\r\n");
  assert.equal(rows[1], '"2026-08-03","","","","【痛點與需求】","","\'=HYPERLINK(""http://evil"")"');
});

test("CSV 的負分不會被加上單引號", () => {
  const d = blankDay();
  d.entries.push(blankEntry({ start: "09:00", end: "09:30", task: "任務", score: -10, note: "" }));
  const rows = toCSV({ "2026-08-03": d }).split("\r\n");
  assert.equal(rows[1], '"2026-08-03","09:00","09:30","30","任務","-10",""');
});

test("CSV 的日期與時間欄位不受影響", () => {
  const d = blankDay();
  d.entries.push(blankEntry({ start: "09:00", end: "09:30", task: "正常任務", score: 5, note: "正常說明" }));
  const rows = toCSV({ "2026-08-03": d }).split("\r\n");
  assert.equal(rows[1], '"2026-08-03","09:00","09:30","30","正常任務","5","正常說明"');
});

test("匯入拒絕 days 是陣列的備份檔", () => {
  const r = parseBackupJSON(JSON.stringify({ app: BACKUP_APP, v: BACKUP_VERSION, days: [] }));
  assert.equal(r.ok, false);
  assert.equal(r.days, undefined);
  assert.match(r.error, /備份檔裡沒有任何日期資料/);
});
