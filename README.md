# LeadFlow

A local automation demo for web agencies. One inbox shows which inquiries need attention and prepares a follow-up for human review.

![LeadFlow with a draft ready for review](preview.png)

## Run locally

Python 3.10+ with SQLite. No package install, API key or account required.

```sh
python3 -m unittest -v
python3 app.py
```

Open http://127.0.0.1:8765 and use fictional data. Two sample inquiries appear on first launch. Try submitting the same email twice, then mark Sam as replied. Reload to verify persistence.

## Integrate a local form

```sh
curl -i http://127.0.0.1:8765/leads -H 'Content-Type: application/json' \
  -d '{"name":"Alex","email":"alex@example.com","service":"Online store"}'
```

- POST /leads returns 201 on creation, 409 for an existing email and 400 for invalid fields.
- GET /leads calculates due status on read. The open dashboard polls once a minute.
- POST /leads/1/replied with a JSON body of {} permanently closes that reminder.

## Trade-offs

SQLite enforces a unique normalized email so retries cannot reset the 48-hour clock. This demo assumes one inquiry per email, even after a reply. For repeat clients use a per-inquiry identifier. Deadlines use elapsed seconds. Replies are marked manually. Drafts use templates and no messages leave the app.

This single-user prototype stores data in demo.sqlite. Keep it on loopback. Before deployment add authentication, access controls, retention rules and a verified source of reply events. Background notifications would require a scheduler.
