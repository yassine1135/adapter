import unittest
from app import connect, pipeline, capture, DELAY


class Workflow(unittest.TestCase):
    def setUp(self):
        self.db = connect(':memory:')
        self.addCleanup(self.db.close)
        self.data = dict(name='Test', email='A@example.com', service='Website')
        capture(self.db, self.data, 100)

    def test_duplicate_preserves_deadline(self):
        self.assertFalse(capture(self.db, dict(self.data, email=' a@example.com '), 400))
        self.assertEqual(pipeline(self.db, 400)[0]['due'], DELAY + 100)

    def test_boundary(self):
        self.assertFalse(pipeline(self.db, DELAY + 99)[0]['draft'])
        self.assertTrue(pipeline(self.db, DELAY + 100)[0]['draft'])

    def test_reply_cancels_followup(self):
        self.db.execute('UPDATE leads SET replied=1')
        self.assertFalse(pipeline(self.db, DELAY + 200)[0]['draft'])

    def test_invalid(self):
        for bad in [None, {}, dict(self.data, email='invalid'), dict(self.data, name=' ')]:
            with self.assertRaises(ValueError):
                capture(self.db, bad, 500)
