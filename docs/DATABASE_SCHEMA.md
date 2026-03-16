# Database Schema Proposal (Part 5)

## Scope

This proposal covers MVP persistence for:
- fixed-credential login (`user` / `password`) with future multi-user support
- one Kanban board JSON blob per user

Out of scope for this phase:
- AI conversation persistence
- board history/version audit logs
- multi-board per user UX (schema keeps room for this later)

## Database engine and file

- Engine: SQLite
- Suggested DB file: `backend/data/pm.db`
- File and parent directory should be created automatically at app startup if missing

## Schema (DDL)

```sql
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS boards (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL UNIQUE,
  board_json TEXT NOT NULL,
  schema_version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CHECK (json_valid(board_json))
);

CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
CREATE INDEX IF NOT EXISTS idx_boards_user_id ON boards(user_id);
```

## Why this structure

- `users` table is normalized and future-safe for multiple users.
- `boards` uses one JSON blob per user (`UNIQUE(user_id)`), matching MVP requirement.
- `schema_version` on row allows future migrations without guessing payload shape.
- `json_valid` check protects against malformed JSON writes.

## Initialization and bootstrap behavior

On backend startup:
1. Ensure DB directory exists.
2. Open SQLite connection.
3. Execute DDL with `CREATE TABLE IF NOT EXISTS`.
4. Ensure default MVP user exists:
- `username = user`
- `password_hash` generated from `password` (do not store plain text).
5. Ensure one board row exists for that user:
- if missing, insert with default board JSON (same logical content as current frontend initial board).

## JSON payload shape (schema_version = 1)

```json
{
  "schemaVersion": 1,
  "columns": [
    { "id": "col-backlog", "title": "Backlog", "cardIds": ["card-1", "card-2"] },
    { "id": "col-discovery", "title": "Discovery", "cardIds": ["card-3"] },
    { "id": "col-progress", "title": "In Progress", "cardIds": ["card-4", "card-5"] },
    { "id": "col-review", "title": "Review", "cardIds": ["card-6"] },
    { "id": "col-done", "title": "Done", "cardIds": ["card-7", "card-8"] }
  ],
  "cards": {
    "card-1": { "id": "card-1", "title": "Align roadmap themes", "details": "Draft quarterly themes with impact statements and metrics." }
  }
}
```

Notes:
- `schemaVersion` inside JSON is intentionally duplicated with DB `schema_version` for safer migrations.
- Card/column IDs remain string-based to match existing frontend behavior.

## CRUD implications for Part 6

Read board:
- resolve authenticated user id from session
- `SELECT board_json, schema_version FROM boards WHERE user_id = ?`

Update board:
- validate incoming board payload shape
- serialize JSON
- `UPDATE boards SET board_json = ?, schema_version = ?, updated_at = now WHERE user_id = ?`
- if row missing unexpectedly, insert instead (defensive upsert behavior)

Auth coupling:
- auth system maps session -> username -> user id
- all board access is scoped by `user_id`

## Migration strategy (forward)

For schema_version bump:
1. Add migration function per version step.
2. Read board row and inspect `schema_version` (row) and `schemaVersion` (JSON).
3. Migrate payload in memory until latest version.
4. Write back updated payload + new `schema_version`.

## Decision requested

Proposed approval targets:
1. Keep `users` + `boards` two-table design.
2. Keep one board row per user (`UNIQUE(user_id)`).
3. Store board as JSON string with `json_valid` check.
4. Use `schema_version = 1` now with explicit migration path.
