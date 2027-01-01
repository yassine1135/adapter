# AgencyOS

I built a project tracker that imports LeadFlow records, tracks delivery, issues numbered demo invoices in MAD and prepares follow-up text for overdue balances. Recording payment updates the totals and switches the draft to a thank-you note.

![AgencyOS demo](preview.png)

## Try the local demo

Open index.html directly or serve the directory with `python3 -m http.server 8080 --bind 127.0.0.1` and visit http://127.0.0.1:8080. Run `node build.js` to package the app as AgencyOS.html.

Import leads.json. Edit Sam’s project to set a fee and date, start the project and record delivery. Print the invoice, then mark it paid. Open Maison Safran to demonstrate an overdue reminder.

## Scope

For an actual local LeadFlow instance, save the JSON returned by GET http://127.0.0.1:8765/leads to a file. Importing uses normalized email to keep one lead per address. The import is a one-time snapshot. Use sample data only. Editing a draft does not persist across selections. Download the text to keep it. Invoices are portfolio examples. No payment, tax filing or email service is connected.

One browser profile and one active editing tab. Browser storage varies for file URLs. Use localhost for reliable persistence. Clearing site data removes the saved records. All example data is fictional.

## Browser checks

Use Node 22+ with @playwright/test and Chromium. Run `node build.js` and `node check.cjs`. Set CHROME to a system Chromium executable or install the Playwright browser first. The test uses an isolated context with a local route and refreshes preview.png.
