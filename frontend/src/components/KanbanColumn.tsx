import clsx from "clsx";
import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import type { Card, Column } from "@/lib/kanban";
import { KanbanCard } from "@/components/KanbanCard";
import { NewCardForm } from "@/components/NewCardForm";

type KanbanColumnProps = {
  column: Column;
  cards: Card[];
  onRename: (columnId: string, title: string) => void;
  onAddCard: (columnId: string, title: string, details: string) => void;
  onDeleteCard: (columnId: string, cardId: string) => void;
  accentColor: string;
};

export const KanbanColumn = ({
  column,
  cards,
  onRename,
  onAddCard,
  onDeleteCard,
  accentColor,
}: KanbanColumnProps) => {
  const { setNodeRef, isOver } = useDroppable({ id: column.id });

  return (
    <section
      ref={setNodeRef}
      className={clsx(
        "flex min-h-[540px] flex-col rounded-[28px] border border-[var(--stroke)] bg-[rgba(255,253,248,0.88)] p-4 shadow-[var(--shadow-soft)] transition duration-200",
        isOver && "border-[var(--stroke-strong)] bg-[rgba(255,255,255,0.98)] ring-2 ring-[rgba(43,134,197,0.2)]"
      )}
      data-testid={`column-${column.id}`}
    >
      <div className="flex items-start justify-between gap-3 rounded-[24px] border border-[var(--stroke)] bg-[rgba(255,255,255,0.68)] p-4">
        <div className="w-full">
          <div className="flex items-center gap-3">
            <div
              className="h-2.5 w-11 rounded-full"
              style={{ backgroundColor: accentColor }}
            />
            <span className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--ink-soft)]">
              {cards.length} cards
            </span>
          </div>
          <input
            value={column.title}
            onChange={(event) => onRename(column.id, event.target.value)}
            className="mt-3 w-full bg-transparent font-display text-xl font-semibold text-[var(--ink-strong)] outline-none"
            aria-label="Column title"
          />
        </div>
      </div>

      <div className="mt-4 flex flex-1 flex-col gap-3">
        <SortableContext items={column.cardIds} strategy={verticalListSortingStrategy}>
          {cards.map((card) => (
            <KanbanCard
              key={card.id}
              card={card}
              onDelete={(cardId) => onDeleteCard(column.id, cardId)}
            />
          ))}
        </SortableContext>
        {cards.length === 0 && (
          <div className="flex flex-1 items-center justify-center rounded-[24px] border border-dashed border-[var(--stroke-strong)] bg-[rgba(255,255,255,0.36)] px-4 py-8 text-center">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[var(--ink-soft)]">
                Quiet lane
              </p>
              <p className="mt-2 text-sm leading-6 text-[var(--ink-soft)]">
                Drop a card here or start a new task below.
              </p>
            </div>
          </div>
        )}
      </div>

      <NewCardForm onAdd={(title, details) => onAddCard(column.id, title, details)} />
    </section>
  );
};
