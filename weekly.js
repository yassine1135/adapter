const fs = require("node:fs");
const Sales = require("./engine");
try {
  const [path, end] = process.argv.slice(2);
  if (!path) throw Error("Usage: node weekly.js sales.csv [YYYY-MM-DD]");
  const rows = Sales.parse(fs.readFileSync(path, "utf8"));
  const result = Sales.report(rows, end ? Sales.date(end) : undefined);
  if (!result.current.seen.size) throw Error("No rows for this period.");
  console.log(result.summary.join("\n"));
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
}
