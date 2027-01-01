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

const channels = ["Instagram", "LinkedIn", "Facebook"];
const status = (r) =>
  r.closed
    ? "Completed"
    : +new Date(r.when) <= Date.now()
      ? "Due now"
      : "Scheduled";
function compose(r) {
  edit(
    r ? "Reschedule or edit" : "Plan a post",
    [
      ["channel", "Channel", channels, r?.channel || channels[0]],
      ["title", "Campaign", "text", r?.title],
      [
        "when",
        "Local date and time",
        "datetime-local",
        r?.when || offset(1) + "T10:00",
      ],
      ["caption", "Caption", "textarea", r?.caption, { maxLength: 2000 }],
    ],
    (data) => {
      const at = new Date(data.when);
      if (
        !Number.isFinite(+at) ||
        day(at) !== data.when.slice(0, 10) ||
        at.toTimeString().slice(0, 5) !== data.when.slice(11)
      )
        throw Error("Invalid local time.");
      if (+at <= Date.now()) throw Error("Select a future time.");
      if (
        records.some(
          (x) =>
            x !== r &&
            !x.closed &&
            x.channel === data.channel &&
            x.when === data.when,
        )
      )
        throw Error("That channel already has a post at this time.");
      const id = r?.id || crypto.randomUUID();
      commit(
        [...records.filter((x) => x !== r), { ...data, id, closed: false }],
        id,
        true,
      );
    },
    "Schedule post",
  );
}
$("new").onclick = () => compose();
function show(r) {
  detail.append(
    badge(status(r), status(r) === "Due now"),
    node("h2", r.title),
    node("p", r.channel + " · " + r.when.replace("T", " ")),
    node("div", r.caption, "box"),
  );
  const btn = button("Copy caption", async () => {
    try {
      await navigator.clipboard.writeText(r.caption);
      notice("Caption copied");
    } catch {
      download("caption.txt", r.caption);
    }
  });
  detail.append(
    actions(
      btn,
      button("Edit", () => compose(r)),
      button(
        r.closed ? "Reopen" : "Mark complete",
        () => update(r, { closed: !r.closed }),
        "primary",
      ),
    ),
  );
  detail.append(
    button("Remove post", () => {
      if (confirm("Remove this post from the planner?"))
        commit(records.filter((x) => x !== r));
    }),
  );
}
function render() {
  const count = (s) => records.filter((r) => status(r) === s).length;
  metrics({
    "Due now": count("Due now"),
    Scheduled: count("Scheduled"),
    Completed: count("Completed"),
  });
  const sorted = records
    .filter(
      (r) => !$("filter").selectedIndex || status(r) === $("filter").value,
    )
    .sort(
      (a, b) =>
        Number(a.closed) - Number(b.closed) || a.when.localeCompare(b.when),
    );
  list(
    sorted,
    (r) => [
      r.title,
      r.channel + " · " + r.when.replace("T", " "),
      badge(status(r), status(r) === "Due now"),
    ],
    show,
  );
}
const stamp = (d) =>
  new Date(d).toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
const escapeText = (s) =>
  s.replace(/[\\,;]/g, (c) => "\\" + c).replace(/\r?\n/g, "\\n");
function fold(s) {
  let bytes = 0,
    out = "";
  for (const c of s) {
    const n = new TextEncoder().encode(c).length;
    if (bytes + n > 74) {
      out += "\r\n ";
      bytes = 1;
    }
    out += c;
    bytes += n;
  }
  return out;
}
$("export").onclick = () => {
  const pending = records.filter((r) => status(r) === "Scheduled");
  if (!pending.length) return notice("Schedule a future post first.");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//SocialFlow//EN"];
  for (const r of pending)
    lines.push(
      "BEGIN:VEVENT",
      "UID:" + r.id + "@socialflow.local",
      "DTSTAMP:" + stamp(Date.now()),
      "DTSTART:" + stamp(r.when),
      "DTEND:" + stamp(+new Date(r.when) + 900000),
      "SUMMARY:" + escapeText(r.channel + " · " + r.title),
      "DESCRIPTION:" + escapeText(r.caption),
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      "TRIGGER:-PT15M",
      "DESCRIPTION:Prepare post",
      "END:VALARM",
      "END:VEVENT",
    );
  download(
    "content.ics",
    [...lines, "END:VCALENDAR", ""].map(fold).join("\r\n"),
    "text/calendar",
  );
};
load(
  [
    [
      "Morning roast reveal",
      "Instagram",
      -1,
      "Meet the new Atlas blend. Dark chocolate, toasted almonds and a bright orange finish. Which brew would you try first?",
    ],
    [
      "Behind the counter",
      "LinkedIn",
      1,
      "Our team spent three weeks testing a small change in grind size. Here is what we learned about consistency.",
    ],
    [
      "Friday tasting",
      "Facebook",
      2,
      "Join us for a tasting this Friday at the studio. Bring a friend and try three brewing methods.",
    ],
    [
      "Cold brew tutorial",
      "Instagram",
      3,
      "Save this recipe for the weekend. Start with coarse grounds and cold water.",
    ],
    [
      "Meet our roaster",
      "LinkedIn",
      -3,
      "A conversation with the team behind every batch.",
    ],
  ].map(([title, channel, d, caption], i) => ({
    id: crypto.randomUUID(),
    title,
    channel,
    caption,
    when: offset(d) + "T10:00",
    closed: i === 4,
  })),
  ["All posts", "Scheduled", "Due now", "Completed"],
);
setInterval(() => {
  if (!modal.open) render();
}, 30000);
