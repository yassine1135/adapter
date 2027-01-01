import unittest
from fastapi.testclient import TestClient
from app import app, ROOT

client = TestClient(app)
sample = (ROOT/'Atlas-handbook.pdf').read_bytes()


def search(question, data=sample):
    return client.post('/ask', files={'document': ('test.pdf', data)}, data={'question': question})


class SearchTests(unittest.TestCase):
    def test_languages(self):
        for question, page, phrase in [
            ('What is the hotel budget per night?', 2, '800 MAD'),
            ('شحال ثمن الفندق فالليلة؟', 2, '800 MAD'),
            ('Combien de jours de congé annuel sont accordés ?', 3, '22 days'),
            ('كم يوما يمكن العمل من المنزل؟', 1, 'two days'),
            ('When are expenses due?', 2, '15 days'),
        ]:
            with self.subTest(question=question):
                result = search(question).json()
                self.assertEqual(result.get('page'), page, result)
                self.assertIn(phrase, result['answer'])
                self.assertIn(result['answer'], result['source'])

    def test_unrelated(self):
        for question in ['What is the price of Bitcoin?', 'How long is maternity leave?']:
            self.assertIsNone(search(question).json()['answer'])

    def test_invalid(self):
        self.assertEqual(search('bad pdf', b'broken').status_code, 422)
        self.assertEqual(search('short', bytes(5000001)).status_code, 413)
        self.assertEqual(search('  ').status_code, 400)
