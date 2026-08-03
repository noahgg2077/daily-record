/** 一天一份的痛點與需求，預設收合。 */
export function renderPains(pains, { onChange }) {
  const details = document.createElement("details");
  details.className = "pains";

  const summary = document.createElement("summary");
  const filled = pains.filter(p => p.trim()).length;
  summary.textContent = filled ? `痛點與需求（${filled}）` : "痛點與需求";
  details.append(summary);

  const box = document.createElement("div");
  box.className = "pain-box";
  details.append(box);

  const list = [...pains];

  function drawRows() {
    box.replaceChildren();
    list.forEach((value, i) => {
      const row = document.createElement("div");
      row.className = "pain-row";

      const num = document.createElement("span");
      num.textContent = `${i + 1}.`;

      const input = document.createElement("input");
      input.type = "text";
      input.value = value;
      input.addEventListener("input", () => {
        list[i] = input.value;
        summary.textContent = list.filter(p => p.trim()).length
          ? `痛點與需求（${list.filter(p => p.trim()).length}）`
          : "痛點與需求";
        onChange([...list]);
      });

      row.append(num, input);
      box.append(row);
    });

    const add = document.createElement("button");
    add.type = "button";
    add.className = "pain-add";
    add.textContent = "＋ 再加一條";
    add.addEventListener("click", () => {
      list.push("");
      onChange([...list]);
      drawRows();
    });
    box.append(add);
  }

  drawRows();
  return details;
}
