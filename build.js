import fs from "node:fs";
import { build } from "esbuild";
const read = (path) => fs.readFileSync(path, "utf8");
const js = await build({
  entryPoints: ["app.js"],
  bundle: true,
  write: false,
  minify: true,
});
fs.writeFileSync(
  "MailMind.html",
  read("index.html")
    .replace("/*css*/", () => read("style.css"))
    .replace(
      "/*app*/",
      () =>
        "/*" +
        read("postal-mime-LICENSE.txt") +
        "*/\n" +
        js.outputFiles[0].text,
    ),
);
