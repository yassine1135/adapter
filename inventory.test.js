const test = require("node:test");
const assert = require("node:assert/strict");
const { add, move, status, orders } = require("./inventory");
const item = {
  name: "Coffee",
  supplier: "Atlas",
  sku: "A",
  stock: 6,
  min: 5,
  target: 20,
};
test("exact threshold opens order", () =>
  assert.equal(orders(move([item], "A", -1)).get("Atlas")[0].need, 15));
test("sales cannot exceed stock or use fractional amounts", () => {
  for (const n of [-7, 0, -1.5]) assert.throws(() => move([item], "A", n));
});
test("zero stock and recovery", () => {
  const empty = move([item], "A", -6);
  assert.equal(status(empty[0]), "Out of stock");
  assert.equal(orders(move(empty, "A", 10)).size, 0);
});
test("supplier grouping and partial delivery", () => {
  const items = move(
    [
      { ...item, stock: 1 },
      { ...item, sku: "B", stock: 4 },
    ],
    "A",
    2,
  );
  assert.deepEqual(
    orders(items)
      .get("Atlas")
      .map((p) => p.need),
    [17, 16],
  );
});
test("reject duplicate SKUs and invalid targets", () => {
  assert.throws(() => add([item], { ...item, sku: " a " }));
  assert.throws(() => add([], { ...item, target: 5 }));
});
