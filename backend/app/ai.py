"""SiliconFlow AI client.

Reads SILICONFLOW_API_KEY from the environment (populated by pm/.env at
startup via python-dotenv).  All public functions raise typed exceptions so
callers can map them to appropriate HTTP status codes.
"""

import os
from typing import Any

import httpx

SILICONFLOW_BASE_URL = "https://api.siliconflow.cn/v1"
DEFAULT_MODEL = "Qwen/Qwen2.5-7B-Instruct"


class AIError(Exception):
    """Base exception for AI client errors."""


class MissingAPIKeyError(AIError):
    """Raised when SILICONFLOW_API_KEY is absent or empty."""


class UpstreamAIError(AIError):
    """Raised when the upstream AI service returns an error response."""

    def __init__(self, message: str, status_code: int | None = None) -> None:
        super().__init__(message)
        self.status_code = status_code


def get_api_key() -> str:
    key = os.getenv("SILICONFLOW_API_KEY", "").strip()
    if not key:
        raise MissingAPIKeyError("SILICONFLOW_API_KEY is not set")
    return key


def chat(
    messages: list[dict[str, str]],
    *,
    model: str = DEFAULT_MODEL,
    api_key: str | None = None,
) -> dict[str, Any]:
    """Send a chat completion request to SiliconFlow.

    Args:
        messages: OpenAI-style message list, e.g. [{"role": "user", "content": "..."}].
        model: Override the default model.
        api_key: Explicit key; falls back to SILICONFLOW_API_KEY env var.

    Returns:
        Raw JSON response dict from the API.

    Raises:
        MissingAPIKeyError: Key is not configured.
        UpstreamAIError: Upstream returned an HTTP error or the request failed.
    """
    key = api_key if api_key is not None else get_api_key()

    try:
        response = httpx.post(
            f"{SILICONFLOW_BASE_URL}/chat/completions",
            headers={
                "Authorization": f"Bearer {key}",
                "Content-Type": "application/json",
            },
            json={"model": model, "messages": messages},
            timeout=30.0,
        )
        response.raise_for_status()
    except httpx.HTTPStatusError as exc:
        raise UpstreamAIError(
            f"SiliconFlow returned HTTP {exc.response.status_code}",
            status_code=exc.response.status_code,
        ) from exc
    except httpx.RequestError as exc:
        raise UpstreamAIError(f"Request to SiliconFlow failed: {exc}") from exc

    return response.json()
