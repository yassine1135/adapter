const Inventory = (() => {
  const maximum = 1000000;
  function check(n) {
    if (!Number.isInteger(n) || n < 0 || n > maximum)
      throw Error("Use a whole number between 0 and 1,000,000.");
  }
  function add(products, input) {
    const p = {
      ...input,
      sku: input.sku.trim().toUpperCase(),
      name: input.name.trim(),
      supplier: input.supplier.trim(),
    };
    if (!p.name || !p.supplier || !/^[A-Z0-9][A-Z0-9_-]{0,23}$/.test(p.sku))
      throw Error("Enter a name, supplier and valid SKU.");
    if (products.some((item) => item.sku === p.sku))
      throw Error("This SKU already exists.");
    [p.stock, p.min, p.target].forEach(check);
    if (p.target <= p.min)
      throw Error("Target must exceed the alert threshold.");
    return [...products, p];
  }
  function status(p) {
    return p.stock === 0
      ? "Out of stock"
      : p.stock <= p.min
        ? "Low stock"
        : "In stock";
  }
  function move(products, sku, delta) {
    const item = products.find((p) => p.sku === sku);
    if (!item || !delta) throw Error("Select a product and quantity.");
    check(Math.abs(delta));
    if (item.stock + delta < 0)
      throw Error("This sale exceeds available stock.");
    check(item.stock + delta);
    return products.map((p) =>
      p === item ? { ...item, stock: item.stock + delta } : p,
    );
  }
  function orders(products) {
    const groups = new Map();
    for (const p of products) {
      if (p.stock > p.min) continue;
      if (!groups.has(p.supplier)) groups.set(p.supplier, []);
      groups.get(p.supplier).push({ ...p, need: p.target - p.stock });
    }
    return groups;
  }
  return { add, status, move, orders };
})();
if (typeof module !== "undefined") module.exports = Inventory;
