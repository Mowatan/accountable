from sqlalchemy import text

from accountable import db


def test_foreign_keys_are_on(test_database):
    with test_database.connect() as conn:
        assert conn.execute(text("PRAGMA foreign_keys")).scalar() == 1


def test_tests_never_use_the_real_database():
    assert db.database_path().resolve() != db.DEFAULT_DB_PATH.resolve()


def test_health(client):
    assert client.get("/api/health").json() == {"status": "ok"}
