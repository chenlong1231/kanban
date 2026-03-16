from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.main import SESSION_COOKIE, active_sessions, app


@pytest.fixture(autouse=True)
def clear_sessions() -> None:
    active_sessions.clear()


@pytest.fixture
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    db_path = tmp_path / "pm.db"
    monkeypatch.setenv("PM_DB_PATH", str(db_path))
    with TestClient(app) as test_client:
        yield test_client


def test_health_endpoint(client: TestClient) -> None:
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_frontend_export_has_kanban_title(client: TestClient) -> None:
    static_dir = Path(__file__).resolve().parents[2] / "frontend" / "out"
    assert (static_dir / "index.html").exists()
    response = client.get("/")
    assert response.status_code == 200
    assert "Kanban Studio" in response.text


def test_auth_requires_session_cookie(client: TestClient) -> None:
    response = client.get("/api/auth/me")
    assert response.status_code == 401


def test_login_with_valid_credentials_sets_cookie(client: TestClient) -> None:
    response = client.post(
        "/api/auth/login",
        json={"username": "user", "password": "password"},
    )
    assert response.status_code == 200
    assert response.json() == {"username": "user"}
    assert SESSION_COOKIE in response.cookies


def test_login_with_invalid_credentials_fails(client: TestClient) -> None:
    response = client.post(
        "/api/auth/login",
        json={"username": "wrong", "password": "wrong"},
    )
    assert response.status_code == 401


def test_auth_ping_succeeds_after_login_and_fails_after_logout(client: TestClient) -> None:

    login_response = client.post(
        "/api/auth/login",
        json={"username": "user", "password": "password"},
    )
    assert login_response.status_code == 200

    ping_response = client.get("/api/auth/ping")
    assert ping_response.status_code == 200
    assert ping_response.json() == {"status": "ok", "username": "user"}

    logout_response = client.post("/api/auth/logout")
    assert logout_response.status_code == 200

    ping_after_logout = client.get("/api/auth/ping")
    assert ping_after_logout.status_code == 401


def test_db_created_on_startup(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    db_path = tmp_path / "pm-startup.db"
    assert not db_path.exists()

    monkeypatch.setenv("PM_DB_PATH", str(db_path))
    with TestClient(app) as test_client:
        response = test_client.get("/api/health")
        assert response.status_code == 200

    assert db_path.exists()


def test_board_requires_auth(client: TestClient) -> None:
    response = client.get("/api/board")
    assert response.status_code == 401

    update_response = client.put("/api/board", json={"invalid": True})
    assert update_response.status_code == 401


def test_board_read_and_update_for_authenticated_user(client: TestClient) -> None:
    login_response = client.post(
        "/api/auth/login",
        json={"username": "user", "password": "password"},
    )
    assert login_response.status_code == 200

    initial = client.get("/api/board")
    assert initial.status_code == 200
    board = initial.json()
    assert board["schemaVersion"] == 1

    board["columns"][0]["title"] = "Inbox"
    update = client.put("/api/board", json=board)
    assert update.status_code == 200

    refreshed = client.get("/api/board")
    assert refreshed.status_code == 200
    assert refreshed.json()["columns"][0]["title"] == "Inbox"


def test_board_update_rejects_invalid_payload(client: TestClient) -> None:
    login_response = client.post(
        "/api/auth/login",
        json={"username": "user", "password": "password"},
    )
    assert login_response.status_code == 200

    response = client.put("/api/board", json={"schemaVersion": 1})
    assert response.status_code == 422
