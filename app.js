const $ = (id) => document.getElementById(id);
const node = (tag, text = "", cls = "") =>
  Object.assign(document.createElement(tag), {
    textContent: text,
    className: cls,
  });
const button = (text, fn, cls = "") =>
  Object.assign(node("button", text, cls), { onclick: fn });
const actions = (...children) => {
  const row = node("div", "", "actions");
  row.append(...children);
  return row;
};
const badge = (text, hot = false) =>
  node("span", text, hot ? "badge hot" : "badge");
const detail = $("detail");
const modal = document.querySelector("dialog");
let selected, records, timeout;
function notice(text) {
  document.querySelector("output").textContent = text;
  clearTimeout(timeout);
  timeout = setTimeout(
    () => (document.querySelector("output").textContent = ""),
    3600,
  );
}
function load(seed, filters) {
  try {
    records = JSON.parse(localStorage.getItem(document.title)) ?? seed;
  } catch {
    records = seed;
    notice("Storage unavailable");
  }
  for (const filter of filters) $("filter").add(new Option(filter, filter));
  $("search").oninput = $("filter").onchange = render;
  render();
}
function commit(next, id, reset = false) {
  try {
    localStorage.setItem(document.title, JSON.stringify(next));
  } catch {
    throw Error("Storage unavailable. Changes were not saved.");
  }
  records = next;
  selected = id;
  if (reset) {
    $("search").value = "";
    $("filter").selectedIndex = 0;
  }
  render();
}
function update(record, changes) {
  try {
    commit(
      records.map((r) => (r === record ? { ...r, ...changes } : r)),
      record.id,
    );
  } catch (e) {
    notice(e.message);
  }
}
function metrics(values) {
  $("metrics").replaceChildren(
    ...Object.entries(values).map(([label, value]) => {
      const box = node("div", label);
      box.append(node("b", value));
      return box;
    }),
  );
}
function list(items, describe, display) {
  const q = $("search").value.trim().toLowerCase();
  const visible = items.filter((r) =>
    Object.values(r).join(" ").toLowerCase().includes(q),
  );
  const active = visible.find((r) => r.id === selected) || visible[0];
  $("list").replaceChildren();
  for (const r of visible) {
    const [title, subtitle, tag] = describe(r);
    const btn = button(
      "",
      () => {
        selected = r.id;
        render();
        if (innerWidth < 901) detail.scrollIntoView({ behavior: "smooth" });
      },
      r === active ? "item active" : "item",
    );
    const line = node("div", "", "line");
    line.append(node("b", title), tag);
    btn.append(line, node("div", subtitle, "muted"));
    $("list").append(btn);
  }
  detail.replaceChildren();
  if (active) display(active);
  else {
    $("list").append(node("blockquote", "No matches in this view."));
    detail.append(node("p", "Change the filters or add a new entry."));
  }
}
$("close").onclick = () => modal.close();
function edit(title, fields, save, action = "Save") {
  $("formTitle").textContent = title;
  $("save").textContent = action;
  $("fields").replaceChildren();
  $("error").textContent = "";
  for (const [key, label, type, value, props] of fields) {
    const wrap = node("label", label);
    const input = node(
      Array.isArray(type)
        ? "select"
        : type === "textarea"
          ? "textarea"
          : "input",
    );
    if (Array.isArray(type)) type.forEach((x) => input.add(new Option(x, x)));
    else if (type === "textarea") input.rows = 5;
    else input.type = type;
    Object.assign(input, {
      name: key,
      required: true,
      value: value ?? "",
      maxLength: 150,
      ...props,
    });
    wrap.append(input);
    $("fields").append(wrap);
  }
  document.querySelector("form").onsubmit = (e) => {
    e.preventDefault();
    try {
      const data = Object.fromEntries(new FormData(e.currentTarget));
      for (const k in data) {
        data[k] = data[k].trim();
        if (!data[k]) throw Error("Complete all fields.");
      }
      save(data);
      modal.close();
    } catch (err) {
      $("error").textContent = err.message;
    }
  };
  modal.showModal();
}
function download(name, body, type = "text/plain") {
  const a = node("a");
  a.href = URL.createObjectURL(new Blob([body], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
function day(d = new Date()) {
  return d.toLocaleDateString("sv-SE");
}
function offset(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return day(d);
}

const stages = ["Lead", "Active", "Invoiced", "Paid"];
const money = (n) =>
  (n / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }) + " MAD";
const status = (r) =>
  r.stage === "Invoiced" && r.due < day() ? "Overdue" : r.stage;
function project(r) {
  edit(
    r ? "Edit project" : "New project",
    [
      ["client", "Client", "text", r?.client],
      ["title", "Service", "text", r?.title],
      [
        "amount",
        "Agreed total · MAD",
        "number",
        r ? r.amount / 100 : "",
        { min: 0.01, step: 0.01, max: 99999999 },
      ],
      ["deadline", "Delivery date", "date", r?.deadline || offset(14)],
    ],
    (d) => {
      const id = r?.id || crypto.randomUUID();
      const item = {
        ...r,
        ...d,
        amount: Math.round(+d.amount * 100),
        id,
        stage: r?.stage || "Lead",
      };
      commit(
        r ? records.map((x) => (x === r ? item : x)) : [item, ...records],
        id,
        true,
      );
    },
  );
}
$("new").onclick = () => project();
function invoice(r) {
  edit(
    "Record delivery & invoice",
    [["due", "Payment due", "date", offset(14), { min: day() }]],
    (d) => {
      const count = records.filter((x) => x.ref).length + 1;
      const ref = "INV-" + String(count).padStart(4, "0");
      commit(
        records.map((x) =>
          x === r
            ? { ...x, stage: "Invoiced", ref, issued: day(), due: d.due }
            : x,
        ),
        r.id,
        true,
      );
    },
    "Create invoice",
  );
}
function message(r) {
  const start = "Hello " + r.client + ",\n\n";
  if (r.stage === "Lead")
    return (
      start +
      "Could you confirm the scope for " +
      r.title +
      " and your target delivery date?"
    );
  if (r.stage === "Active")
    return (
      start +
      "We are working on " +
      r.title +
      " with delivery planned for " +
      r.deadline +
      "."
    );
  if (r.stage === "Paid")
    return (
      start +
      "Thank you for the payment of " +
      money(r.amount) +
      " for " +
      r.ref +
      "."
    );
  if (status(r) === "Overdue")
    return (
      start +
      "Our records show " +
      r.ref +
      " for " +
      money(r.amount) +
      " was due on " +
      r.due +
      ". Could you confirm the payment date?"
    );
  return (
    start +
    "Invoice " +
    r.ref +
    " for " +
    r.title +
    " totals " +
    money(r.amount) +
    ". Payment is due on " +
    r.due +
    "."
  );
}
function show(r) {
  detail.append(
    badge(status(r), status(r) === "Overdue"),
    node("h2", r.client),
    node(
      "p",
      r.title +
        (r.deadline
          ? " · Delivery " + r.deadline
          : " · Edit to set fee and date"),
    ),
    node("h2", r.amount ? money(r.amount) : "Fee pending"),
  );
  const row = actions();
  if (r.stage === "Lead" && r.amount > 0)
    row.append(
      button("Start project", () => update(r, { stage: "Active" }), "primary"),
    );
  if (r.stage === "Active")
    row.append(button("Deliver & invoice", () => invoice(r), "primary"));
  if (!r.ref) row.append(button("Edit", () => project(r)));
  if (r.ref) {
    detail.append(
      node(
        "div",
        r.ref +
          " · Issued " +
          r.issued +
          "\nDue " +
          r.due +
          (r.paid ? " · Paid " + r.paid : ""),
        "box",
      ),
    );
    row.append(button("Print invoice", () => window.print()));
    if (r.paid)
      row.append(
        button("Undo payment", () =>
          update(r, { stage: "Invoiced", paid: null }),
        ),
      );
    else
      row.append(
        button(
          "Mark paid",
          () => update(r, { stage: "Paid", paid: day() }),
          "primary",
        ),
      );
  }
  const draft = node("textarea");
  draft.rows = 5;
  draft.value = message(r);
  draft.setAttribute("aria-label", "Client draft");
  const tools = node("div", "", "tools");
  tools.append(
    node("h3", "Client draft"),
    draft,
    button("Save draft TXT", () => download("message.txt", draft.value)),
  );
  detail.append(row, tools);
}
function render() {
  const sum = (stage) =>
    money(
      records
        .filter((r) => r.stage === stage)
        .reduce((n, r) => n + r.amount, 0),
    );
  metrics({
    "Active projects": records.filter((r) => r.stage === "Active").length,
    "Awaiting payment": sum("Invoiced"),
    Collected: sum("Paid"),
  });
  const shown = records.filter(
    (r) => !$("filter").selectedIndex || status(r) === $("filter").value,
  );
  list(
    shown,
    (r) => [
      r.client,
      r.title + " · " + (r.amount ? money(r.amount) : "Fee pending"),
      badge(status(r), status(r) === "Overdue"),
    ],
    show,
  );
}
$("export").onclick = () =>
  download("agency.json", JSON.stringify(records, null, 2), "application/json");
load(
  [
    {
      client: "Maison Safran",
      title: "Online store",
      amount: 850000,
      deadline: offset(-20),
      issued: offset(-20),
      due: offset(-6),
      ref: "INV-0002",
      stage: "Invoiced",
    },
    {
      client: "Atlas Studio",
      title: "Lead intake automation",
      amount: 420000,
      deadline: offset(6),
      stage: "Active",
    },
    {
      client: "Rif Ceramics",
      title: "Product catalog",
      amount: 650000,
      deadline: offset(12),
      stage: "Lead",
    },
    {
      client: "Medina Coffee",
      title: "Inventory dashboard",
      amount: 510000,
      deadline: offset(5),
      stage: "Active",
    },
    {
      client: "Palm Editions",
      title: "Landing page",
      amount: 390000,
      deadline: offset(-30),
      issued: offset(-30),
      due: offset(-16),
      ref: "INV-0001",
      stage: "Paid",
      paid: offset(-17),
    },
  ].map((r) => ({ ...r, id: crypto.randomUUID() })),
  ["All stages", ...stages, "Overdue"],
);
let lastDay = day();
setInterval(() => {
  if (lastDay !== day()) {
    lastDay = day();
    render();
  }
}, 30000);
const sourceFile = Object.assign(node("input"), {
  type: "file",
  accept: ".json",
  hidden: true,
});
$("metrics").after(
  actions(
    button("Import LeadFlow JSON", () => sourceFile.click()),
    sourceFile,
  ),
);
sourceFile.onchange = async () => {
  const f = sourceFile.files[0];
  if (!f) return;
  try {
    if (f.size > 1000000) throw Error("Maximum file size is 1 MB.");
    const leads = JSON.parse(await f.text());
    if (!Array.isArray(leads) || !leads.length || leads.length > 500)
      throw Error("Expected 1–500 leads.");
    const seen = new Set(records.map((r) => r.leadKey));
    const fresh = [];
    for (const l of leads) {
      if (
        !["name", "email", "service"].every(
          (k) =>
            typeof l?.[k] === "string" && l[k].trim() && l[k].length <= 120,
        )
      )
        throw Error("Expected LeadFlow name, email and service.");
      const leadKey = l.email.trim().toLowerCase();
      if (seen.has(leadKey)) continue;
      seen.add(leadKey);
      fresh.push({
        id: crypto.randomUUID(),
        leadKey,
        client: l.name.trim(),
        title: l.service.trim(),
        stage: "Lead",
        amount: 0,
        deadline: "",
      });
    }
    if (fresh.length) commit([...fresh, ...records], fresh[0].id, true);
    notice(
      fresh.length +
        " new leads · " +
        (leads.length - fresh.length) +
        " duplicates",
    );
  } catch (e) {
    notice(e.message);
  } finally {
    sourceFile.value = "";
  }
};
