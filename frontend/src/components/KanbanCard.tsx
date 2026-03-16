import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import clsx from "clsx";
import type { Card } from "@/lib/kanban";

type KanbanCardProps = {
  card: Card;
  onDelete: (cardId: string) => void;
};

export const KanbanCard = ({ card, onDelete }: KanbanCardProps) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: card.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <article
      ref={setNodeRef}
      style={style}
      className={clsx(
        "rounded-[24px] border border-[var(--stroke)] bg-[rgba(255,255,255,0.92)] px-4 py-4 shadow-[var(--shadow-soft)]",
        "transition-all duration-150",
        isDragging && "scale-[1.01] opacity-70 shadow-[0_18px_32px_rgba(27,34,48,0.16)]"
      )}
      {...attributes}
      {...listeners}
      data-testid={`card-${card.id}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--ink-soft)]">
            Task card
          </p>
          <h4 className="mt-2 font-display text-base font-semibold text-[var(--ink-strong)]">
            {card.title}
          </h4>
          <p className="mt-2 text-sm leading-6 text-[var(--ink-soft)]">
            {card.details}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onDelete(card.id)}
          className="rounded-full border border-transparent px-2 py-1 text-xs font-semibold text-[var(--ink-soft)] transition hover:border-[var(--stroke)] hover:bg-[rgba(229,108,73,0.08)] hover:text-[var(--accent-coral)]"
          aria-label={`Delete ${card.title}`}
        >
          Remove
        </button>
      </div>
    </article>
  );
};
