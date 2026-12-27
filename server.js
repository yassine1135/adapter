import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { scheduler, calendar } from "./schedule.js";
const db = scheduler("studio.sqlite");
const port = 8766;
const index = readFileSync(new URL("./index.html", import.meta.url));
setInterval(() => db.tick(Date.now()), 60000);
createServer(async (req, res) => {
  function send(status, body = {}, type = "application/json") {
    res.writeHead(status, {
      "Content-Type": type,
      "Cache-Control": "no-store",
    });
    res.end(type === "application/json" ? JSON.stringify(body) : body);
  }
  try {
    if (!["localhost:" + port, "127.0.0.1:" + port].includes(req.headers.host))
      return send(403);
    if (req.method === "GET") {
      if (req.url === "/") return send(200, index, "text/html; charset=utf-8");
      if (req.url === "/schedule") return send(200, db.list(Date.now()));
      const match = req.url.match(/^\/calendar\/([a-f0-9-]+)[.]ics$/);
      if (match) {
        const row = db.list(Date.now()).bookings.find((r) => r.id === match[1]);
        if (!row) return send(404);
        res.setHeader(
          "Content-Disposition",
          'attachment; filename="discovery-call.ics"',
        );
        return send(
          200,
          calendar(row, Date.now()),
          "text/calendar; charset=utf-8",
        );
      }
    }
    if (req.method === "POST" && req.url === "/book") {
      if (req.headers["content-type"] !== "application/json") return send(415);
      let body = "";
      req.setEncoding("utf8");
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 4096) return send(413);
      }
      const result = db.book(JSON.parse(body), Date.now());
      return send(result.status, result);
    }
    if (req.method === "DELETE" && req.url.startsWith("/book/"))
      return send(db.cancel(req.url.slice(6), Date.now()) ? 200 : 404);
    send(404);
  } catch (e) {
    send(e instanceof SyntaxError ? 400 : 500);
  }
}).listen(port, "127.0.0.1", () => console.log("http://127.0.0.1:" + port));
