"use client";

import { useMemo, useEffect, useRef, useState } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  closestCorners,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { KanbanColumn } from "@/components/KanbanColumn";
import { KanbanCardPreview } from "@/components/KanbanCardPreview";
import { createId, initialData, moveCard, type BoardData } from "@/lib/kanban";

type Props = {
  initialBoard?: BoardData;
  externalBoard?: BoardData;
  onSave?: (board: BoardData) => Promise<void>;
};

export const KanbanBoard = ({ initialBoard, externalBoard, onSave }: Props) => {
  const [board, setBoard] = useState<BoardData>(() => initialBoard ?? initialData);
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "error">("idle");

  const isFirstRender = useRef(true);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isExternalUpdate = useRef(false);
  const lastExternalBoardRef = useRef<BoardData | undefined>(undefined);

  useEffect(() => {
    if (!externalBoard || externalBoard === lastExternalBoardRef.current) return;
    lastExternalBoardRef.current = externalBoard;
    isExternalUpdate.current = true;
    setBoard(externalBoard);
  }, [externalBoard]);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    if (isExternalUpdate.current) {
      isExternalUpdate.current = false;
      return;
    }
    if (!onSave) return;

    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    setSaveStatus("saving");
    saveTimerRef.current = setTimeout(() => {
      onSave(board)
        .then(() => setSaveStatus("idle"))
        .catch(() => setSaveStatus("error"));
    }, 500);

    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [board]);

  useEffect(() => {
    if (saveStatus !== "error") return;
    const t = setTimeout(() => setSaveStatus("idle"), 3000);
    return () => clearTimeout(t);
  }, [saveStatus]);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    })
  );

  const cardsById = useMemo(() => board.cards, [board.cards]);
  const totalCards = board.columns.reduce((sum, column) => sum + column.cardIds.length, 0);
  const accentColors = ["#e56c49", "#2b86c5", "#d6aa37", "#3fa08c", "#9b6ccf"];

  const handleDragStart = (event: DragStartEvent) => {
    setActiveCardId(event.active.id as string);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveCardId(null);

    if (!over || active.id === over.id) {
      return;
    }

    setBoard((prev) => ({
      ...prev,
      columns: moveCard(prev.columns, active.id as string, over.id as string),
    }));
  };

  const handleRenameColumn = (columnId: string, title: string) => {
    setBoard((prev) => ({
      ...prev,
      columns: prev.columns.map((column) =>
        column.id === columnId ? { ...column, title } : column
      ),
    }));
  };

  const handleAddCard = (columnId: string, title: string, details: string) => {
    const id = createId("card");
    setBoard((prev) => ({
      ...prev,
      cards: {
        ...prev.cards,
        [id]: { id, title, details: details || "No details yet." },
      },
      columns: prev.columns.map((column) =>
        column.id === columnId
          ? { ...column, cardIds: [...column.cardIds, id] }
          : column
      ),
    }));
  };

  const handleDeleteCard = (columnId: string, cardId: string) => {
    setBoard((prev) => ({
      ...prev,
      cards: Object.fromEntries(
        Object.entries(prev.cards).filter(([id]) => id !== cardId)
      ),
      columns: prev.columns.map((column) =>
        column.id === columnId
          ? {
              ...column,
              cardIds: column.cardIds.filter((id) => id !== cardId),
            }
          : column
      ),
    }));
  };

  const activeCard = activeCardId ? cardsById[activeCardId] : null;

  return (
    <div className="relative overflow-hidden rounded-[32px] border border-[var(--stroke)] bg-[rgba(255,255,255,0.36)]">
      <div className="pointer-events-none absolute left-0 top-0 h-[420px] w-[420px] -translate-x-1/3 -translate-y-1/3 rounded-full bg-[radial-gradient(circle,_rgba(43,134,197,0.22)_0%,_rgba(43,134,197,0.05)_55%,_transparent_70%)]" />
      <div className="pointer-events-none absolute bottom-0 right-0 h-[520px] w-[520px] translate-x-1/4 translate-y-1/4 rounded-full bg-[radial-gradient(circle,_rgba(229,108,73,0.18)_0%,_rgba(229,108,73,0.05)_55%,_transparent_75%)]" />

      <main className="relative mx-auto flex min-h-full max-w-[1500px] flex-col gap-8 px-4 py-4 sm:px-6 sm:py-6">
        <header className="flex flex-col gap-6 rounded-[30px] border border-[var(--stroke)] bg-[rgba(255,252,246,0.82)] p-6 shadow-[var(--shadow-soft)] backdrop-blur sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.35em] text-[var(--ink-soft)]">
                Delivery board
              </p>
              <h1 className="mt-3 font-display text-4xl font-semibold text-[var(--ink-strong)]">
                Kanban Studio
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-7 text-[var(--ink-soft)]">
                A clear project runway for the week ahead. Shape priorities, move
                work between stages, and keep the signal high without drowning the
                team in tooling.
              </p>
            </div>

            <div className="grid min-w-[240px] gap-3 rounded-[28px] border border-[var(--stroke)] bg-[rgba(255,255,255,0.58)] p-4 sm:min-w-[280px]">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[var(--ink-soft)]">
                  Board pulse
                </p>
                <p className="mt-2 text-lg font-semibold text-[var(--ink-strong)]">
                  {board.columns.length} lanes, {totalCards} live cards
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <span className="rounded-full bg-[rgba(229,108,73,0.12)] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-coral)]">
                  Drag to reprioritize
                </span>
                <span className="rounded-full bg-[rgba(63,160,140,0.12)] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent-mint)]">
                  AI assisted
                </span>
              </div>
              <div className="rounded-2xl border border-[var(--stroke)] bg-[var(--surface)] px-4 py-3">
                <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[var(--ink-soft)]">
                  Sync
                </p>
                <p className="mt-1 text-sm font-medium text-[var(--ink-strong)]">
                  Autosave is watching every board change.
                </p>
              </div>
              <div aria-live="polite">
                {saveStatus === "saving" && (
                  <p className="text-xs font-medium text-[var(--accent-sky)]">
                    Saving changes...
                  </p>
                )}
                {saveStatus === "error" && (
                  <p className="text-xs font-medium text-red-600">Save failed</p>
                )}
                {saveStatus === "idle" && (
                  <p className="text-xs text-[var(--ink-soft)]">
                    All changes are in sync.
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {board.columns.map((column, index) => (
              <div
                key={column.id}
                className="flex items-center gap-3 rounded-full border border-[var(--stroke)] bg-[rgba(255,255,255,0.56)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-[var(--ink-strong)]"
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: accentColors[index % accentColors.length] }}
                />
                {column.title}
              </div>
            ))}
          </div>
        </header>

        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <section className="grid gap-4 xl:grid-cols-5">
            {board.columns.map((column, index) => (
              <KanbanColumn
                key={column.id}
                column={column}
                cards={column.cardIds.map((cardId) => board.cards[cardId])}
                onRename={handleRenameColumn}
                onAddCard={handleAddCard}
                onDeleteCard={handleDeleteCard}
                accentColor={accentColors[index % accentColors.length]}
              />
            ))}
          </section>
          <DragOverlay>
            {activeCard ? (
              <div className="w-[280px]">
                <KanbanCardPreview card={activeCard} />
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      </main>
    </div>
  );
};
