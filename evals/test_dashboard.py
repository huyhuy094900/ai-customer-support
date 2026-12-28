import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from psycopg import OperationalError

from app.main import app, settings


class DashboardTest(unittest.TestCase):
    @patch.object(settings, 'dashboard_username', 'admin')
    @patch.object(settings, 'dashboard_password', 'test-only')
    def test_dashboard(self):
        client = TestClient(app)
        assert client.get('/health').json() == {'status': 'ok'}
        for path, methods in app.openapi()['paths'].items():
            if path.startswith('/api/'):
                for method in methods:
                    assert client.request(method, path).status_code == 401, path
        client.auth = ('admin', 'test-only')
        assert client.get('/api/login').json() == {'ok': True}
        with patch('app.db.connect', side_effect=OperationalError('EADDRNOTALLOWED private-host')):
            response = client.get('/api/events')
            assert response.status_code == 503
            assert 'Network Restrictions' in response.json()['detail']
            assert 'private-host' not in response.text
        with patch('app.main.poll_once', return_value=2):
            assert client.post('/api/poll').json() == {'messages': 2}
        url = '/api/knowledge-base/5'
        entry = {'title': 'Shipping', 'content': 'Three days'}
        with patch('app.db.update_knowledge_base_entry', return_value=entry) as update:
            assert client.put(url, json=entry).json() == entry
            update.assert_called_once_with(5, 'Shipping', 'Three days')
            update.return_value = None
            assert client.put(url, json=entry).status_code == 404
            assert client.put(url, json={**entry, 'content': ' '}).status_code == 422
        with patch.object(settings, 'dashboard_password', ''):
            assert client.get('/api/login', auth=('admin', '')).status_code == 401
