# Local Runtime (Part 2)

## Docker start/stop scripts

Run from repository root (`pm/`).

### Linux

```bash
./scripts/start_linux.sh
./scripts/stop_linux.sh
```

### macOS

```bash
./scripts/start_macos.sh
./scripts/stop_macos.sh
```

### Windows (PowerShell)

```powershell
./scripts/start_windows.ps1
./scripts/stop_windows.ps1
```

## Verify service

- Root page (Kanban app): `http://127.0.0.1:8000/`
- Health API: `http://127.0.0.1:8000/api/health`
- Auth identity API: `http://127.0.0.1:8000/api/auth/me`
- Board API: `http://127.0.0.1:8000/api/board`

Example API call:

```bash
curl http://127.0.0.1:8000/api/health
```

Auth flow example:

```bash
curl -i -c /tmp/pm_cookie.txt -H 'Content-Type: application/json' \
	-d '{"username":"user","password":"password"}' \
	http://127.0.0.1:8000/api/auth/login

curl -b /tmp/pm_cookie.txt http://127.0.0.1:8000/api/auth/me
curl -b /tmp/pm_cookie.txt http://127.0.0.1:8000/api/board
curl -X POST -b /tmp/pm_cookie.txt -c /tmp/pm_cookie.txt http://127.0.0.1:8000/api/auth/logout
```

## Frontend verification

Run from `frontend/`:

```bash
npm run build
npm run test:unit
npm run test:e2e
```

## Backend verification

Run from `backend/`:

```bash
uv sync --dev
uv run pytest -q
```
