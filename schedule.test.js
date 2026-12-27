import test from "node:test";
import assert from "node:assert/strict";
import { scheduler, slots, calendar } from "./schedule.js";
const now = +new Date("2026-12-28T08:00:00");
const data = {
  name: "Noor",
  email: "noor@example.com",
  start: now + 25 * 3600000,
};
function setup(t) {
  const s = scheduler();
  t.after(s.close);
  return s;
}
test("business hours and Sunday closure", () => {
  assert.equal(slots(now)[0], now + 3600000);
  assert.ok(
    slots(now).every(
      (t) => new Date(t).getDay() !== 0 && new Date(t).getHours() !== 13,
    ),
  );
});
test("invalid submissions", (t) => {
  const s = setup(t);
  for (const bad of [
    { name: " " },
    { email: "x" },
    { start: now },
    { start: now + 5400000 },
  ])
    assert.equal(s.book({ ...data, ...bad }, now).status, 400);
});
test("slot collision and cancellation", (t) => {
  const s = setup(t),
    first = s.book(data, now);
  assert.equal(first.status, 201);
  assert.equal(s.book(data, now).status, 409);
  assert.equal(s.cancel(first.id, now), 1);
  assert.equal(s.book(data, now).status, 201);
});
test("reminder activates at 24h and remains stable", (t) => {
  const s = setup(t);
  s.book(data, now);
  const get = (ms) => s.list(now + ms).bookings[0].reminder;
  assert.equal(get(3599999), null);
  assert.match(get(3600000), /Reminder/);
  assert.equal(get(3600000), get(3600001));
});
test("calendar export uses UTC and a 30 minute alarm", () => {
  const file = calendar({ start: Date.UTC(2026, 11, 29, 8), id: "test" }, now);
  assert.match(file, /DTSTART:20261229T080000Z/);
  assert.match(file, /TRIGGER:-PT30M/);
});
