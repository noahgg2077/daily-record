/** 由下往上滑出的動作面板。點背景或「取消」關閉。 */
export function openMenu({ title = "", items }) {
  const back = document.createElement("div");
  back.className = "sheet-back";

  const sheet = document.createElement("div");
  sheet.className = "sheet";

  if (title) {
    const t = document.createElement("div");
    t.className = "sheet-title";
    t.textContent = title;
    sheet.append(t);
  }

  const close = () => back.remove();

  for (const item of items) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "sheet-item" + (item.danger ? " danger" : "");
    b.textContent = item.label;
    b.addEventListener("click", () => { close(); item.onSelect(); });
    sheet.append(b);
  }

  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.className = "sheet-item cancel";
  cancel.textContent = "取消";
  cancel.addEventListener("click", close);
  sheet.append(cancel);

  back.addEventListener("click", e => { if (e.target === back) close(); });
  back.append(sheet);
  document.body.append(back);
}
