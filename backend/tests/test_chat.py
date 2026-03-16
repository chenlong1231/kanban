"""Tests for Part 9: Structured output for chat + board updates."""

import json
from pathlib import Path
from unittest.mock import MagicMock, patch

import httpx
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


@pytest.fixture
def logged_in_client(client: TestClient) -> TestClient:
    resp = client.post("/api/auth/login", json={"username": "user", "password": "password"})
    assert resp.status_code == 200
    return client


def _mock_ai_content(content: str) -> MagicMock:
    mock = MagicMock()
    mock.json.return_value = {
        "id": "chatcmpl-test",
        "choices": [
            {
                "index": 0,
                "message": {"role": "assistant", "content": content},
                "finish_reason": "stop",
            }
        ],
    }
    mock.raise_for_status = MagicMock()
    return mock


# ---------------------------------------------------------------------------
# Auth
# ---------------------------------------------------------------------------


def test_chat_requires_auth(client: TestClient) -> None:
    response = client.post("/api/chat", json={"message": "hello"})
    assert response.status_code == 401


# ---------------------------------------------------------------------------
# Reply-only response (no board update)
# ---------------------------------------------------------------------------


def test_chat_returns_reply_without_board_update(
    logged_in_client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("SILICONFLOW_API_KEY", "test-key")
    ai_content = '{"reply": "Looks good!", "boardUpdate": null}'
    with patch("app.ai.httpx.post", return_value=_mock_ai_content(ai_content)):
        response = logged_in_client.post("/api/chat", json={"message": "How does my board look?"})

    assert response.status_code == 200
    data = response.json()
    assert data["reply"] == "Looks good!"
    assert data["boardUpdated"] is False
    assert data["board"] is None


# ---------------------------------------------------------------------------
# Valid board update is applied and persisted
# ---------------------------------------------------------------------------


def test_chat_applies_valid_board_update(
    logged_in_client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("SILICONFLOW_API_KEY", "test-key")

    board = logged_in_client.get("/api/board").json()
    board["columns"][0]["title"] = "AI-renamed"
    ai_content = json.dumps({"reply": "I renamed the first column.", "boardUpdate": board})

    with patch("app.ai.httpx.post", return_value=_mock_ai_content(ai_content)):
        response = logged_in_client.post("/api/chat", json={"message": "Rename first column"})

    assert response.status_code == 200
    data = response.json()
    assert data["boardUpdated"] is True
    assert data["board"]["columns"][0]["title"] == "AI-renamed"

    # Verify it is actually persisted
    refreshed = logged_in_client.get("/api/board").json()
    assert refreshed["columns"][0]["title"] == "AI-renamed"


# ---------------------------------------------------------------------------
# Safety: invalid board update does NOT corrupt stored board
# ---------------------------------------------------------------------------


def test_chat_invalid_board_update_does_not_corrupt_board(
    logged_in_client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("SILICONFLOW_API_KEY", "test-key")
    # boardUpdate missing required 'columns' and 'cards' fields
    ai_content = '{"reply": "Oops", "boardUpdate": {"schemaVersion": 1}}'
    before = logged_in_client.get("/api/board").json()

    with patch("app.ai.httpx.post", return_value=_mock_ai_content(ai_content)):
        response = logged_in_client.post("/api/chat", json={"message": "Break the board"})

    assert response.status_code == 200
    data = response.json()
    assert data["boardUpdated"] is False
    # Reply text is still surfaced
    assert data["reply"] == "Oops"

    after = logged_in_client.get("/api/board").json()
    assert after == before


# ---------------------------------------------------------------------------
# Malformed JSON from AI: graceful degradation to raw text
# ---------------------------------------------------------------------------


def test_chat_malformed_json_from_ai_returns_raw_text(
    logged_in_client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("SILICONFLOW_API_KEY", "test-key")
    ai_content = "Sorry, I cannot help with that right now."

    with patch("app.ai.httpx.post", return_value=_mock_ai_content(ai_content)):
        response = logged_in_client.post("/api/chat", json={"message": "hello"})

    assert response.status_code == 200
    data = response.json()
    assert data["boardUpdated"] is False
    assert "Sorry" in data["reply"]

    # Board must be unchanged
    board_after = logged_in_client.get("/api/board").json()
    assert board_after["schemaVersion"] == 1


# ---------------------------------------------------------------------------
# Missing API key → 503
# ---------------------------------------------------------------------------


def test_chat_missing_api_key_returns_503(
    logged_in_client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.delenv("SILICONFLOW_API_KEY", raising=False)
    response = logged_in_client.post("/api/chat", json={"message": "hello"})
    assert response.status_code == 503


# ---------------------------------------------------------------------------
# Upstream HTTP error → 502
# ---------------------------------------------------------------------------


def test_chat_upstream_error_returns_502(
    logged_in_client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("SILICONFLOW_API_KEY", "test-key")
    mock_request = httpx.Request("POST", "https://api.siliconflow.cn/v1/chat/completions")
    mock_response = httpx.Response(500, request=mock_request)

    with patch("app.ai.httpx.post") as mock_post:
        mock_post.side_effect = httpx.HTTPStatusError(
            "Server Error", request=mock_request, response=mock_response
        )
        response = logged_in_client.post("/api/chat", json={"message": "hello"})

    assert response.status_code == 502


# ---------------------------------------------------------------------------
# Conversation history is forwarded to the AI
# ---------------------------------------------------------------------------


def test_chat_includes_history_in_ai_request(
    logged_in_client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("SILICONFLOW_API_KEY", "test-key")
    ai_content = '{"reply": "Sure!", "boardUpdate": null}'

    with patch("app.ai.httpx.post", return_value=_mock_ai_content(ai_content)) as mock_post:
        response = logged_in_client.post(
            "/api/chat",
            json={
                "message": "And now?",
                "history": [
                    {"role": "user", "content": "Previous question"},
                    {"role": "assistant", "content": "Previous answer"},
                ],
            },
        )

    assert response.status_code == 200
    sent_messages = mock_post.call_args.kwargs["json"]["messages"]
    contents = [m["content"] for m in sent_messages]
    assert "Previous question" in contents
    assert "And now?" in contents
