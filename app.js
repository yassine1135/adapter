const $ = (id) => document.getElementById(id);
const classify = Desk.train(Desk.samples);
let answers = structuredClone(Desk.answers);
try {
  answers = JSON.parse(localStorage.getItem("replydesk.v1")) || answers;
} catch {}
function ticket(name, text) {
  const result = classify(text);
  return { name, text, result, lang: result.lang, edits: {}, done: false };
}
const messages = [
  ticket("Maya Collins", "Hello, how long does delivery take to Marrakech?"),
  ticket("Nora Amrani", "Mon colis est perdu. Je souhaite un remboursement."),
  ticket("Youssef Ali", "واش نقدر نخلص عند التوصيل؟"),
  ticket("Camille Martin", "Comment retourner un article ?"),
  ticket("Alex Lee", "Do you have a loyalty program?"),
];
let current = messages[0],
  filter = 0;
function element(tag, text, cls) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
function languages(select) {
  Desk.languages.forEach((l, i) => select.add(new Option(l, i)));
}
languages($("language"));
function badge(m) {
  return element(
    "span",
    m.done ? "Reviewed" : Desk.topics[m.result.topic],
    "tag " + (m.done ? "done" : m.result.topic === 4 ? "review" : ""),
  );
}
function render() {
  const review = messages.filter((m) => !m.done && m.result.topic === 4);
  const done = messages.filter((m) => m.done);
  const list = [messages, review, done][filter];
  if (!list.includes(current)) current = list[0];
  $("filters").replaceChildren();
  ["All", "Review", "Done"].forEach((title, i) => {
    const btn = element(
      "button",
      title + " " + [messages, review, done][i].length,
      filter === i ? "active" : "",
    );
    btn.onclick = () => {
      filter = i;
      render();
    };
    $("filters").append(btn);
  });
  $("inbox").replaceChildren();
  for (const m of list) {
    const btn = element("button", "", current === m ? "selected" : "");
    const person = element("div", "", "person");
    person.append(
      element(
        "span",
        m.name
          .split(/\s+/)
          .slice(0, 2)
          .map((w) => w[0])
          .join("")
          .toUpperCase(),
        "avatar",
      ),
      element("b", m.name),
      badge(m),
    );
    const preview = element("div", m.text, "preview");
    preview.dir = "auto";
    btn.append(person, preview);
    btn.onclick = () => {
      current = m;
      render();
    };
    $("inbox").append(btn);
  }
  $("work").hidden = !current;
  if (!current) {
    $("inbox").append(element("blockquote", "No messages in this view."));
    return;
  }
  const r = current.result;
  $("sender").textContent = current.name;
  $("category").replaceChildren(badge(current));
  $("question").textContent = current.text;
  $("reason").textContent = "✦ " + r.reason;
  $("score").textContent = r.score + "% similarity";
  $("meter").firstElementChild.style.width = r.score + "%";
  $("source").textContent =
    r.topic === 4
      ? "Manual review required. No answer selected."
      : "Source: " +
        Desk.topics[r.topic] +
        " FAQ · Closest example: “" +
        r.match +
        "”";
  $("language").value = current.lang;
  $("draft").value =
    current.edits[current.lang] ?? answers[r.topic]?.[current.lang] ?? "";
  $("draft").readOnly = current.done;
  $("resolve").textContent = current.done ? "Reopen" : "Mark reviewed ✓";
  $("copy").textContent = "Copy reply";
  $("copy").disabled = !$("draft").value.trim();
}
$("language").onchange = (e) => {
  current.lang = +e.target.value;
  render();
};
$("draft").oninput = (e) => {
  current.edits[current.lang] = e.target.value;
  $("copy").disabled = !e.target.value.trim();
  $("copy").textContent = "Copy reply";
};
$("resolve").onclick = () => {
  current.done = !current.done;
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
const dialog = document.querySelector("dialog");
$("close").onclick = () => dialog.close();
function open(title, action, submit) {
  $("title").textContent = title;
  $("fields").replaceChildren();
  $("submit").textContent = action;
  $("error").textContent = "";
  $("editor").onsubmit = (e) => {
    e.preventDefault();
    try {
      submit();
      dialog.close();
      render();
    } catch (err) {
      $("error").textContent = err.message;
    }
  };
  dialog.showModal();
}
function field(title, tag) {
  const label = element("label", title);
  const input = element(tag, "");
  input.dir = "auto";
  input.required = true;
  label.append(input);
  $("fields").append(label);
  return input;
}
$("add").onclick = () => {
  open("Customer message", "Analyze message", () => {
    if (!name.value.trim() || !text.value.trim())
      throw Error("Enter both fields.");
    current = ticket(name.value.trim(), text.value.trim());
    messages.unshift(current);
    filter = 0;
    $("inbox").scrollTop = 0;
  });
  const name = field("Customer name", "input"),
    text = field("Message", "textarea");
  text.rows = 5;
  text.maxLength = 2000;
  name.maxLength = 60;
  name.focus();
};
$("settings").onclick = () => {
  open("Store knowledge", "Save FAQ", () => {
    if (!text.value.trim()) throw Error("Enter an answer.");
    const updated = structuredClone(answers);
    updated[topic.value][lang.value] = text.value.trim();
    try {
      localStorage.setItem("replydesk.v1", JSON.stringify(updated));
    } catch {
      throw Error("Enable browser storage to save edits.");
    }
    answers = updated;
  });
  const topic = field("Topic", "select"),
    lang = field("Language", "select"),
    text = field("Approved reply", "textarea");
  Desk.topics.slice(0, 4).forEach((t, i) => topic.add(new Option(t, i)));
  languages(lang);
  text.rows = 6;
  text.maxLength = 1500;
  function load() {
    text.value = answers[topic.value][lang.value];
  }
  topic.onchange = lang.onchange = load;
  load();
  $("fields").append(
    element(
      "small",
      "Save one language at a time. Manually edited drafts keep their text.",
    ),
  );
};
render();
