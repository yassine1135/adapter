"""Loopback-only lead automation demo. Python 3.10+, no dependencies."""
import json
import re
import sqlite3
import time
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

ROOT = Path(__file__).parent
DELAY = 48 * 3600


def connect(path):
    db = sqlite3.connect(path)
    db.row_factory = sqlite3.Row
    db.execute("""CREATE TABLE IF NOT EXISTS leads (
        id INTEGER PRIMARY KEY, name TEXT, email TEXT UNIQUE,
        service TEXT, created INTEGER, replied INTEGER DEFAULT 0)""")
    return db


def capture(db, data, now):
    if not isinstance(data, dict):
        raise ValueError
    fields = [data.get(k) for k in ('name', 'email', 'service')]
    if not all(isinstance(v, str) and 0 < len(v.strip()) <= 120 for v in fields):
        raise ValueError
    name, email, service = (v.strip() for v in fields)
    email = email.lower()
    if not re.fullmatch(r'[^@\s]+@[^@\s]+\.[^@\s]+', email):
        raise ValueError
    with db:
        result = db.execute("""INSERT INTO leads(name,email,service,created)
            VALUES(?,?,?,?) ON CONFLICT(email) DO NOTHING""",
                            (name, email, service, now))
    return bool(result.rowcount)


def pipeline(db, now):
    rows = []
    for lead in db.execute('SELECT * FROM leads ORDER BY created DESC'):
        due = lead['created'] + DELAY
        status = 'Replied' if lead['replied'] else 'Due' if now >= due else 'Waiting'
        draft = f"Hi {lead['name']}, are you still interested in {lead['service']}? I can send over a proposed timeline and scope."
        rows.append(dict(lead, status=status, due=due, draft=draft if status == 'Due' else ''))
    return rows


class Handler(BaseHTTPRequestHandler):
    def send(self, code, data, kind='application/json'):
        raw = json.dumps(data).encode() if kind == 'application/json' else data
        self.send_response(code)
        self.send_header('Content-Type', kind)
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self):
        if self.path == '/':
            return self.send(200, (ROOT / 'index.html').read_bytes(), 'text/html; charset=utf-8')
        if self.path == '/leads':
            return self.send(200, pipeline(self.server.db, int(time.time())))
        self.send(404, {})

    def do_POST(self):
        if self.headers.get_content_type() != 'application/json':
            return self.send(415, {})
        db = self.server.db
        try:
            size = int(self.headers.get('Content-Length', '0'))
            if not 0 < size <= 4096:
                raise ValueError
            data = json.loads(self.rfile.read(size))
            if self.path == '/leads':
                new = capture(db, data, int(time.time()))
                return self.send(201 if new else 409, {'created': new})
            match = re.fullmatch(r'/leads/([0-9]{1,15})/replied', self.path)
            if match:
                with db:
                    changed = db.execute('UPDATE leads SET replied=1 WHERE id=?', match.groups())
                return self.send(200 if changed.rowcount else 404, {})
            self.send(404, {})
        except ValueError:
            self.send(400, {'error': 'Check name, email and service.'})


if __name__ == '__main__':
    server = HTTPServer(('127.0.0.1', 8765), Handler)
    server.db = connect(ROOT / 'demo.sqlite')
    if not server.db.execute('SELECT count(*) FROM leads').fetchone()[0]:
        for name, service, hours in [('Sam', 'Landing page', 54), ('Lina', 'Website redesign', 12)]:
            capture(server.db, dict(name=name, email=name.lower()+'@example.com', service=service),
                    int(time.time()) - hours * 3600)
    print('Open http://127.0.0.1:8765', flush=True)
    server.serve_forever()
