const { test } = require("node:test");
const assert = require("node:assert/strict");
const S = require("./engine");
const sample = S.parse(require("node:fs").readFileSync("sample.csv", "utf8"));
const head = "date,product,quantity,unit_price\n";
test("weekly totals and ranking", () => {
  const r = S.report(sample);
  assert.equal(r.current.revenue, 1439000);
  assert.equal(r.current.units, 182);
  assert.deepEqual(r.ranked[0], ["Atlas espresso", 532000]);
  assert.equal(S.change(r.current.revenue, r.previous.revenue), "21.8%");
});
test("no growth on incomplete coverage", () =>
  assert.equal(S.report(sample.slice(1)).full, false));
test("zero denominator", () => assert.equal(S.change(10, 0), null));
test("CSV quotes and centimes", () =>
  assert.equal(S.parse(head + '2026-01-01,"Tea, green",3,0.10')[0].amount, 30));
test("semicolon and decimal comma", () =>
  assert.equal(
    S.parse(head.replaceAll(",", ";") + "2026-01-01;Tea;3;1,15")[0].amount,
    345,
  ));
test("bad dates", () => assert.throws(() => S.date("2026-02-29")));
test("negative or fractional quantities", () => {
  for (const q of [-1, 0, 1.5])
    assert.throws(() => S.parse(head + "2026-01-02,X," + q + ",2"));
});
test("invalid unit price", () =>
  assert.throws(() => S.parse(head + "2026-01-01,X,2,5.999")));
test("outlier detection", () =>
  assert.deepEqual(S.unusual([20, 18, 19, 21, 20, 17, 200]), [6]));
test("year boundary", () =>
  assert.equal(S.report([], S.date("2027-01-02")).current.start, "2026-12-27"));
