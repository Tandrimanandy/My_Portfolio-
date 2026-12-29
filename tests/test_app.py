from contextlib import closing
import os
import sqlite3
import tempfile
import unittest
from html.parser import HTMLParser
from unittest.mock import patch

# Importing the app initializes SQLite. Never seed the user's database in tests.
with tempfile.TemporaryDirectory() as startup_dir:
    with patch.dict(os.environ, PORTFOLIO_DB_PATH=os.path.join(startup_dir, 'startup.db')):
        import app as portfolio


class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.urls = []
        self.ids = set()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        self.ids.add(attrs.get('id'))
        for key in ('href', 'src'):
            if attrs.get(key):
                self.urls.append(attrs[key])


class PortfolioTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.db_patch = patch.object(portfolio, 'DB_PATH', os.path.join(self.temp.name, 'test.db'))
        self.db_patch.start()
        portfolio.init_db()
        self.client = portfolio.app.test_client()

    def tearDown(self):
        self.db_patch.stop()
        self.temp.cleanup()

    def test_home_links_and_assets(self):
        response = self.client.get('/')
        self.assertEqual(response.status_code, 200)
        links = Links()
        links.feed(response.get_data(as_text=True))
        for url in links.urls:
            with self.subTest(url=url):
                if url.startswith('#'):
                    self.assertIn(url[1:], links.ids)
                elif url.startswith('/static/'):
                    asset = self.client.get(url)
                    self.assertEqual(asset.status_code, 200)
                    asset.close()

    def test_invalid_contact_payloads(self):
        for payload in ([1], 'text', 1, True, None, {}, {'name': 123},
                        {'email': []}, {'message': {}}, {'name': None}):
            with self.subTest(payload=payload):
                response = self.client.post('/api/contact', json=payload)
                self.assertEqual(response.status_code, 400)
                self.assertFalse(response.json['ok'])

    def test_contact_validation_and_storage(self):
        data = dict(name=' Visitor ', email=' visitor@example.com ', message=' Hello ')
        self.assertEqual(self.client.post('/api/contact', json=data).status_code, 200)
        with closing(sqlite3.connect(portfolio.DB_PATH)) as db, db:
            self.assertEqual(db.execute('SELECT name,email,message FROM messages').fetchone(),
                             ('Visitor', 'visitor@example.com', 'Hello'))
        for field, value in [('name', 'x' * 101), ('email', 'bad address'),
                             ('message', 'x' * 2001), ('message', '   ')]:
            with self.subTest(field=field, value=value[:20]):
                self.assertEqual(self.client.post('/api/contact', json={**data, field: value}).status_code, 400)

    def test_admin_requires_configured_key(self):
        with patch.object(portfolio, 'ADMIN_KEY', None):
            self.assertEqual(self.client.get('/admin/messages').status_code, 403)
            self.assertEqual(self.client.get('/admin/messages?key=change-me').status_code, 403)
        with patch.object(portfolio, 'ADMIN_KEY', 'test-secret'):
            self.assertEqual(self.client.get('/admin/messages?key=wrong').status_code, 403)
            self.assertEqual(self.client.get('/admin/messages?key=test-secret').status_code, 200)

    def test_seeds_empty_tables_independently_and_idempotently(self):
        with closing(sqlite3.connect(portfolio.DB_PATH)) as db, db:
            db.execute('DELETE FROM skills')
        portfolio.init_db()
        portfolio.init_db()
        with closing(sqlite3.connect(portfolio.DB_PATH)) as db, db:
            for table, expected in [('projects', len(portfolio.PROJECTS)), ('skills', len(portfolio.SKILLS)),
                                    ('timeline', len(portfolio.TIMELINE)), ('certificates', len(portfolio.CERTS))]:
                self.assertEqual(db.execute(f'SELECT count(*) FROM {table}').fetchone()[0], expected)

    def test_legacy_certificate_migration_persists(self):
        with closing(sqlite3.connect(portfolio.DB_PATH)) as db, db:
            db.execute('DROP TABLE certificates')
            db.execute('CREATE TABLE certificates(id INTEGER PRIMARY KEY, title TEXT, issuer TEXT, kind TEXT)')
            db.execute("INSERT INTO certificates(title) VALUES ('Existing')")
        portfolio.init_db()
        with closing(sqlite3.connect(portfolio.DB_PATH)) as db, db:
            self.assertEqual(db.execute('SELECT date,credential,url FROM certificates').fetchone(), ('', '', ''))


if __name__ == '__main__':
    unittest.main()

