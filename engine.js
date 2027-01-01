const Sales = (() => {
  const day = 86400000;
  const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
  function date(s) {
    const ms = Date.parse(s);
    if (
      !/^(19|20|21)\d\d-\d\d-\d\d$/.test(s) ||
      !Number.isFinite(ms) ||
      iso(ms) !== s
    )
      throw Error("Expected a valid YYYY-MM-DD date (1900–2199).");
    return ms;
  }
  function split(line, sep) {
    const fields = [];
    let value = "",
      quoted = false,
      closed = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (quoted) {
        if (c !== '"') value += c;
        else if (line[i + 1] === '"') {
          value += '"';
          i++;
        } else {
          quoted = false;
          closed = true;
        }
      } else if (c === sep) {
        fields.push(value.trim());
        value = "";
        closed = false;
      } else if (c === '"' && !value && !closed) quoted = true;
      else if (closed || c === '"') throw Error("Unexpected quote or text.");
      else value += c;
    }
    if (quoted) throw Error("Missing closing quote.");
    return [...fields, value.trim()];
  }
  function parse(csv) {
    const [header, ...lines] = csv.trim().split(/\r?\n/);
    const sep = header.includes(";") ? ";" : ",";
    const keys = split(header.toLowerCase(), sep);
    const required = ["date", "product", "quantity", "unit_price"];
    if (
      !required.every((k) => keys.includes(k)) ||
      new Set(keys).size !== keys.length
    )
      throw Error(
        "Use unique headers including date, product, quantity, unit_price.",
      );
    const rows = [];
    let total = 0;
    lines.forEach((line, index) => {
      if (!line.trim()) return;
      try {
        const fields = split(line, sep);
        if (fields.length !== keys.length) throw Error("Wrong column count.");
        const get = (k) => fields[keys.indexOf(k)];
        const product = get("product");
        const qty = get("quantity");
        const price = get("unit_price").replace(",", ".");
        if (!product || product.length > 100)
          throw Error("Invalid product name.");
        if (!/^\d{1,7}$/.test(qty) || +qty < 1)
          throw Error("Quantity must be a positive whole number.");
        if (!/^\d{1,8}(\.\d{1,2})?$/.test(price))
          throw Error("Use a positive price or zero, with up to two decimals.");
        const amount = Math.round(+price * 100) * Number(qty);
        total += amount;
        if (!Number.isSafeInteger(total))
          throw Error("Total exceeds safe precision.");
        rows.push({ date: date(get("date")), product, qty: +qty, amount });
      } catch (e) {
        throw Error("Line " + (index + 2) + ": " + e.message);
      }
    });
    if (!rows.length) throw Error("No sales rows found.");
    return rows.sort((a, b) => a.date - b.date);
  }
  function period(rows, end) {
    const daily = Array(7).fill(0),
      products = new Map(),
      seen = new Set();
    let units = 0,
      revenue = 0;
    for (const r of rows) {
      const i = 6 + (r.date - end) / day;
      if (i < 0 || i > 6) continue;
      daily[i] += r.amount;
      seen.add(i);
      units += r.qty;
      revenue += r.amount;
      products.set(r.product, (products.get(r.product) || 0) + r.amount);
    }
    return {
      start: iso(end - 6 * day),
      end: iso(end),
      daily,
      units,
      revenue,
      products,
      seen,
    };
  }
  const money = (c) =>
    (c / 100).toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  function change(now, prev) {
    return prev ? (((now - prev) / prev) * 100).toFixed(1) + "%" : null;
  }
  function unusual(values) {
    const median = (a) => [...a].sort((x, y) => x - y)[3];
    const center = median(values);
    const mad = median(values.map((n) => Math.abs(n - center)));
    if (!mad) return [];
    return values.flatMap((n, i) =>
      (Math.abs(n - center) * 0.67449) / mad > 3.5 ? [i] : [],
    );
  }
  function report(rows, end = rows.at(-1).date) {
    const current = period(rows, end),
      previous = period(rows, end - 7 * day);
    const full = current.seen.size === 7 && previous.seen.size === 7;
    const ranked = [...current.products].sort((a, b) => b[1] - a[1]);
    const daily = current.daily;
    const peak = daily.indexOf(Math.max(...daily));
    const summary = [
      "Revenue for " +
        current.start +
        " to " +
        current.end +
        " was MAD " +
        money(current.revenue) +
        " across " +
        current.units +
        " units.",
    ];
    if (full && previous.revenue)
      summary.push(
        "Revenue change versus the previous seven days was " +
          change(current.revenue, previous.revenue) +
          ".",
      );
    if (!full)
      summary.push(
        "Incomplete coverage. Missing dates count as zero in totals. Percentage comparisons are hidden.",
      );
    if (current.revenue) {
      summary.push(
        ranked[0][0] + " led sales with MAD " + money(ranked[0][1]) + ".",
      );
      summary.push(
        "Peak day: " +
          iso(end - (6 - peak) * day) +
          " (MAD " +
          money(daily[peak]) +
          ").",
      );
    }
    if (current.seen.size === 7) {
      for (const i of unusual(daily))
        summary.push(
          "Unusual daily revenue on " +
            iso(end - (6 - i) * day) +
            " (MAD " +
            money(daily[i]) +
            "). Check the source rows.",
        );
    }
    if (full) {
      const names = new Set([
        ...current.products.keys(),
        ...previous.products.keys(),
      ]);
      const shifts = [...names]
        .map((name) => [
          name,
          (current.products.get(name) || 0) -
            (previous.products.get(name) || 0),
        ])
        .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
      const [name, diff] = shifts[0];
      if (diff)
        summary.push(
          "Largest product change: " +
            name +
            " (" +
            (diff > 0 ? "+" : "−") +
            "MAD " +
            money(Math.abs(diff)) +
            ").",
        );
    }
    return { current, previous, full, ranked, summary };
  }
  return { unusual, parse, date, iso, report, money, change, day };
})();
if (typeof module !== "undefined") module.exports = Sales;
