const { test } = require("node:test");
const assert = require("node:assert/strict");
const Desk = require("./engine");
const predict = Desk.train(Desk.samples);
for (const [text, topic, lang] of [
  ["How long does delivery take to Rabat?", 0, 0],
  ["Comment retourner un article ?", 1, 1],
  ["واش نقدر نخلص عند التوصيل؟", 2, 2],
  ["Are you open on Sunday?", 3, 0],
  ["What is your loyalty program?", 4],
  ["My order is missing. Refund please", 4],
  ["Delivery time? I was charged twice.", 4],
  ["", 4],
  ["opening hours payment methods", 4],
])
  test(text || "empty", () => {
    const r = predict(text);
    assert.equal(r.topic, topic);
    if (lang !== undefined) assert.equal(r.lang, lang);
  });
