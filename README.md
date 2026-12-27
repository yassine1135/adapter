# ReplyDesk · Multilingual support assistant

A local customer service prototype for a Moroccan online shop. A retrieval classifier suggests an editable FAQ reply or routes the message to a human. No API key or installation required.

![ReplyDesk sample inbox](preview.png)

## Try it

Open index.html in a modern browser. For reliable FAQ persistence, run `python3 -m http.server 8080 --bind 127.0.0.1` in this directory and visit http://127.0.0.1:8080.

1. Open Maya’s delivery inquiry and review the closest example.
2. Choose **New message** and enter **واش نقدر نخلص عند التوصيل؟** to see a Darija payment reply.
3. Enter **My package is missing. I need a refund.** to try the review queue.
4. Use **Edit FAQs** to customize a sample policy. Save each language separately. Review drafts before copying.

## How classification works

The browser builds a nearest-neighbor index from labeled questions in English, French and Moroccan Darija. Each question is a binary term vector weighted by inverse document frequency. Cosine similarity selects the closest example. A score below 0.38, a gap below 0.09 between competing topics, or a matched service issue triggers review. These are illustrative thresholds. Scores measure vocabulary overlap and are not probabilities.

The four FAQ topics are delivery, returns, payment and opening hours. The assistant retrieves stored responses. It does not generate text, check orders, translate arbitrary messages or connect to a real inbox. Short messages, dialect variants, mixed languages and unseen issues can be misclassified. The included shop policies are fictional.

## Storage and testing

FAQ edits use browser localStorage. Reloading clears messages, edits to individual drafts and review state. No remote requests or automatic sending.

Run `node --test` with Node 22+ for nine example-based checks. Run `node build.js` to create the standalone ReplyDesk.html. Both commands use only Node built-ins.
