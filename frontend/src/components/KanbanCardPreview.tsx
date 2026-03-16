import type { Card } from "@/lib/kanban";

type KanbanCardPreviewProps = {
  card: Card;
};

export const KanbanCardPreview = ({ card }: KanbanCardPreviewProps) => (
  <article className="rounded-[24px] border border-[var(--stroke)] bg-[rgba(255,255,255,0.96)] px-4 py-4 shadow-[0_18px_32px_rgba(27,34,48,0.18)]">
    <div className="flex items-start justify-between gap-3">
      <div>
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
    </div>
  </article>
);
