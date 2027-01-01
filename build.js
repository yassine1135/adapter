require("node:fs").writeFileSync(
  "data.js",
  "const sample=" +
    JSON.stringify(require("node:fs").readFileSync("sample.csv", "utf8")) +
    ";",
);
const fs = require("node:fs");
const read = (file) => fs.readFileSync(file, "utf8");
const html = read("index.html")
  .replace(
    /<link rel="stylesheet"[^>]*>/,
    () => "<style>" + read("style.css") + "</style>",
  )
  .replace(
    /<script src="(\w+.js)"><\/script>/g,
    (_, file) => "<script>" + read(file) + "</script>",
  );
fs.writeFileSync("ReportAI.html", html);
