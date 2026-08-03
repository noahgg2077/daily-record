const pad = n => String(n).padStart(2, "0");

/** 把使用者輸入的時間正規化成 "HH:MM"，無法解析時回 null。 */
export function parseTimeInput(raw) {
  if (raw == null) return null;
  const s = String(raw).trim();
  if (s === "") return null;

  let h, m;
  const colon = s.match(/^(\d{1,2}):(\d{2})$/);
  if (colon) {
    h = Number(colon[1]);
    m = Number(colon[2]);
  } else {
    const digits = s.replace(/\D/g, "");
    if (digits.length === 3) {
      h = Number(digits.slice(0, 1));
      m = Number(digits.slice(1));
    } else if (digits.length === 4) {
      h = Number(digits.slice(0, 2));
      m = Number(digits.slice(2));
    } else {
      return null;
    }
  }

  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return `${pad(h)}:${pad(m)}`;
}

/** 當下時刻的 "HH:MM"。 */
export function nowHHMM(d = new Date()) {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function toMinutes(hhmm) {
  const t = parseTimeInput(hhmm);
  if (t === null) return null;
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

/** 兩個時刻之間的分鐘數。結束早於開始時視為跨午夜。 */
export function duration(start, end) {
  const a = toMinutes(start);
  const b = toMinutes(end);
  if (a === null || b === null) return null;
  return b >= a ? b - a : b + 1440 - a;
}

/** 把分鐘數寫成中文。 */
export function formatDuration(mins) {
  if (mins == null) return "";
  if (mins < 60) return `${mins}分`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h}小時` : `${h}小時${m}分`;
}

/** 本地時間的 "YYYY-MM-DD"。刻意不用 toISOString()，那會依 UTC 換日。 */
export function todayISO(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** 以本地時間位移日期字串。 */
export function shiftISO(iso, days) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return todayISO(dt);
}
