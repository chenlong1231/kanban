# Backend Guide

## Purpose

`backend/` contains the FastAPI service for the Project Management MVP.

Current scaffold includes:
- `GET /api/health` returns `{ "status": "ok" }`.
- `GET /` serves exported frontend static assets when available.
- `GET /` falls back to hello-world HTML when frontend export is not present.
- `POST /api/auth/login` validates `user` / `password` and sets a session cookie.
- `POST /api/auth/logout` clears the session cookie.
- `GET /api/auth/me` and `GET /api/auth/ping` require a valid session.
- `GET /api/board` returns the authenticated user's persisted board JSON.
- `PUT /api/board` validates and persists the authenticated user's board JSON.

## Structure

- `app/main.py`: FastAPI app and current endpoints.
- `app/__init__.py`: package marker.
- `pyproject.toml`: Python project metadata and dependencies.
- `README.md`: local backend run instructions and endpoint summary.
- `tests/test_static_serving.py`: integration checks for health and root static serving.

## Runtime

- Docker image uses `uv` for Python package management.
- App is started with `uv run uvicorn app.main:app --host 0.0.0.0 --port 8000`.

## Scope notes

- Keep backend implementation simple and focused on current plan phase.
- Add functionality incrementally per `docs/PLAN.md`.