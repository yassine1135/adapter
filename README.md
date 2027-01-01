# MailMind · Offline email triage

Open **MailMind.html** directly in a desktop browser. The standalone file includes the JavaScript, styles and MIME parser. No account, API key or server required.

![MailMind desktop preview](preview.png)

## One-minute demo

1. Open the checkout outage and inspect the phrases used to assign high priority and support.
2. Import sample.eml twice. The French quote request appears once. Messages are deduplicated by Message-ID, falling back to sender address, subject and body.
3. Edit the French draft and switch to English and back. Copy or download the reply for manual review.
4. Mark the message reviewed and find it under Reviewed. Reload to clear all imported data.

## Scope

Rules match English and French keywords. A bulk-mail phrase takes precedence over urgency. Some quoted text is skipped. These heuristics can misread context, signatures, language and negation. Review the original message before using a template. Newsletters and unrecognized topics start with blank replies.

Only messages with a From address, subject and nonempty plain-text body are accepted. Up to 25 .eml files per batch, 2 MB each and 10 MB combined. Attachments and HTML are never displayed. Files stay in browser memory. No mailbox connection, message sending or background sync.

## Development

The source index.html is a build template. Use Node.js 22+ and run npm ci, npm test and npm run build. The build bundles postal-mime with esbuild into MailMind.html. The parser's license is included.
