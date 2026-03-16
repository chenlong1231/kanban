import json
from contextlib import asynccontextmanager
from pathlib import Path
from secrets import token_urlsafe
from typing import Annotated, Any

from dotenv import load_dotenv
from fastapi import Cookie, Depends, FastAPI, HTTPException, Response, status
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from app import ai
from app.db import (
  get_board_for_user,
  initialize_database,
  upsert_board_for_user,
  user_exists,
  verify_user_credentials,
)


@asynccontextmanager
async def lifespan(_: FastAPI):
    # Load pm/.env so SILICONFLOW_API_KEY is available without manual export.
    # override=False means existing env vars (e.g. Docker -e flags) win.
    _env_file = Path(__file__).resolve().parents[2] / ".env"
    load_dotenv(_env_file, override=False)
    initialize_database()
    yield


app = FastAPI(title="PM MVP Backend", lifespan=lifespan)

SESSION_COOKIE = "pm_session"
# In-memory server-side session store for MVP.
active_sessions: dict[str, str] = {}


class LoginRequest(BaseModel):
  username: str
  password: str


class CardPayload(BaseModel):
  id: str
  title: str
  details: str


class ColumnPayload(BaseModel):
  id: str
  title: str
  cardIds: list[str]


class BoardPayload(BaseModel):
  schemaVersion: int
  columns: list[ColumnPayload]
  cards: dict[str, CardPayload]


class AIStructuredOutput(BaseModel):
  reply: str
  boardUpdate: BoardPayload | None = None


class ChatRequest(BaseModel):
  message: str
  history: list[dict[str, str]] = []


class ChatResponse(BaseModel):
  reply: str
  boardUpdated: bool
  board: dict | None = None


BOARD_SYSTEM_PROMPT = (
    "You are a Kanban board assistant. You help users manage their project board.\n\n"
    "Always respond with a single valid JSON object — no markdown fences — with this shape:\n"
    '{"reply": "<your text response>", "boardUpdate": null}\n'
    "or, when making board changes:\n"
    '{"reply": "<your text response>", "boardUpdate": {<complete new board>}}\n\n'
    "Board schema:\n"
    '{"schemaVersion": 1, "columns": [{"id": "...", "title": "...", "cardIds": ["..."]}], '
    '"cards": {"<id>": {"id": "...", "title": "...", "details": "..."}}}\n\n'
    "Rules:\n"
    "- reply must be a friendly explanation of what you did or what you recommend.\n"
    "- boardUpdate must be the COMPLETE new board if making any changes (not a partial diff).\n"
    "- boardUpdate must be null when no changes are needed.\n"
    "- Never drop cards that should remain on the board.\n"
    "- Output only the raw JSON object."
)


def _require_user(session_id: Annotated[str | None, Cookie(alias=SESSION_COOKIE)] = None) -> str:
    if not session_id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")

    username = active_sessions.get(session_id)
    if not username or not user_exists(username):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")

    return username


def _resolve_static_dir() -> Path:
    # Docker runtime path is /app/static. Local fallback is pm/frontend/out.
    candidates = [
        Path("/app/static"),
        Path(__file__).resolve().parents[2] / "frontend" / "out",
    ]
    for candidate in candidates:
        if (candidate / "index.html").exists():
            return candidate
    return Path()


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/api/auth/login")
def login(payload: LoginRequest, response: Response) -> dict[str, str]:
    if not verify_user_credentials(payload.username, payload.password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")

    session_id = token_urlsafe(32)
    active_sessions[session_id] = payload.username
    response.set_cookie(
        key=SESSION_COOKIE,
        value=session_id,
        httponly=True,
        samesite="lax",
        secure=False,
        path="/",
    )
    return {"username": payload.username}


@app.post("/api/auth/logout")
def logout(
    response: Response,
    session_id: Annotated[str | None, Cookie(alias=SESSION_COOKIE)] = None,
) -> dict[str, str]:
    if session_id:
        active_sessions.pop(session_id, None)
    response.delete_cookie(key=SESSION_COOKIE, path="/")
    return {"status": "ok"}


@app.get("/api/auth/me")
def me(username: str = Depends(_require_user)) -> dict[str, str]:
    return {"username": username}


@app.get("/api/auth/ping")
def auth_ping(username: str = Depends(_require_user)) -> dict[str, str]:
  return {"status": "ok", "username": username}


@app.get("/api/board")
def get_board(username: str = Depends(_require_user)) -> dict:
  board = get_board_for_user(username)
  if not board:
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Board not found")
  return board


@app.put("/api/board")
def update_board(payload: BoardPayload, username: str = Depends(_require_user)) -> dict:
  upsert_board_for_user(username, payload.model_dump())
  return payload.model_dump()


@app.post("/api/chat")
def chat_endpoint(payload: ChatRequest, username: str = Depends(_require_user)) -> ChatResponse:
    board = get_board_for_user(username)
    if not board:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Board not found")

    messages: list[dict[str, str]] = [
        {"role": "system", "content": BOARD_SYSTEM_PROMPT},
        {
            "role": "user",
            "content": f"Current board state:\n{json.dumps(board, indent=2)}",
        },
        {"role": "assistant", "content": "Understood. Ready to help with your board."},
        *payload.history,
        {"role": "user", "content": payload.message},
    ]

    try:
        raw = ai.chat(messages)
    except ai.MissingAPIKeyError:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="AI service not configured: SILICONFLOW_API_KEY is missing",
        )
    except ai.UpstreamAIError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"AI upstream error: {exc}",
        )

    try:
        content = raw["choices"][0]["message"]["content"]
    except (KeyError, IndexError):
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Unexpected response shape from AI service",
        )

    # Parse reply text; fall back to raw content on JSON decode failure.
    try:
        parsed = json.loads(content)
        reply_text = str(parsed.get("reply", content))
    except (json.JSONDecodeError, AttributeError):
        return ChatResponse(reply=content, boardUpdated=False, board=None)

    # Validate and persist board update only when present and schema-valid.
    board_updated = False
    new_board: dict | None = None
    raw_update = parsed.get("boardUpdate")
    if raw_update is not None:
        try:
            board_payload = BoardPayload.model_validate(raw_update)
            new_board_data = board_payload.model_dump()
            upsert_board_for_user(username, new_board_data)
            board_updated = True
            new_board = new_board_data
        except Exception:
            pass  # Invalid update; leave existing board untouched.

    return ChatResponse(reply=reply_text, boardUpdated=board_updated, board=new_board)


@app.post("/api/ai/ping")
def ai_ping(username: str = Depends(_require_user)) -> dict[str, Any]:
    """Connectivity check: sends a minimal prompt to SiliconFlow and returns the raw response."""
    try:
        result = ai.chat([{"role": "user", "content": "2+2"}])
        return {"status": "ok", "response": result}
    except ai.MissingAPIKeyError:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="AI service not configured: SILICONFLOW_API_KEY is missing",
        )
    except ai.UpstreamAIError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"AI upstream error: {exc}",
        )


_static_dir = _resolve_static_dir()

if _static_dir.exists():
    app.mount("/", StaticFiles(directory=str(_static_dir), html=True), name="frontend")
else:
    @app.get("/", response_class=HTMLResponse)
    def root() -> str:
        return """
<!doctype html>
<html lang=\"en\">
  <head>
    <meta charset=\"utf-8\" />
    <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\" />
    <title>PM MVP Backend</title>
  </head>
  <body style=\"font-family: sans-serif; margin: 2rem;\">
    <h1>PM MVP Backend: Hello world</h1>
    <p>Try the API endpoint:</p>
    <pre>GET /api/health</pre>
  </body>
</html>
""".strip()
