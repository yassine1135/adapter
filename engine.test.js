import { test } from "node:test";
import assert from "node:assert/strict";
import { classify, parse, order } from "./engine.js";
import fs from "node:fs";
test("French sample", async () => {
  const m = await parse(fs.readFileSync("sample.eml"));
  assert.deepEqual([m.category, m.level, m.lang], ["Sales", "High", "fr"]);
  assert.match(m.drafts.fr, /Merci/);
});
test("no priority for non-urgent requests", () =>
  assert.equal(classify("Not urgent", "meeting").level, "Normal"));
test("marketing stays low", () =>
  assert.equal(classify("Urgent sale", "Unsubscribe").level, "Low"));
test("quoted urgency ignored", () =>
  assert.equal(classify("Re: Notes", "OK\n> urgent").level, "Normal"));
test("no made-up replies", () =>
  assert.equal(classify("Notes", "Hello").drafts.en, ""));
test("MIME decoding", async () =>
  assert.equal(
    (
      await parse(
        "From: user@example.com\r\nSubject: test\r\nContent-Transfer-Encoding: base64\r\n\r\nSGVsbG8=",
      )
    ).body,
    "Hello",
  ));
test("reject malformed email", () => assert.rejects(parse("no headers")));
test("pending messages before reviewed", () => {
  const a = classify("outage", ""),
    b = classify("invoice", "");
  assert.equal(order([b, a])[0], a);
  a.done = true;
  assert.equal(order([a, b])[0], b);
});
