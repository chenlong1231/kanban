"""Tests for Part 8: AI connectivity (SiliconFlow)."""

from pathlib import Path
from unittest.mock import MagicMock, patch

import httpx
import pytest
from fastapi.testclient import TestClient

from app import ai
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


def _make_success_mock() -> MagicMock:
    mock_resp = MagicMock()
    mock_resp.json.return_value = {
        "id": "chatcmpl-test",
        "object": "chat.completion",
        "choices": [
            {
                "index": 0,
                "message": {"role": "assistant", "content": "4"},
                "finish_reason": "stop",
            }
        ],
    }
    mock_resp.raise_for_status = MagicMock()
    return mock_resp


# ---------------------------------------------------------------------------
# Endpoint auth
# ---------------------------------------------------------------------------


def test_ai_ping_requires_auth(client: TestClient) -> None:
    response = client.post("/api/ai/ping")
    assert response.status_code == 401


# ---------------------------------------------------------------------------
# Endpoint — happy path (mocked upstream)
# ---------------------------------------------------------------------------


def test_ai_ping_returns_ok_with_mocked_upstream(
    logged_in_client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("SILICONFLOW_API_KEY", "test-key")
    with patch("app.ai.httpx.post", return_value=_make_success_mock()):
        response = logged_in_client.post("/api/ai/ping")

    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert "response" in data
    assert data["response"]["choices"][0]["message"]["content"] == "4"


# ---------------------------------------------------------------------------
# Endpoint — missing API key → 503
# ---------------------------------------------------------------------------


def test_ai_ping_missing_key_returns_503(
    logged_in_client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.delenv("SILICONFLOW_API_KEY", raising=False)
    response = logged_in_client.post("/api/ai/ping")
    assert response.status_code == 503
    assert "SILICONFLOW_API_KEY" in response.json()["detail"]


# ---------------------------------------------------------------------------
# Endpoint — upstream HTTP error → 502
# ---------------------------------------------------------------------------


def test_ai_ping_upstream_http_error_returns_502(
    logged_in_client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("SILICONFLOW_API_KEY", "test-key")
    mock_request = httpx.Request("POST", "https://api.siliconflow.cn/v1/chat/completions")
    mock_response = httpx.Response(500, request=mock_request)

    with patch("app.ai.httpx.post") as mock_post:
        mock_post.side_effect = httpx.HTTPStatusError(
            "Internal Server Error", request=mock_request, response=mock_response
        )
        response = logged_in_client.post("/api/ai/ping")

    assert response.status_code == 502
    assert "upstream" in response.json()["detail"].lower()


# ---------------------------------------------------------------------------
# Endpoint — network/request error → 502
# ---------------------------------------------------------------------------


def test_ai_ping_request_error_returns_502(
    logged_in_client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("SILICONFLOW_API_KEY", "test-key")
    with patch("app.ai.httpx.post") as mock_post:
        mock_post.side_effect = httpx.ConnectError("Connection refused")
        response = logged_in_client.post("/api/ai/ping")

    assert response.status_code == 502


# ---------------------------------------------------------------------------
# Unit tests for ai module directly
# ---------------------------------------------------------------------------


def test_get_api_key_raises_when_missing(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("SILICONFLOW_API_KEY", raising=False)
    with pytest.raises(ai.MissingAPIKeyError):
        ai.get_api_key()


def test_get_api_key_returns_value(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("SILICONFLOW_API_KEY", "my-secret-key")
    assert ai.get_api_key() == "my-secret-key"


def test_chat_raises_missing_key_error(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("SILICONFLOW_API_KEY", raising=False)
    with pytest.raises(ai.MissingAPIKeyError):
        ai.chat([{"role": "user", "content": "hello"}])


def test_chat_raises_upstream_error_on_http_failure(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("SILICONFLOW_API_KEY", "test-key")
    mock_request = httpx.Request("POST", "https://api.siliconflow.cn/v1/chat/completions")
    mock_response = httpx.Response(401, request=mock_request)

    with patch("app.ai.httpx.post") as mock_post:
        mock_post.side_effect = httpx.HTTPStatusError(
            "Unauthorized", request=mock_request, response=mock_response
        )
        with pytest.raises(ai.UpstreamAIError) as exc_info:
            ai.chat([{"role": "user", "content": "hello"}])

    assert exc_info.value.status_code == 401


def test_chat_raises_upstream_error_on_request_failure(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("SILICONFLOW_API_KEY", "test-key")
    with patch("app.ai.httpx.post") as mock_post:
        mock_post.side_effect = httpx.ConnectError("timeout")
        with pytest.raises(ai.UpstreamAIError):
            ai.chat([{"role": "user", "content": "hello"}])


def test_chat_passes_correct_payload(monkeypatch: pytest.MonkeyPatch) -> None:
    """Verify the request body and headers are correctly assembled."""
    monkeypatch.setenv("SILICONFLOW_API_KEY", "my-key")
    with patch("app.ai.httpx.post", return_value=_make_success_mock()) as mock_post:
        ai.chat([{"role": "user", "content": "2+2"}])

    call_kwargs = mock_post.call_args
    assert call_kwargs.kwargs["json"]["model"] == ai.DEFAULT_MODEL
    assert call_kwargs.kwargs["headers"]["Authorization"] == "Bearer my-key"
    assert call_kwargs.kwargs["json"]["messages"] == [{"role": "user", "content": "2+2"}]
