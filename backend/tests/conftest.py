"""Every test gets its own database file and a fixed date."""

from datetime import datetime
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from accountable import clock, db

# Monday 7 December 2026, 9:30 in the morning.
FIXED_NOW = datetime(2026, 12, 7, 9, 30)


@pytest.fixture(autouse=True)
def test_database(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    path = tmp_path / "test.db"
    if path.resolve() == db.DEFAULT_DB_PATH.resolve():
        raise RuntimeError("Tests must never use the real database")
    monkeypatch.setenv("ACCOUNTABLE_DB", str(path))
    db.reset_engine()
    engine = db.get_engine()
    db.create_tables(engine)
    yield engine
    db.reset_engine()


@pytest.fixture(autouse=True)
def fixed_clock():
    clock.set_now(FIXED_NOW)
    yield
    clock.set_now(None)


@pytest.fixture
def client(test_database):
    from accountable.main import app

    with TestClient(app) as c:
        yield c


@pytest.fixture
def blank(client, test_database):
    """A client over an empty database, for tests that build their own data."""
    with test_database.begin() as conn:
        for table in reversed(db.metadata.sorted_tables):
            conn.execute(table.delete())
    return client


class Api:
    """Small helpers for building records through the API."""

    def __init__(self, client: TestClient):
        self.client = client

    def ok(self, response, status=200):
        assert response.status_code == status, response.text
        return response.json() if response.content else None

    def org(self, **values):
        return self.ok(self.client.post("/api/organizations", json={"name": "Acme Corp", **values}), 201)

    def contact(self, **values):
        return self.ok(self.client.post("/api/contacts", json={"name": "Jo Park", **values}), 201)

    def deal(self, organization_id, **values):
        body = {"name": "Renewal", "organization_id": organization_id, "value_cents": 1_000_000, **values}
        return self.ok(self.client.post("/api/deals", json=body), 201)

    def activity(self, **values):
        body = {"type": "note", "description": "Spoke to them", **values}
        return self.ok(self.client.post("/api/activities", json=body), 201)

    def get(self, path):
        return self.ok(self.client.get(path))

    def patch(self, path, **values):
        return self.ok(self.client.patch(path, json=values))

    def move(self, deal_id, stage, index):
        return self.ok(self.client.post(f"/api/deals/{deal_id}/move", json={"stage": stage, "index": index}))

    def delete(self, path):
        return self.ok(self.client.delete(path), 204)


@pytest.fixture
def api(blank):
    return Api(blank)


def errors(response) -> dict[str, str]:
    """A 422 response as {field: message}."""
    assert response.status_code == 422, response.text
    return {e["field"]: e["msg"] for e in response.json()["detail"]}
