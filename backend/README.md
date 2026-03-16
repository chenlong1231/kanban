# Backend

FastAPI backend for the Project Management MVP.

Part 3 behavior:
- Serves exported Next.js frontend at `/` when static assets are present.
- Falls back to hello-world HTML at `/` when static assets are absent.
- Serves health endpoint at `/api/health`.

Part 4 behavior:
- Session-cookie auth for MVP sign-in.
- Credentials are fixed to `user` / `password`.

Part 6 behavior:
- SQLite database is initialized automatically on startup.
- Authenticated board read/update endpoints persist one board JSON blob per user.

## Local run (without Docker)

```bash
cd backend
uv run uvicorn app.main:app --host 0.0.0.0 --port 8000
```

## Endpoints

- `GET /` returns exported frontend app (or hello-world fallback if frontend export is missing)
- `GET /api/health` returns `{"status":"ok"}`
- `POST /api/auth/login` validates credentials and sets session cookie
- `POST /api/auth/logout` clears session cookie
- `GET /api/auth/me` returns current user for valid session
- `GET /api/board` returns authenticated user's board JSON
- `PUT /api/board` validates and updates authenticated user's board JSON
