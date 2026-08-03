/** 日期列：前後切換、原生日期選擇器、今天、選單入口、儲存狀態。 */
export function renderDayHeader({ onPrev, onNext, onToday, onPick, onMenu }) {
  const el = document.createElement("div");
  el.className = "dayhead";

  const prev = iconButton("‹", "前一天", onPrev);
  const next = iconButton("›", "後一天", onNext);

  const dateBtn = document.createElement("button");
  dateBtn.type = "button";
  dateBtn.className = "date-btn";

  // 疊一個透明的原生 date input，點日期文字就叫出 iOS 的日期選擇器。
  const picker = document.createElement("input");
  picker.type = "date";
  picker.className = "date-picker";
  picker.addEventListener("change", () => { if (picker.value) onPick(picker.value); });
  dateBtn.addEventListener("click", () => {
    if (typeof picker.showPicker === "function") picker.showPicker();
    else picker.click();
  });

  const dateWrap = document.createElement("span");
  dateWrap.className = "date-wrap";
  dateWrap.append(dateBtn, picker);

  const today = document.createElement("button");
  today.type = "button";
  today.className = "text-btn";
  today.textContent = "今天";
  today.addEventListener("click", onToday);

  const status = document.createElement("span");
  status.className = "save-status";

  const menu = iconButton("⋯", "更多", onMenu);
  menu.classList.add("menu-btn");

  el.append(prev, dateWrap, next, today, status, menu);

  let hideTimer = null;

  return {
    el,
    setDate(iso) {
      dateBtn.textContent = iso;
      picker.value = iso;
    },
    setStatus(text) {
      status.textContent = text;
      clearTimeout(hideTimer);
      if (text === "已儲存") {
        hideTimer = setTimeout(() => {
          if (status.textContent === "已儲存") status.textContent = "";
        }, 1500);
      }
    }
  };

  function iconButton(label, aria, handler) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "icon-btn";
    b.textContent = label;
    b.setAttribute("aria-label", aria);
    b.addEventListener("click", handler);
    return b;
  }
}

const PRIORITY = { error: 3, info: 2, nudge: 1 };

/** 只顯示優先級最高的一條橫幅。傳 null 清空。 */
export function renderBanner(container, banner) {
  container.replaceChildren();
  if (!banner) return;

  const el = document.createElement("div");
  el.className = `banner banner-${banner.kind}`;
  el.dataset.priority = String(PRIORITY[banner.kind]);

  const text = document.createElement("span");
  text.className = "banner-text";
  text.textContent = banner.text;
  el.append(text);

  if (banner.onClick) {
    el.classList.add("clickable");
    el.addEventListener("click", banner.onClick);
  }

  if (banner.dismissible) {
    const x = document.createElement("button");
    x.type = "button";
    x.className = "banner-close";
    x.textContent = "×";
    x.setAttribute("aria-label", "關閉");
    x.addEventListener("click", e => {
      e.stopPropagation();
      container.replaceChildren();
      if (banner.onDismiss) banner.onDismiss();
    });
    el.append(x);
  }

  container.append(el);
}
