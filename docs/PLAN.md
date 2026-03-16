# Project Execution Plan

This plan is the source of truth for delivery order, test gates, and acceptance criteria.

## Decisions already confirmed

- Auth for MVP will use a simple server-managed session cookie.
- Credentials are fixed to `user` / `password` for MVP.
- SQLite persistence will store one Kanban board JSON blob per user.
- This document must be approved before implementation proceeds.

## Part 1: Plan and baseline documentation

### Checklist

- [x] Expand `docs/PLAN.md` into detailed implementation checklists with tests and success criteria.
- [x] Create `frontend/AGENTS.md` that documents the existing frontend architecture, behavior, and test surface.
- [x] Share this plan with the user and capture explicit approval before Part 2 starts.

### Tests

- [ ] N/A (documentation-only part).

### Success criteria

- [x] `docs/PLAN.md` clearly defines executable steps for Parts 2-10.
- [x] Every part has explicit tests and pass criteria.
- [x] `frontend/AGENTS.md` accurately reflects current code (components, state model, and test commands).
- [x] User explicitly approves plan content.

## Part 2: Scaffolding (Docker + FastAPI + scripts)

### Checklist

- [x] Create backend project scaffold in `backend/` using FastAPI and `uv`.
- [x] Add Dockerfile and runtime config to run backend and serve static content.
- [x] Add startup and shutdown scripts for Linux, macOS, and Windows in `scripts/`.
- [x] Implement a minimal backend app with:
- [x] `GET /` returning a static hello-world page.
- [x] `GET /api/health` returning a JSON health response.
- [x] Ensure local run path is documented briefly in `README` or docs.

### Tests

- [x] Container builds successfully.
- [x] Container starts and serves `GET /` (hello world HTML).
- [x] `GET /api/health` returns HTTP 200 with expected JSON.
- [ ] Start/stop scripts launch and stop container reliably on each target OS script.

### Success criteria

- [x] Single command path exists to build and run locally in Docker.
- [x] Hello world page and sample API call both work end-to-end.
- [x] Backend uses FastAPI and Python dependencies via `uv`.

## Part 3: Add frontend static build and serving

### Checklist

- [x] Configure frontend build output for static export that can be served by backend.
- [x] Integrate generated frontend artifacts into backend static serving path at `/`.
- [x] Keep current Kanban demo behavior intact in served build.
- [x] Document build and serve flow.

### Tests

- [x] Frontend unit tests pass.
- [x] Frontend e2e tests pass against served app.
- [x] Backend integration test verifies `/` serves frontend app content.
- [x] Containerized run serves the Kanban UI at `/`.

### Success criteria

- [x] Visiting `/` shows current Kanban demo UI when running through backend container.
- [x] No regression in drag/drop, rename, add card, and delete card behavior.

## Part 4: Dummy sign-in experience

### Checklist

- [x] Add login UI shown at `/` when no valid session cookie exists.
- [x] Implement backend login endpoint validating `user` / `password`.
- [x] Set session cookie on successful login and protect board access.
- [x] Implement logout endpoint and frontend logout flow.
- [x] Keep solution intentionally minimal for MVP (no JWT, no external auth provider).

### Tests

- [x] Backend unit tests for login success/failure and logout.
- [x] Frontend unit/integration tests for login form behavior.
- [x] E2E: unauthenticated user sees login, authenticated user sees board, logout returns to login.
- [x] Session cookie required for protected board/API access.

### Success criteria

- [x] Only authenticated session sees Kanban board.
- [x] Logout fully clears session access.
- [x] Dummy credentials behavior is deterministic and documented.

## Part 5: Database modeling (JSON board persistence)

### Checklist

- [x] Propose and document SQLite schema in `docs/`.
- [x] Model one board JSON blob per user record/board row.
- [x] Define migration/initialization behavior when DB file does not exist.
- [x] Include sample JSON shape and versioning field for future migrations.
- [x] Get explicit user approval of schema and persistence approach before Part 6 coding.

### Tests

- [x] N/A for coding tests until schema is approved.

### Success criteria

- [x] Clear schema document exists with table definitions and rationale.
- [x] CRUD implications for board JSON are documented.
- [x] User sign-off captured before implementation.

## Part 6: Backend Kanban API + persistence

### Checklist

- [x] Implement DB initialization on app startup if SQLite file is missing.
- [x] Add API endpoints for reading and updating the signed-in user's board.
- [x] Validate request/response payloads with typed models.
- [x] Ensure updates only affect authenticated user's board.
- [x] Add backend tests for success and failure paths.

### Tests

- [x] Unit tests for data access layer.
- [x] API tests for auth enforcement.
- [x] API tests for read/update behavior and invalid payload handling.
- [x] Startup test confirms DB creation when absent.

### Success criteria

- [x] Authenticated user can fetch and update their persisted board.
- [x] Data survives app restart via SQLite file.
- [x] Unauthorized access is blocked consistently.

## Part 7: Frontend + backend integration

### Checklist

- [x] Replace frontend local state bootstrap with backend-loaded board data.
- [x] Wire board edits (rename/move/add/delete) to backend persistence API.
- [x] Add loading, error, and optimistic/confirm update behavior appropriate for MVP.
- [x] Ensure UI remains responsive and consistent after refresh/reload.

### Tests

- [x] Frontend unit tests for API integration paths.
- [x] Integration tests with mocked API error cases.
- [x] E2E test proving board changes persist after reload.

### Success criteria

- [x] Board state is truly persistent and user-scoped.
- [x] Reloading page restores latest board from backend.
- [x] Existing interactions remain stable.

## Part 8: AI connectivity (SiliconFlow)

### Checklist

- [x] Add backend AI client integration using `SILICONFLOW_API_KEY` from root `.env`.
- [x] Configure model to `Qwen/Qwen2.5-7B-Instruct`.
- [x] Add a minimal backend test endpoint or service invocation for connectivity validation.
- [x] Handle missing key and upstream failure states gracefully.

### Tests

- [x] Connectivity test executes prompt `2+2` and verifies non-error response.
- [x] Unit tests cover missing/invalid API key behavior.
- [x] Integration test covers upstream error mapping.

### Success criteria

- [x] Backend can successfully call SiliconFlow with configured model.
- [x] Failure cases return clear, non-crashing API responses.

### Sign-off

- [x] Part 8 complete. 21 backend tests passing.

## Part 9: Structured output for chat + board updates

### Checklist

- [x] Define structured output JSON schema for:
- [x] Assistant reply text.
- [x] Optional board update payload.
- [x] Apply AI-generated board updates only when payload validates.
- [x] Include current board JSON, user message, and conversation history in AI request.
- [x] Persist board updates atomically when accepted.

### Tests

- [x] Unit tests for schema validation and rejection of malformed outputs.
- [x] Integration tests for no-update and update responses.
- [x] Safety test: invalid AI update does not corrupt stored board.

### Success criteria

- [x] Chat response is returned every time.
- [x] Valid structured update modifies board and persists.
- [x] Invalid update is safely ignored with clear error/reporting path.

### Sign-off

- [x] Part 9 complete. 29 backend tests passing.

## Part 10: Sidebar AI chat UI and auto-refresh board

### Checklist

- [x] Add sidebar chat UI integrated into board screen.
- [x] Send user prompts and show conversation history in UI.
- [x] Apply board changes from AI responses and refresh board view automatically.
- [x] Handle loading, error, and retry states with clear UX.
- [x] Maintain responsive behavior on desktop and mobile.

### Tests

- [x] Frontend component tests for chat UI states.
- [x] Integration tests for board refresh after AI update.
- [x] E2E tests covering chat-only response and chat-with-board-update response.

### Success criteria

- [x] Users can chat with AI in sidebar while managing board.
- [x] AI-triggered board changes appear without manual refresh.
- [x] Core board interactions remain reliable alongside chat.

### Sign-off

- [x] Part 10 complete. 18 frontend unit tests + 7 e2e tests + 29 backend tests all passing.

## Global quality gates

- [ ] Keep implementation simple and avoid unnecessary abstractions.
- [ ] Maintain concise documentation.
- [ ] Root-cause analysis required before applying any bug fix.
- [ ] Run relevant automated tests before marking each part complete.