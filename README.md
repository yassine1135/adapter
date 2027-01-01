# JobRadar

I built a local tracker that ranks job listings using skill overlap and a budget threshold. It explains each score, flags missing budgets and keeps a separate application status for each role.

![JobRadar demo](preview.png)

## Try the local demo

Open index.html directly or serve the directory with `python3 -m http.server 8080 --bind 127.0.0.1` and visit http://127.0.0.1:8080. Run `node build.js` to package the app as JobRadar.html.

Import sample.json twice, then sample.rss. Change the target skills to PHP and the minimum budget to 100 USD. Watch the ranking update. Move a role to Interview and export the list.

## Scope

Use downloaded RSS 2.0 files with item categories for skills, or JSON arrays following sample.json. Import up to 500 entries per batch, up to 1 MB. A job earns up to 80 points for exact case-insensitive matches against your comma-separated skills and 20 for meeting the minimum budget. RSS budgets are unknown. Identical company/title pairs are skipped. Imported entries always start at New. No live polling or applications are performed.

One browser profile and one active editing tab. Browser storage varies for file URLs. Use localhost for reliable persistence. Clearing site data removes the saved records. All example data is fictional.

## Browser checks

Use Node 22+ with @playwright/test and Chromium. Run `node build.js` and `node check.cjs`. Set CHROME to a system Chromium executable or install the Playwright browser first. The test uses an isolated context with a local route and refreshes preview.png.
