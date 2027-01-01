const { chromium, expect } = require("@playwright/test");
const fs = require("node:fs");
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME });
  try {
    for (const brand of ["JobRadar"]) {
      const dir = ".";
      const p = await b.newPage({ viewport: { width: 1400, height: 940 } });
      p.on("pageerror", (e) => {
        throw e;
      });
      p.setDefaultTimeout(3500);
      await p.route("http://localhost/**", (r) =>
        r.fulfill({
          path: dir + "/" + brand + ".html",
          contentType: "text/html",
        }),
      );
      await p.goto("http://localhost/");
      const count = async (n) => expect(p.locator(".item")).toHaveCount(n);
      await count(5);
      await p.screenshot({ path: dir + "/preview.png", fullPage: true });
      await p.setViewportSize({ width: 360, height: 820 });
      expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(
        360,
      );
      await p.setViewportSize({ width: 1400, height: 940 });
      const click = (label) =>
        p.getByRole("button", { name: label, exact: true }).click();
      const submit = async (fields) => {
        for (const [key, value] of Object.entries(fields))
          await p.fill("[name=" + key + "]", value);
        await p.click("#save");
      };
      const download = async (id) => {
        const dl = p.waitForEvent("download");
        await p.click(id);
        return fs.readFileSync(await (await dl).path(), "utf8");
      };

      await p.setInputFiles("input[type=file]", dir + "/sample.json");
      await count(6);
      await p.setInputFiles("input[type=file]", dir + "/sample.json");
      await count(6);
      await p.selectOption("aside select", "Interview");
      await p.reload();
      await p.selectOption("#filter", "Interview");
      await count(2);
      await click("Preferences");
      await submit({ skills: "PHP", budget: "100" });
      await p.selectOption("#filter", "All jobs");
      await expect(p.locator(".item").first()).toContainText("WordPress");
      expect(JSON.parse(await download("#export")).length).toEqual(6);
      await p.setInputFiles("input[type=file]", dir + "/sample.rss");
      await count(7);
      await expect(p.locator("aside")).toContainText("Budget unknown");
      await expect(p.locator("aside a")).toHaveAttribute(
        "href",
        "https://example.com/role",
      );

      console.log(brand, "PASS");
      await p.close();
    }
  } finally {
    await b.close();
  }
})();
