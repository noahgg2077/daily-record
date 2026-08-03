import { duration, formatDuration, parseTimeInput } from "../clock.js";

/** 每個控制項目前掛著的「移除 .rejected」計時器 id，讓重複觸發不會互相打架。 */
const rejectedTimers = new WeakMap();

/**
 * 關閉行內編輯器：把 input 換回原本的顯示控制項（button）。
 * 不合法輸入走這裡時傳入 { reject: true }：不寫入任何值，只是把控制項換回來，
 * 並短暫套用 .rejected 讓使用者看到「這次輸入被拒絕了」；
 * 使用者按 Escape 主動取消則不傳，安靜復原、沒有紅色提示。
 *
 * 無論哪個分支，一律先清掉這個控制項上一輪可能還沒結束的閃示：
 * 否則「打錯→閃紅→1.2 秒內又打對」會讓剛存好的正確值被舊計時器誤判成拒絕狀態，
 * Escape 取消也可能繼承前一次殘留的紅框，兩次連續拒絕還會互相搶著把 class 提早拿掉。
 */
function closeEditor(input, control, { reject = false } = {}) {
  input.replaceWith(control);

  const pending = rejectedTimers.get(control);
  if (pending !== undefined) clearTimeout(pending);
  control.classList.remove("rejected");

  if (reject) {
    control.classList.add("rejected");
    const id = setTimeout(() => {
      control.classList.remove("rejected");
      rejectedTimers.delete(control);
    }, 1200);
    rejectedTimers.set(control, id);
  } else {
    rejectedTimers.delete(control);
  }
}

/** 建立一張任務卡片。卡片自行更新內部 DOM，不觸發整頁重繪。 */
export function renderEntryCard(entry, { onPatch, onDelete }) {
  const el = document.createElement("div");
  el.className = "card";
  el.dataset.id = entry.id;

  const timeRow = document.createElement("div");
  timeRow.className = "card-timerow";

  const startBtn = timeButton("start");
  const dash = document.createElement("span");
  dash.textContent = "–";
  const endBtn = timeButton("end");

  const tail = document.createElement("span");

  const del = document.createElement("button");
  del.className = "card-del";
  del.type = "button";
  del.textContent = "×";
  del.setAttribute("aria-label", "刪除這段");
  del.addEventListener("click", () => onDelete());

  timeRow.append(startBtn, dash, endBtn, tail, del);

  const task = document.createElement("input");
  task.className = "task-input";
  task.type = "text";
  task.placeholder = "任務";
  task.value = entry.task;
  task.addEventListener("input", () => onPatch({ task: task.value }));

  const scoreWrap = buildScore();

  const note = document.createElement("input");
  note.className = "note-input";
  note.type = "text";
  note.placeholder = "說明（選填）";
  note.value = entry.note;
  note.addEventListener("input", () => onPatch({ note: note.value }));

  el.append(timeRow, task, scoreWrap, note);
  refreshTime();
  return el;

  // ---- 時間 ----
  function timeButton(field) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "time-btn";
    b.addEventListener("click", () => editTime(field, b));
    return b;
  }

  function editTime(field, btn) {
    const input = document.createElement("input");
    input.className = "time-input";
    input.type = "text";
    input.inputMode = "numeric";
    input.placeholder = "0912";
    input.value = entry[field] ?? "";
    btn.replaceWith(input);
    input.focus();
    input.select();

    const commit = () => {
      const raw = input.value.trim();
      if (raw === "") {
        entry[field] = null;
        onPatch({ [field]: null });
        closeEditor(input, btn);
        refreshTime();
        return;
      }
      const parsed = parseTimeInput(raw);
      if (parsed === null) {
        closeEditor(input, btn, { reject: true }); // 不合法：不寫入，還原並閃紅提示
        return;
      }
      entry[field] = parsed;
      onPatch({ [field]: parsed });
      closeEditor(input, btn);
      refreshTime();
    };

    input.addEventListener("blur", commit);
    input.addEventListener("keydown", e => {
      if (e.key === "Enter") {
        input.blur();
      } else if (e.key === "Escape") {
        input.removeEventListener("blur", commit); // 明確取消：不觸發 commit，不寫入，不閃紅
        closeEditor(input, btn);
      }
    });
    input.addEventListener("input", () => {
      const raw = input.value.trim();
      input.classList.toggle("invalid", raw !== "" && parseTimeInput(raw) === null);
    });
  }

  function refreshTime() {
    setTimeBtn(startBtn, entry.start, "開始時間");
    setTimeBtn(endBtn, entry.end, "結束時間");
    tail.className = "";
    if (entry.start && !entry.end) {
      tail.className = "running-tag";
      tail.textContent = "進行中";
      el.classList.add("running");
    } else {
      el.classList.remove("running");
      const mins = duration(entry.start, entry.end);
      tail.className = "dur";
      tail.textContent = formatDuration(mins);
    }
  }

  function setTimeBtn(btn, value, label) {
    btn.textContent = value ?? "--:--";
    btn.classList.toggle("empty", !value);
    btn.setAttribute("aria-label", label);
  }

  // ---- 評分 ----
  function buildScore() {
    const wrap = document.createElement("div");
    wrap.className = "score-wrap";

    const row = document.createElement("div");
    row.className = "score-row";

    const minus = stepButton("−", -1);
    const value = document.createElement("button");
    value.type = "button";
    value.className = "score-value";
    const plus = stepButton("＋", 1);
    row.append(minus, value, plus);

    const slider = document.createElement("input");
    slider.className = "slider";
    slider.type = "range";
    slider.min = "-10";
    slider.max = "10";
    slider.step = "1";
    slider.setAttribute("aria-label", "評分");

    const scale = document.createElement("div");
    scale.className = "scale";
    const left = document.createElement("span"); left.textContent = "−10";
    const right = document.createElement("span"); right.textContent = "+10";
    scale.append(left, right);

    wrap.append(row, slider, scale);

    slider.addEventListener("input", () => setScore(Number(slider.value)));
    value.addEventListener("click", editScore);

    refreshScore();
    return wrap;

    function stepButton(label, delta) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "score-step";
      b.textContent = label;
      b.addEventListener("click", () => {
        const base = entry.score ?? 0;
        setScore(Math.max(-10, Math.min(10, base + delta)));
      });
      return b;
    }

    function setScore(n) {
      entry.score = n;
      onPatch({ score: n });
      refreshScore();
    }

    /** 點數字進入輸入；清空即退回「尚未評分」。 */
    function editScore() {
      const input = document.createElement("input");
      input.className = "score-input";
      input.type = "text";
      // 刻意不設 inputMode="numeric"：iOS 的數字鍵盤沒有負號鍵，會讓 −10..−1 打不出來。
      input.value = entry.score === null ? "" : String(entry.score);
      input.placeholder = "—";
      value.replaceWith(input);
      input.focus();
      input.select();

      const isValidScore = n => Number.isInteger(n) && n >= -10 && n <= 10;

      const commit = () => {
        const raw = input.value.trim();
        if (raw === "") {
          entry.score = null;
          onPatch({ score: null });
          closeEditor(input, value);
          refreshScore();
          return;
        }
        const n = Number(raw);
        if (!isValidScore(n)) {
          closeEditor(input, value, { reject: true }); // 不合法：不寫入，還原並閃紅提示
          return;
        }
        entry.score = n;
        onPatch({ score: n });
        closeEditor(input, value);
        refreshScore();
      };

      input.addEventListener("blur", commit);
      input.addEventListener("keydown", e => {
        if (e.key === "Enter") {
          input.blur();
        } else if (e.key === "Escape") {
          input.removeEventListener("blur", commit); // 明確取消：不觸發 commit，不寫入，不閃紅
          closeEditor(input, value);
        }
      });
      input.addEventListener("input", () => {
        const raw = input.value.trim();
        input.classList.toggle("invalid", raw !== "" && !isValidScore(Number(raw)));
      });
    }

    function refreshScore() {
      const s = entry.score;
      value.textContent = s === null ? "—" : String(s);
      value.className = "score-value"
        + (s === null ? " unset" : s > 0 ? " pos" : s < 0 ? " neg" : "");
      slider.value = String(s ?? 0);
    }
  }
}
