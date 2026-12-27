import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";

process.env.TZ = "Africa/Casablanca";
const hour = 3600000;
export const label = (ms) =>
  new Date(ms).toLocaleString("en-GB", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
export function slots(now) {
  const result = [];
  const d = new Date(now);
  for (let day = 0; day < 14; day++, d.setDate(d.getDate() + 1)) {
    if (d.getDay() === 0) continue;
    for (const h of [9, 10, 11, 12, 14, 15, 16, 17]) {
      d.setHours(h, 0, 0, 0);
      if (+d >= now + hour) result.push(+d);
    }
  }
  return result;
}
export function scheduler(file = ":memory:") {
  const db = new DatabaseSync(file);
  db.exec(`CREATE TABLE IF NOT EXISTS bookings(
 id TEXT PRIMARY KEY, start INTEGER UNIQUE, name TEXT, email TEXT, confirmation TEXT, reminder TEXT)`);
  function tick(now) {
    db.prepare(
      "UPDATE bookings SET reminder='Reminder: your discovery call starts at ' || timeLabel(start) || ' (Casablanca).' WHERE reminder IS NULL AND start>? AND start<=?",
    ).run(now, now + 24 * hour);
  }
  db.function("timeLabel", label);
  function book(data, now) {
    const { start, name, email } = data ?? {};
    if (
      typeof name !== "string" ||
      !name.trim() ||
      name.length > 70 ||
      typeof email !== "string" ||
      email.length > 200 ||
      !/^\S+@[^@\s]+\.[^@\s]+$/.test(email) ||
      !slots(now).includes(start)
    )
      return { status: 400 };
    const id = randomUUID();
    const saved = db
      .prepare(
        "INSERT INTO bookings(id,start,name,email,confirmation) VALUES(?,?,?,?,?) ON CONFLICT(start) DO NOTHING",
      )
      .run(
        id,
        start,
        name.trim(),
        email,
        "Confirmed: discovery call on " + label(start) + " (Casablanca).",
      );
    if (!saved.changes) return { status: 409 };
    tick(now);
    return { status: 201, id };
  }
  return {
    book,
    tick,
    close: () => db.close(),
    cancel: (id, now) =>
      db.prepare("DELETE FROM bookings WHERE id=? AND start>?").run(id, now)
        .changes,
    list(now) {
      tick(now);
      const bookings = db
        .prepare("SELECT * FROM bookings WHERE start>? ORDER BY start")
        .all(now);
      return { slots: slots(now), bookings };
    },
  };
}
export function calendar(row, now) {
  const stamp = (t) =>
    new Date(t).toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//BookingFlow//EN",
    "BEGIN:VEVENT",
    "UID:" + row.id + "@bookingflow.local",
    "DTSTAMP:" + stamp(now),
    "DTSTART:" + stamp(row.start),
    "DTEND:" + stamp(row.start + hour),
    "SUMMARY:Discovery call",
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "DESCRIPTION:Discovery call in 30 minutes",
    "TRIGGER:-PT30M",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
