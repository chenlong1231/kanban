# Frontend Code Guide

This file describes the current frontend-only MVP that exists in `frontend/`.

## Stack

- Next.js App Router (`next@16`) with React 19 and TypeScript.
- Tailwind CSS v4 plus custom CSS variables in `src/app/globals.css`.
- Drag and drop powered by `@dnd-kit/core` and `@dnd-kit/sortable`.
- Unit tests with Vitest + Testing Library.
- E2E tests with Playwright.

## Entry points

- `src/app/layout.tsx` configures global fonts (`Space_Grotesk`, `Manrope`) and metadata.
- `src/app/page.tsx` renders `<KanbanBoard />`.
- `src/app/globals.css` defines the visual theme and shared CSS variables.

## Board architecture

- `src/components/KanbanBoard.tsx`
- Holds board state in component state (`BoardData`) initialized from `initialData`.
- Configures drag sensors and handles drag start/end.
- Supports column rename, card add, and card delete.
- Renders 5 fixed columns and a drag overlay preview.

- `src/components/KanbanColumn.tsx`
- Represents one droppable column.
- Uses `SortableContext` for vertical card ordering.
- Allows inline column title editing.
- Shows `NewCardForm` and card list.

- `src/components/KanbanCard.tsx`
- Represents one sortable card with title/details and remove action.

- `src/components/NewCardForm.tsx`
- Local open/closed state for add-card form.
- Validates non-empty card title.

- `src/components/KanbanCardPreview.tsx`
- Lightweight preview used inside drag overlay.

## Domain utilities

- `src/lib/kanban.ts`
- Types: `Card`, `Column`, `BoardData`.
- `initialData`: seeded five-column board.
- `moveCard`: pure function handling reorder/move logic.
- `createId`: helper for new card IDs.

## Current behavior

- Five columns exist by default (loaded from backend) and can be renamed inline.
- Cards can be dragged within a column and across columns.
- Users can add and remove cards.
- All mutations are auto-saved to `PUT /api/board` with a 500 ms debounce.
- Board state persists across reloads via the backend SQLite store.
- Session-cookie auth gate: unauthenticated users see login; authenticated users see board + logout.

## Test surface

- Unit/component tests:
- `src/components/KanbanBoard.test.tsx`
- `src/lib/kanban.test.ts`

- E2E tests:
- `tests/kanban.spec.ts`
- Covers initial load, add card, and drag/drop between columns.

## Useful commands

```bash
npm run dev
npm run test:unit
npm run test:e2e
npm run test:all
```

## Constraints for upcoming integration

- Keep existing interaction patterns stable while introducing backend data.
- Preserve current visual style unless an explicit design change is requested.
- Avoid over-engineering and keep implementation straightforward.
