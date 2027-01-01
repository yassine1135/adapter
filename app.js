const $ = (id) => document.getElementById(id);
function el(tag, text, cls) {
  const n = document.createElement(tag);
  if (text !== undefined) n.textContent = text;
  if (cls) n.className = cls;
  return n;
}
let rows = Sales.parse(sample),
  source = "Sample sales",
  brief = "";
const money = Sales.money;
function draw(data, end, name) {
  const {
    current: c,
    previous: p,
    summary,
    ranked,
    full,
  } = Sales.report(data, end);
  if (!c.seen.size) throw Error("No sales found in that week.");
  rows = data;
  source = name;
  $("end").value = c.end;
  $("source").textContent = name + " · " + c.start + " — " + c.end;
  $("error").textContent = full
    ? ""
    : "Some dates are missing. Totals include only recorded sales.";
  $("metrics").replaceChildren();
  for (const [title, a, b] of [
    ["Revenue · MAD", c.revenue, p.revenue],
    ["Units sold", c.units, p.units],
    ["Distinct products", c.products.size, p.products.size],
  ]) {
    const card = el("div", title);
    const diff = full ? Sales.change(a, b) : null;
    card.append(
      el("b", title.startsWith("Revenue") ? money(a) : a),
      el(
        "span",
        diff
          ? (a > b ? "+" : "") + diff + " vs prior week"
          : "No comparable baseline",
      ),
    );
    $("metrics").append(card);
  }
  $("chart").replaceChildren();
  const max = Math.max(...c.daily, ...p.daily, 1);
  for (let i = 0; i < 7; i++) {
    const label = new Date(end - (6 - i) * Sales.day).toLocaleDateString(
      "en-GB",
      { timeZone: "UTC", weekday: "short" },
    );
    const day = el("div", undefined, "day");
    const bars = el("div", undefined, "bars");
    for (const series of [p, c]) {
      const bar = el("div");
      bar.style.height = (series.daily[i] / max) * 100 + "%";
      bars.append(bar);
    }
    const value = (s) => (s.seen.has(i) ? money(s.daily[i]) : "Missing");
    day.title = label + " · Previous " + value(p) + " · Selected " + value(c);
    day.setAttribute("aria-label", day.title);
    day.tabIndex = 0;
    day.append(el("b", value(c).replace(/\.00$/, "")), bars, el("span", label));
    $("chart").append(day);
  }
  $("products").replaceChildren();
  for (const [product, amount] of ranked.slice(0, 4)) {
    const line = el("div", undefined, "flex"),
      track = el("div", undefined, "track"),
      fill = el("div");
    line.append(el("span", product), el("b", money(amount)));
    fill.style.width = (amount / (ranked[0][1] || 1)) * 100 + "%";
    track.append(fill);
    $("products").append(line, track);
  }
  brief = summary.join("\n");
  $("insights").textContent = summary.join(" ");
}
function error(e) {
  $("error").textContent = e.message + " Previous report retained.";
}
$("end").onchange = () => {
  try {
    draw(rows, Sales.date($("end").value), source);
  } catch (e) {
    $("end").value = last;
    error(e);
  }
  last = $("end").value;
};
$("upload").onclick = () => $("file").click();
$("file").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    if (file.size > 5000000) throw Error("Please use a CSV under 5 MB.");
    const data = Sales.parse(await file.text());
    draw(data, data.at(-1).date, file.name);
    last = $("end").value;
  } catch (err) {
    error(err);
  }
  e.target.value = "";
};
function download(filename, text) {
  const a = el("a");
  a.href = URL.createObjectURL(
    new Blob([text], { type: "text/plain;charset=utf-8" }),
  );
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
$("template").onclick = () => download("sample.csv", sample);
$("save").onclick = () => download("sales-" + last + ".txt", brief);
$("pdf").onclick = () => window.print();
draw(rows, rows.at(-1).date, source);
let last = $("end").value;
