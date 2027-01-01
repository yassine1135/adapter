# SocialFlow

I built a local content planner that checks for scheduling conflicts, highlights due posts and exports future posts to an iCalendar file with 15-minute reminders. A team member reviews and publishes each caption manually.

![SocialFlow demo](preview.png)

## Try the local demo

Open index.html directly or serve the directory with `python3 -m http.server 8080 --bind 127.0.0.1` and visit http://127.0.0.1:8080. Run `node build.js` to package the app as SocialFlow.html.

Schedule an Instagram post. Try adding another on the same channel at the same minute. Show the conflict warning, export the calendar and complete a due item.

## Scope

Times use the browser’s local zone. Keep the tab open to refresh due status every 30 seconds. Imported calendar events are snapshots. The calendar application controls reminder delivery. Remove old events manually after rescheduling. There is no social network connection.

One browser profile and one active editing tab. Browser storage varies for file URLs. Use localhost for reliable persistence. Clearing site data removes the saved records. All example data is fictional.

## Browser checks

Use Node 22+ with @playwright/test and Chromium. Run `node build.js` and `node check.cjs`. Set CHROME to a system Chromium executable or install the Playwright browser first. The test uses an isolated context with a local route and refreshes preview.png.
