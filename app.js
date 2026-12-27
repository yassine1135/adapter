const $ = (id) => document.getElementById(id);
const key = "stockalert.v1";
const sample = [
  ["BN-101", "Atlas espresso", "Atlas Roasters", 8, 10, 40],
  ["BN-102", "House blend", "Atlas Roasters", 32, 10, 50],
  ["ML-201", "Oat milk", "Rif Foods", 0, 8, 24],
  ["BN-103", "Decaf roast", "Atlas Roasters", 4, 6, 20],
  ["ML-202", "Almond milk", "Rif Foods", 18, 5, 25],
  ["PK-301", "Paper cups", "Casa Pack", 120, 50, 200],
].map(([sku, name, supplier, stock, min, target]) => ({
  sku,
  name,
  supplier,
  stock,
  min,
  target,
}));
let state = { products: sample, log: [] };
try {
  state = JSON.parse(localStorage.getItem(key)) || state;
} catch {
  alert("Local data unavailable. Showing sample inventory.");
}
const modal = document.querySelector("dialog");
function node(tag, text, cls) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (cls) el.className = cls;
  return el;
}
let timer;
function notice(text) {
  $("notice").textContent = text;
  clearTimeout(timer);
  timer = setTimeout(() => ($("notice").textContent = ""), 3500);
}
function commit(products, event) {
  const next = {
    products,
    log: [{ time: new Date().toISOString(), event }, ...state.log].slice(
      0,
      200,
    ),
  };
  try {
    localStorage.setItem(key, JSON.stringify(next));
  } catch {
    throw Error("Storage unavailable. Change was not saved.");
  }
  state = next;
  render();
  notice(event);
}
function openDialog(title, submit) {
  $("title").textContent = title;
  $("error").textContent = "";
  $("fields").replaceChildren();
  $("save").hidden = !submit;
  $("save").textContent = "Save";
  document.querySelector("form").onsubmit = async (e) => {
    e.preventDefault();
    try {
      if (submit) {
        await submit(Object.fromEntries(new FormData(e.currentTarget)));
        modal.close();
      }
    } catch (err) {
      $("error").textContent = err.message;
    }
  };
  modal.showModal();
}
$("close").onclick = () => modal.close();
function input(name, title, value) {
  const label = node("label", title);
  const field = node("input");
  field.required = true;
  field.name = name;
  if (value !== undefined) {
    field.type = "number";
    field.min = name === "qty" ? 1 : 0;
    field.max = 1000000;
    field.value = value;
  } else field.maxLength = name === "sku" ? 24 : 60;
  label.append(field);
  $("fields").append(label);
}
$("new").onclick = () => {
  openDialog("Add product", (data) => {
    const products = Inventory.add(state.products, {
      ...data,
      stock: +data.stock,
      min: +data.min,
      target: +data.target,
    });
    commit(
      products,
      "Added " + products.at(-1).sku + " · " + data.stock + " units",
    );
    $("search").value = "";
    $("filter").selectedIndex = 0;
    render();
  });
  input("name", "Product name");
  input("sku", "SKU · letters, digits, dash or underscore");
  input("supplier", "Supplier");
  input("stock", "On hand", 0);
  input("min", "Alert at or below", 5);
  input("target", "Restock to", 20);
};
$("activity").onclick = () => {
  openDialog("Activity log");
  if (!state.log.length) $("fields").textContent = "No changes yet.";
  for (const entry of state.log) {
    const item = node("article", entry.event);
    item.append(node("p", new Date(entry.time).toLocaleString()));
    $("fields").append(item);
  }
};
function change(p, sign) {
  openDialog(sign === 1 ? "Receive stock" : "Record sale", (data) => {
    const delta = sign * Number(data.qty);
    const products = Inventory.move(state.products, p.sku, delta);
    const updated = products.find((a) => a.sku === p.sku);
    commit(
      products,
      p.sku +
        " · " +
        (delta > 0 ? "+" : "") +
        delta +
        " → " +
        updated.stock +
        " · " +
        Inventory.status(updated),
    );
  });
  $("fields").append(node("p", p.name + " · " + p.stock + " available"));
  input("qty", "Quantity", 1);
}
function product(p) {
  const row = node("div", undefined, "row");
  const name = node("div", p.name);
  name.append(node("small", p.sku));
  const info = node("div", undefined, "product");
  const color = p.sku.startsWith("BN")
    ? "#aa6040"
    : p.sku.startsWith("ML")
      ? "#5186a9"
      : "#728744";
  info.innerHTML =
    '<svg width="42" height="46" viewBox="0 0 42 46"><rect width="42" height="46" rx="9" fill="' +
    color +
    '" opacity=".13"/><path d="M12 8h18l-1 6 3 22H10l3-22z" fill="' +
    color +
    '"/><path d="M13 12h16M12 33h18" stroke="white"/><ellipse cx="21" cy="23" rx="4" ry="6" fill="#fff7db" transform="rotate(35 21 23)"/></svg>';
  info.append(name);
  const qty = node("div", p.stock + " / " + p.target);
  const bar = node("meter");
  bar.max = p.target;
  bar.value = Math.min(p.stock, p.target);
  bar.low = p.min + 0.5;
  bar.optimum = p.target;
  qty.append(bar);
  const status = Inventory.status(p);
  const badge = node(
    "span",
    status,
    "badge " + status.split(" ")[0].toLowerCase(),
  );
  const buttons = node("div", undefined, "adjust");
  for (const sign of [-1, 1]) {
    const btn = node("button", sign === 1 ? "+" : "−");
    btn.title = (sign === 1 ? "Receive " : "Sell ") + p.name;
    btn.setAttribute("aria-label", btn.title);
    btn.onclick = () => change(p, sign);
    buttons.append(btn);
  }
  row.append(info, qty, badge, buttons);
  return row;
}
function render() {
  const items = state.products;
  const orders = Inventory.orders(items);
  $("metrics").replaceChildren();
  for (const [label, n] of [
    ["Total products", items.length],
    ["Units on hand", items.reduce((s, p) => s + p.stock, 0)],
    [
      "Low stock",
      items.filter((p) => Inventory.status(p) === "Low stock").length,
    ],
    ["Out of stock", items.filter((p) => !p.stock).length],
  ]) {
    const card = node("div", label);
    card.append(node("b", n));
    $("metrics").append(card);
  }
  const visible = items.filter(
    (p) =>
      (p.name + " " + p.sku)
        .toLowerCase()
        .includes($("search").value.trim().toLowerCase()) &&
      (!$("filter").selectedIndex || Inventory.status(p) === $("filter").value),
  );
  $("list").replaceChildren(...visible.map(product));
  if (!visible.length)
    $("list").append(node("article", "No matching products."));
  $("orders").replaceChildren();
  const units = [...orders.values()].flat().reduce((n, p) => n + p.need, 0);
  $("queue").textContent = orders.size
    ? units + " units to replenish · " + orders.size + " supplier(s)"
    : "All products are above their thresholds.";
  for (const [supplier, group] of orders) {
    const box = node("article");
    box.append(node("h3", supplier));
    for (const p of group) box.append(node("p", p.name + " × " + p.need));
    const btn = node("button", "Review order →");
    btn.onclick = () => {
      const message = node("textarea");
      message.readOnly = true;
      message.value = [
        "Hello " + supplier + ",",
        "",
        "Please confirm availability, price and delivery date for:",
        ...group.map((p) => p.need + " × " + p.name + " (" + p.sku + ")"),
        "",
        "Thank you.",
      ].join("\n");
      openDialog("Reorder draft", async () => {
        try {
          await navigator.clipboard.writeText(message.value);
          notice("Draft copied");
        } catch {
          message.select();
          throw Error("Copy the selected text manually.");
        }
      });
      $("save").textContent = "Copy draft";
      $("fields").append(message);
    };
    box.append(btn);
    $("orders").append(box);
  }
}
$("export").onclick = () => {
  const rows = [
    [
      "SKU",
      "Product",
      "Supplier",
      "Stock",
      "Threshold",
      "Target",
      "Order quantity",
    ],
    ...state.products.map((p) => [
      p.sku,
      p.name,
      p.supplier,
      p.stock,
      p.min,
      p.target,
      p.stock <= p.min ? p.target - p.stock : 0,
    ]),
  ];
  const escape = (v) =>
    '"' +
    String(v)
      .replace(/^\s*[=+@-]/, "'$&")
      .replaceAll('"', '""') +
    '"';
  const url = URL.createObjectURL(
    new Blob(
      ["\ufeff" + rows.map((r) => r.map(escape).join(",")).join("\r\n")],
      { type: "text/csv;charset=utf-8" },
    ),
  );
  const link = node("a");
  link.href = url;
  link.download = "stockalert.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
$("search").oninput = render;
$("filter").onchange = render;
render();
