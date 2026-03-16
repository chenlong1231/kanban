"use client";

import { FormEvent, useRef, useState } from "react";
import type { BoardData } from "@/lib/kanban";

type Message = { role: "user" | "assistant"; content: string };

type Props = {
  onBoardUpdate: (board: BoardData) => void;
};

export function ChatSidebar({ onBoardUpdate }: Props) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading) return;

    const userMsg: Message = { role: "user", content: trimmed };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);
    setError(null);

    try {
      const history = messages.map((m) => ({ role: m.role, content: m.content }));
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ message: trimmed, history }),
      });

      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { detail?: string };
        setError(data.detail ?? "AI request failed.");
        return;
      }

      const data = (await res.json()) as {
        reply: string;
        boardUpdated: boolean;
        board: BoardData | null;
      };
      setMessages((prev) => [...prev, { role: "assistant", content: data.reply }]);

      if (data.boardUpdated && data.board) {
        onBoardUpdate(data.board);
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
    }
  };

  return (
    <aside
      className="flex h-full min-h-[420px] flex-col rounded-[32px] border border-[var(--stroke)] bg-[rgba(255,252,246,0.84)] shadow-[var(--shadow-soft)] backdrop-blur"
      aria-label="AI chat sidebar"
    >
      <div className="shrink-0 border-b border-[var(--stroke)] px-5 py-5">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[var(--ink-soft)]">
          AI Assistant
        </p>
        <p className="mt-2 font-display text-2xl font-semibold text-[var(--ink-strong)]">
          Board Assistant
        </p>
        <p className="mt-2 text-sm leading-6 text-[var(--ink-soft)]">
          Ask for reshuffles, new cards, or quick board cleanup without leaving the flow.
        </p>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {messages.length === 0 && !loading && (
          <div className="rounded-[24px] border border-dashed border-[var(--stroke-strong)] bg-[rgba(255,255,255,0.5)] p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[var(--ink-soft)]">
              Ready to help
            </p>
            <p className="mt-3 text-sm leading-6 text-[var(--ink-soft)]">
              Ask me to reorganise, rename, or create cards for you.
            </p>
          </div>
        )}
        {messages.map((msg, i) => (
          <div
            key={i}
            className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[88%] rounded-[22px] px-4 py-3 text-sm leading-6 shadow-[var(--shadow-soft)] ${
                msg.role === "user"
                  ? "bg-[var(--ink-strong)] text-white"
                  : "border border-[var(--stroke)] bg-[rgba(255,255,255,0.82)] text-[var(--ink-strong)]"
              }`}
            >
              {msg.content}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="max-w-[88%] rounded-[22px] border border-[var(--stroke)] bg-[rgba(255,255,255,0.82)] px-4 py-3 text-sm text-[var(--ink-soft)] shadow-[var(--shadow-soft)]">
              Thinking…
            </div>
          </div>
        )}
        {error && (
          <p className="text-xs font-medium text-red-600" role="alert">
            {error}
          </p>
        )}
        <div ref={bottomRef} />
      </div>

      <form
        className="shrink-0 flex gap-2 border-t border-[var(--stroke)] p-4"
        onSubmit={handleSubmit}
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Message the AI…"
          className="flex-1 rounded-2xl border border-[var(--stroke)] bg-[rgba(255,255,255,0.82)] px-4 py-3 text-sm text-[var(--ink-strong)] outline-none transition focus:border-[var(--accent-sky)] disabled:opacity-60"
          disabled={loading}
          aria-label="Chat message"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="rounded-full bg-[var(--accent-coral)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-white transition hover:-translate-y-0.5 hover:brightness-105 disabled:opacity-50"
        >
          Send
        </button>
      </form>
    </aside>
  );
}
