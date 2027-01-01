import { parse, order } from "./engine.js";
const $ = (id) => document.getElementById(id);
const node = (tag, text, cls = "") =>
  Object.assign(document.createElement(tag), {
    textContent: text,
    className: cls,
  });
const messages = [];
let selected,
  filter = "All mail";
function render() {
  const items = order(messages);
  const groups = {
    "All mail": items,
    "High priority": items.filter((m) => m.level === "High" && !m.done),
    Reviewed: items.filter((m) => m.done),
  };
  for (const m of items) (groups[m.category] ??= []).push(m);
  for (const id of ["filters", "topics"]) $(id).replaceChildren();
  Object.entries(groups).forEach(([label, group], i) => {
    const button = node("button", label, filter === label ? "active" : "");
    button.append(node("small", group.length));
    button.onclick = () => {
      filter = label;
      selected = null;
      render();
    };
    $(i < 3 ? "filters" : "topics").append(button);
  });
  const query = $("search").value.toLowerCase().trim();
  const visible = groups[filter].filter((m) =>
    [m.sender, m.address, m.subject, m.body]
      .join(" ")
      .toLowerCase()
      .includes(query),
  );
  if (!visible.includes(selected)) selected = visible[0];
  $("list").replaceChildren();
  for (const m of visible) {
    const btn = node("button", "", selected === m ? "active" : "");
    const row = node("div", "", "row");
    row.append(
      node("b", m.sender),
      node(
        "span",
        m.done ? "Reviewed" : m.level,
        "badge " + (m.done ? "Low" : m.level),
      ),
    );
    btn.append(
      row,
      node("div", m.subject, "clip"),
      node("small", m.category + " · " + m.body, "clip"),
    );
    btn.onclick = () => {
      selected = m;
      render();
    };
    $("list").append(btn);
  }
  $("reader").hidden = !selected;
  if (!selected) {
    $("list").append(node("blockquote", "No matching mail."));
    return;
  }
  const m = selected;
  for (const key of ["subject", "sender", "body", "address"])
    $(key).textContent = m[key];
  $("tag").className = "badge " + m.level;
  $("tag").textContent = m.level + " · " + m.category;
  $("rule").textContent = m.reason + " / " + m.signal;
  $("done").textContent = m.done ? "Reopen" : "Mark reviewed ✓";
  $("lang").value = m.lang;
  $("draft").value = m.drafts[m.lang];
  sync();
}
function sync() {
  $("copy").textContent = "Copy draft";
  $("copy").disabled = $("download").disabled = !$("draft").value.trim();
}
$("draft").oninput = (e) => {
  selected.drafts[selected.lang] = e.target.value;
  sync();
};
$("lang").onchange = (e) => {
  selected.lang = e.target.value;
  render();
};
$("search").oninput = render;
$("done").onclick = () => {
  selected.done = !selected.done;
  render();
};
$("copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText($("draft").value);
    $("copy").textContent = "Copied ✓";
  } catch {
    $("draft").select();
    $("copy").textContent = "Ctrl+C / Cmd+C";
  }
};
$("download").onclick = () => {
  const a = node("a", "");
  a.href = URL.createObjectURL(
    new Blob(["Re: " + selected.subject + "\n\n" + $("draft").value], {
      type: "text/plain;charset=utf-8",
    }),
  );
  a.download = "reply.txt";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$("import").onclick = () => $("files").click();
$("files").onchange = async (e) => {
  const files = [...e.target.files];
  e.target.value = "";
  if (!files.length) return;
  if (files.length > 25 || files.reduce((s, f) => s + f.size, 0) > 10000000) {
    $("info").textContent = "Import at most 25 files and 10 MB per batch.";
    return;
  }
  let duplicates = 0,
    first,
    added = 0;
  const rejected = [];
  for (const f of files) {
    try {
      if (f.size > 2000000 || !f.name.toLowerCase().endsWith(".eml"))
        throw Error("Expected .eml up to 2 MB");
      const m = await parse(await f.arrayBuffer());
      if (messages.some((x) => x.id === m.id)) {
        duplicates++;
        continue;
      }
      messages.push(m);
      first ??= m;
      added++;
    } catch (error) {
      rejected.push(f.name + " — " + error.message);
    }
  }
  if (first) {
    selected = first;
    filter = "All mail";
    $("search").value = "";
  }
  $("info").textContent = [
    added + " imported",
    duplicates + " duplicates",
    ...rejected,
  ].join(" · ");
  render();
};
async function seed() {
  for (const [sender, subject, body] of [
    [
      "Maya Chen",
      "Checkout outage on mobile",
      "Hello, our mobile checkout stopped working this morning. Customers see an error after tapping Pay. Could you investigate today?",
    ],
    [
      "Adam Bell",
      "Invoice INV-204 is overdue",
      "Could you check the payment status for our April invoice?",
    ],
    [
      "Lina Benali",
      "Demande de devis",
      "Bonjour, pouvez-vous proposer un devis pour notre site vitrine ?",
    ],
    [
      "Noah Patel",
      "Reschedule our design meeting",
      "Is Thursday afternoon possible for the review?",
    ],
    [
      "Sarah Reed",
      "Project notes",
      "Here are my notes from the team workshop.",
    ],
    [
      "Studio Weekly",
      "Design digest",
      "This week in typography. Unsubscribe here.",
    ],
  ]) {
    messages.push(
      await parse(
        "From: " +
          sender +
          " <" +
          sender.split(" ")[0].toLowerCase() +
          "@example.com>\r\nSubject: " +
          subject +
          "\r\nContent-Type: text/plain; charset=utf-8\r\n\r\n" +
          body,
      ),
    );
  }
  render();
}
seed();
