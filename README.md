# ReportAI · Weekly sales automation

Import a shop's sales export and turn it into a seven-day MAD report, with a comparison to the preceding seven days, a ranked product breakdown and a downloadable brief.

![Dashboard example using fictional coffee sales](preview.png)

## Try it locally

Open index.html in a browser. Use Sample CSV to get a template. Select a week ending date, then use Save PDF and select the browser's PDF destination. Files stay in the tab. Reload to return to the example.

## Automate reporting

With Node.js 22+ and no package installation, run:

```sh
node --test
node build.js
node weekly.js sample.csv 2026-12-20 > weekly-report.txt
```

The build produces a standalone ReportAI.html. The CLI accepts a CSV path and an optional end date. It defaults to the latest date in the CSV. A local scheduler can invoke it after each data refresh. No job is installed by default.

## Data rules

- UTF-8 comma or semicolon CSV with date, product, quantity and unit_price columns. One sale line per row. Use YYYY-MM-DD, a positive integer quantity and a nonnegative price in MAD with up to two decimals. Use quotes for delimiters inside fields. Multiline fields and refunds are unsupported. Browser limit 5 MB.
- Totals use integer centimes. Product labels are case-sensitive. Every row counts, including repeats. Revenue is gross sales before any separate fees.
- Missing dates contribute zero to totals and suppress growth percentages. A zero prior value also disables the respective comparison. Having rows for all dates does not guarantee complete data.
- With seven observed days, a modified Z-score above 3.5 in absolute value flags unusual revenue. Detection skips zero median absolute deviation. A flag is a prompt to inspect source rows.
- Summary text uses deterministic calculations and templates. No external AI service, forecasts or automatic email delivery.
