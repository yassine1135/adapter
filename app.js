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

let prefs = { skills: "Python, n8n, API, SQL", budget: 200 };
try {
  prefs = JSON.parse(localStorage.getItem("radar.preferences")) || prefs;
} catch {}
function rank(r) {
  const terms = [
    ...new Set(
      prefs.skills
        .toLowerCase()
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
    ),
  ];
  const keys = r.skills
    .toLowerCase()
    .split(",")
    .map((t) => t.trim());
  const matches = terms.filter((t) => keys.includes(t));
  const score =
    Math.round((80 * matches.length) / terms.length) +
    (r.budget !== null && r.budget >= prefs.budget ? 20 : 0);
  return { matches, score };
}
function valid(r) {
  if (
    !["title", "company", "skills"].every(
      (k) => typeof r?.[k] === "string" && r[k].trim() && r[k].length <= 150,
    ) ||
    (r.budget !== null && !Number.isSafeInteger(r.budget)) ||
    r.budget < 0 ||
    r.budget > 10000000 ||
    !r.skills.split(",").some((t) => t.trim())
  )
    throw Error(
      "Use a job title, company, comma-separated skills and a whole USD budget.",
    );
}
function add(batch) {
  if (!Array.isArray(batch) || !batch.length || batch.length > 500)
    throw Error("Provide a JSON array of 1–500 jobs.");
  const key = (r) =>
    JSON.stringify([
      r.company.trim().toLowerCase(),
      r.title.trim().toLowerCase(),
    ]);
  const known = new Set(records.map(key)),
    fresh = [];
  for (const r of batch) {
    valid(r);
    if (known.has(key(r))) continue;
    known.add(key(r));
    fresh.push({
      title: r.title.trim(),
      company: r.company.trim(),
      skills: r.skills,
      budget: r.budget,
      url:
        typeof r.url === "string" && /^https?:\/\//i.test(r.url) ? r.url : "",
      id: crypto.randomUUID(),
      stage: "New",
    });
  }
  if (!fresh.length) throw Error("Already tracked. No duplicates added.");
  commit([...fresh, ...records], fresh[0].id, true);
  notice(
    fresh.length + " added · " + (batch.length - fresh.length) + " duplicates",
  );
}
$("new").onclick = () =>
  edit(
    "Track opportunity",
    [
      ["title", "Job title", "text"],
      ["company", "Company", "text"],
      ["skills", "Skills, separated by commas", "text"],
      [
        "budget",
        "Fixed budget · USD",
        "number",
        300,
        { min: 0, max: 10000000 },
      ],
    ],
    (d) => add([{ ...d, budget: +d.budget }]),
  );
const tools = node("div", "", "actions");
const file = Object.assign(node("input"), {
  type: "file",
  accept: ".json,.rss,.xml",
  hidden: true,
});
file.onchange = async () => {
  const f = file.files[0];
  if (!f) return;
  try {
    if (f.size > 1000000) throw Error("Maximum file size is 1 MB.");
    const raw = await f.text();
    add(raw.trim().startsWith("<") ? readRSS(raw) : JSON.parse(raw));
  } catch (e) {
    notice(e.message);
  } finally {
    file.value = "";
  }
};
const configure = () =>
  edit(
    "Matching preferences",
    [
      ["skills", "Target skills, separated by commas", "text", prefs.skills],
      [
        "budget",
        "Minimum budget · USD",
        "number",
        prefs.budget,
        { min: 0, max: 10000000 },
      ],
    ],
    (d) => {
      if (!d.skills.split(",").some((t) => t.trim()))
        throw Error("Enter at least one skill.");
      const changed = { skills: d.skills, budget: +d.budget };
      localStorage.setItem("radar.preferences", JSON.stringify(changed));
      prefs = changed;
      selected = null;
      render();
    },
  );
tools.append(
  button("Preferences", configure),
  button("Import JSON / RSS", () => file.click()),
  file,
);
$("metrics").after(tools);
function show(r) {
  const { matches, score } = rank(r);
  detail.append(
    badge(score + " / 100 fit"),
    node("h2", r.title),
    node(
      "p",
      r.company +
        " · " +
        (r.budget === null ? "Budget unknown" : "$" + r.budget + " USD"),
    ),
    node("h3", "Required skills"),
    node("p", r.skills),
    node(
      "div",
      "Matched: " +
        (matches.join(", ") || "none") +
        "\nBudget " +
        (r.budget === null
          ? "unknown · target"
          : r.budget >= prefs.budget
            ? "meets"
            : "below") +
        " $" +
        prefs.budget +
        " target.",
      "box",
    ),
  );
  if (r.url)
    detail.append(
      Object.assign(node("a", "View original listing ↗"), {
        href: r.url,
        target: "_blank",
        rel: "noopener noreferrer",
      }),
    );
  const select = node("select");
  for (const stage of ["New", "Saved", "Applied", "Interview", "Closed"])
    select.add(new Option(stage, stage));
  select.value = r.stage;
  select.onchange = () => update(r, { stage: select.value });
  const label = node("label", "Application status");
  label.append(select);
  detail.append(label);
  detail.append(
    button("Remove from tracker", () => {
      if (confirm("Remove opportunity?"))
        commit(records.filter((x) => x !== r));
    }),
  );
}
function render() {
  const sorted = records
    .filter((r) => !$("filter").selectedIndex || r.stage === $("filter").value)
    .sort((a, b) => rank(b).score - rank(a).score);
  metrics({
    "Tracked jobs": records.length,
    "New · 80+ fit": records.filter(
      (r) => r.stage === "New" && rank(r).score >= 80,
    ).length,
    Interviews: records.filter((r) => r.stage === "Interview").length,
  });
  list(
    sorted,
    (r) => [
      r.title,
      r.company +
        " · " +
        (r.budget === null ? "Budget unknown" : "$" + r.budget) +
        " · " +
        r.stage,
      badge(rank(r).score + " / 100"),
    ],
    show,
  );
}
$("export").onclick = () =>
  download("jobs.json", JSON.stringify(records, null, 2), "application/json");
load(
  [
    [
      "Automate a lead pipeline",
      "Olive Studio",
      "Python, SQL, API, n8n",
      650,
      "New",
    ],
    ["Invoice workflow", "Cloud Atlas", "Python, API, n8n", 420, "Saved"],
    ["CRM migration", "Nord Agency", "SQL, Python, API", 550, "New"],
    ["Analytics dashboard", "Paper Labs", "SQL, Power BI", 300, "Interview"],
    ["WordPress redesign", "Riad Creative", "PHP, WordPress", 180, "New"],
  ].map(([title, company, skills, budget, stage]) => ({
    title,
    company,
    skills,
    budget,
    stage,
    id: crypto.randomUUID(),
  })),
  ["All jobs", "New", "Saved", "Applied", "Interview", "Closed"],
);
function readRSS(xml) {
  if (/<!DOCTYPE/i.test(xml))
    throw Error("Please use an RSS file without a DOCTYPE.");
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.querySelector("parsererror")) throw Error("Invalid XML");
  const items = [...doc.querySelectorAll("item")];
  if (!items.length) throw Error("No RSS 2.0 items found.");
  return items.map((item) => {
    const text = (tag) => item.querySelector(tag)?.textContent.trim();
    const categories = [...item.querySelectorAll("category")]
      .map((c) => c.textContent.trim())
      .filter(Boolean);
    return {
      title: text("title"),
      company:
        text("author") ||
        doc.querySelector("channel > title")?.textContent.trim() ||
        "RSS feed",
      skills: categories.join(", ") || "Unspecified",
      budget: null,
      url: text("link"),
    };
  });
}
