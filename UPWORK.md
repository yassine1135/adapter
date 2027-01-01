# Multilingual PDF search for support and HR teams

**Role** · Python & AI automation developer

I built a local search tool for teams that receive questions in several languages while their policies are written in English. A user can upload a text PDF, ask a question and open the matching page. The app quotes the original document so the team can review the wording before responding.

In a fictional employee handbook demo, the French question about annual leave initially returned the deadline for requesting time off. I added an editable glossary for business terms and a regression test that checks for 22 days on page 3. The demo also checks a Darija hotel question and an unrelated question with no close match.

**Skills** · Python, FastAPI, NLP, multilingual embeddings, ONNX Runtime, API testing

## 40-second demo

- 0–10s · Open the sample and ask “شحال ثمن الفندق فالليلة؟”
- 10–20s · Show the 800 MAD limit, click Page 2 and check the exception rule.
- 20–30s · Return and click the French annual leave question. Show 22 days.
- 30–40s · Ask “What is the price of Bitcoin?” and show the no-match state.

## Pilot scope

I can test one approved, non-sensitive PDF against five questions you supply and share a short report of correct matches, misses and ambiguous cases. A larger rollout would need its own evaluation and access controls.
