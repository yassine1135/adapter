const { chromium, expect } = require("@playwright/test");
const fs = require("node:fs");
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME });
  try {
    for (const brand of ["AgencyOS"]) {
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

      await p.click("#new");
      await submit({ title: "Web design", client: "XYZ", amount: "1500.75" });
      await click("Start project");
      await click("Deliver & invoice");
      await submit({});
      await expect(p.locator("aside")).toContainText("INV-0003");
      expect((await p.pdf()).length).toBeGreaterThan(1000);
      await click("Mark paid");
      await p.reload();
      await expect(p.locator("#metrics")).toContainText("5,400.75");
      await click("Undo payment");
      await expect(p.locator("#metrics")).toContainText("10,000.75");
      await p.selectOption("#filter", "Overdue");
      await expect(p.locator("textarea")).toHaveValue(/was due/);
      await p.setInputFiles("input[type=file]", dir + "/leads.json");
      await count(8);
      await p.setInputFiles("input[type=file]", dir + "/leads.json");
      await count(8);
      await expect(p.locator("textarea")).toHaveValue(/confirm the scope/);
      await click("Edit");
      await submit({ amount: "900" });
      await click("Start project");
      await expect(p.locator("aside")).toContainText("Active");
      console.log(brand, "PASS");
      await p.close();
    }
  } finally {
    await b.close();
  }
})();
