import { normalizeDay, isEntryEmpty } from "./model.js";
import { duration } from "./clock.js";

export const BACKUP_APP = "daily-record";
export const BACKUP_VERSION = 1;

const CSV_HEADER = "日期,開始,結束,時長分鐘,任務,評分,說明";
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const FORMULA_LEAD_RE = /^[=+\-@]/;

/** 使用者輸入的文字欄位若以 =、+、-、@ 開頭，前面加單引號，避免被試算表當公式執行。 */
const escapeFormula = v => (FORMULA_LEAD_RE.test(v) ? `'${v}` : v);

const q = v => `"${String(v ?? "").replace(/"/g, '""')}"`;

/** 完整備份，可再匯入。 */
export function toBackupJSON(days, exportedAt = Date.now()) {
  return JSON.stringify({ app: BACKUP_APP, v: BACKUP_VERSION, exportedAt, days }, null, 2);
}

/** 驗證整份備份檔；任一處不合格就整批拒絕，不做部分匯入。 */
export function parseBackupJSON(text) {
  let obj;
  try {
    obj = JSON.parse(text);
  } catch {
    return { ok: false, error: "這個檔案不是有效的 JSON" };
  }
  if (!obj || typeof obj !== "object") return { ok: false, error: "這個檔案不是有效的 JSON" };
  if (obj.app !== BACKUP_APP) return { ok: false, error: "這不是「每日紀錄」的備份檔" };
  if (obj.v !== BACKUP_VERSION) return { ok: false, error: `不支援的備份版本：${obj.v}` };
  if (!obj.days || typeof obj.days !== "object" || Array.isArray(obj.days)) return { ok: false, error: "備份檔裡沒有任何日期資料" };

  const days = {};
  for (const [date, day] of Object.entries(obj.days)) {
    if (!DATE_RE.test(date)) return { ok: false, error: `日期格式錯誤：${date}` };
    days[date] = normalizeDay(day);
  }
  return { ok: true, days };
}

/** 給電腦端分析用的 CSV，不負責匯回。 */
export function toCSV(days) {
  const lines = [CSV_HEADER];
  for (const date of Object.keys(days).sort()) {
    const day = normalizeDay(days[date]);
    for (const e of day.entries) {
      if (isEntryEmpty(e)) continue;
      const mins = duration(e.start, e.end);
      lines.push([
        date,
        e.start ?? "",
        e.end ?? "",
        mins ?? "",
        escapeFormula(e.task),
        e.score === null ? "" : e.score,
        escapeFormula(e.note)
      ].map(q).join(","));
    }
    for (const p of day.pains) {
      if (p.trim()) lines.push([date, "", "", "", "【痛點與需求】", "", escapeFormula(p)].map(q).join(","));
    }
  }
  return "\uFEFF" + lines.join("\r\n");
}

export const backupFilename = todayIso => `每日紀錄備份_${todayIso}.json`;
export const csvFilename = todayIso => `每日紀錄_${todayIso}.csv`;
