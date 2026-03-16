"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { ChatSidebar } from "@/components/ChatSidebar";
import { KanbanBoard } from "@/components/KanbanBoard";
import type { BoardData } from "@/lib/kanban";

type AuthState = "loading" | "authenticated" | "unauthenticated";

export default function Home() {
  const [authState, setAuthState] = useState<AuthState>("loading");
  const [boardData, setBoardData] = useState<BoardData | null>(null);
  const [boardError, setBoardError] = useState(false);
  const [aiBoard, setAiBoard] = useState<BoardData | undefined>();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const loadBoard = useCallback(async () => {
    setBoardError(false);
    try {
      const res = await fetch("/api/board", { credentials: "include" });
      if (!res.ok) throw new Error("board fetch failed");
      const data = (await res.json()) as BoardData;
      setBoardData(data);
    } catch {
      setBoardError(true);
    }
  }, []);

  useEffect(() => {
    const checkSession = async () => {
      try {
        const response = await fetch("/api/auth/me", {
          credentials: "include",
        });
        if (response.ok) {
          setAuthState("authenticated");
          await loadBoard();
        } else {
          setAuthState("unauthenticated");
        }
      } catch {
        setAuthState("unauthenticated");
      }
    };

    void checkSession();
  }, [loadBoard]);

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ username, password }),
    });

    if (!response.ok) {
      setError("Invalid credentials");
      return;
    }

    setAuthState("authenticated");
    setUsername("");
    setPassword("");
    await loadBoard();
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "include",
    });
    setBoardData(null);
    setAuthState("unauthenticated");
  };

  const saveBoard = useCallback(async (board: BoardData) => {
    const res = await fetch("/api/board", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(board),
    });
    if (!res.ok) throw new Error("save failed");
  }, []);

  const handleAiBoardUpdate = useCallback((board: BoardData) => {
    setAiBoard(board);
  }, []);

  if (authState === "loading") {
    return (
      <main className="mx-auto flex min-h-screen max-w-[600px] items-center justify-center px-6">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-[var(--ink-soft)]">
          Checking session...
        </p>
      </main>
    );
  }

  if (authState === "unauthenticated") {
    return (
      <main className="mx-auto flex min-h-screen max-w-6xl items-center px-6 py-10">
        <section className="grid w-full overflow-hidden rounded-[36px] border border-[var(--stroke)] bg-[var(--surface-elevated)] shadow-[var(--shadow)] backdrop-blur xl:grid-cols-[1.15fr_0.85fr]">
          <div className="relative overflow-hidden px-8 py-10 sm:px-10 sm:py-12">
            <div className="pointer-events-none absolute -left-10 top-8 h-36 w-36 rounded-full bg-[rgba(229,108,73,0.22)] blur-3xl" />
            <div className="pointer-events-none absolute bottom-0 right-0 h-48 w-48 rounded-full bg-[rgba(43,134,197,0.18)] blur-3xl" />

            <p className="relative text-xs font-semibold uppercase tracking-[0.34em] text-[var(--ink-soft)]">
              Team planning cockpit
            </p>
            <h1 className="relative mt-4 max-w-lg font-display text-4xl font-semibold tracking-tight text-[var(--ink-strong)] sm:text-5xl">
              Kanban Studio
            </h1>
            <p className="relative mt-5 max-w-xl text-sm leading-7 text-[var(--ink-soft)] sm:text-base">
              A warmer, calmer workspace for delivery planning. Move cards, shape
              priorities, and let the board assistant handle the repetitive edits.
            </p>

            <div className="relative mt-10 grid gap-4 sm:grid-cols-3">
              {[
                ["Signal", "Live board state with quick edits"],
                ["Flow", "Five clear stages for momentum"],
                ["AI", "Natural-language updates on demand"],
              ].map(([label, copy]) => (
                <div
                  key={label}
                  className="rounded-3xl border border-[var(--stroke)] bg-[rgba(255,255,255,0.46)] p-4 shadow-[var(--shadow-soft)]"
                >
                  <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--ink-soft)]">
                    {label}
                  </p>
                  <p className="mt-3 text-sm leading-6 text-[var(--ink-strong)]">
                    {copy}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-[var(--stroke)] bg-[var(--surface-panel)] px-8 py-10 sm:px-10 xl:border-l xl:border-t-0">
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[var(--ink-soft)]">
              Sign in
            </p>
            <h2 className="mt-3 font-display text-3xl font-semibold text-[var(--ink-strong)]">
              Pick up where the team left off
            </h2>
            <p className="mt-3 text-sm leading-6 text-[var(--ink-soft)]">
              Use the MVP credentials to continue into the live board.
            </p>

            <form className="mt-8 space-y-5" onSubmit={handleLogin}>
              <div>
                <label
                  className="block text-xs font-semibold uppercase tracking-[0.18em] text-[var(--ink-soft)]"
                  htmlFor="username"
                >
                  Username
                </label>
                <input
                  id="username"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  className="mt-2 w-full rounded-2xl border border-[var(--stroke)] bg-[rgba(255,255,255,0.7)] px-4 py-3 text-sm text-[var(--ink-strong)] outline-none transition focus:border-[var(--accent-sky)] focus:bg-white"
                  placeholder="user"
                  autoComplete="username"
                  required
                />
              </div>

              <div>
                <label
                  className="block text-xs font-semibold uppercase tracking-[0.18em] text-[var(--ink-soft)]"
                  htmlFor="password"
                >
                  Password
                </label>
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="mt-2 w-full rounded-2xl border border-[var(--stroke)] bg-[rgba(255,255,255,0.7)] px-4 py-3 text-sm text-[var(--ink-strong)] outline-none transition focus:border-[var(--accent-sky)] focus:bg-white"
                  placeholder="password"
                  autoComplete="current-password"
                  required
                />
              </div>

              {error ? (
                <p className="text-sm font-medium text-red-700" role="alert">
                  {error}
                </p>
              ) : null}

              <button
                type="submit"
                className="w-full rounded-full bg-[var(--ink-strong)] px-5 py-3 text-xs font-semibold uppercase tracking-[0.18em] text-white transition hover:-translate-y-0.5 hover:bg-[var(--accent-coral)]"
              >
                Log in
              </button>
            </form>
          </div>
        </section>
      </main>
    );
  }

  return (
    <div className="min-h-screen px-4 py-4 sm:px-6 sm:py-6">
      <div className="mx-auto flex min-h-[calc(100vh-2rem)] max-w-[1680px] flex-col rounded-[36px] border border-[var(--stroke)] bg-[var(--surface-elevated)] p-4 shadow-[var(--shadow)] backdrop-blur sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-[28px] border border-[var(--stroke)] bg-[rgba(255,255,255,0.52)] px-5 py-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-[var(--ink-soft)]">
              Active workspace
            </p>
            <p className="mt-2 font-display text-2xl font-semibold text-[var(--ink-strong)]">
              Delivery command board
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden rounded-full border border-[var(--stroke)] bg-[rgba(255,255,255,0.68)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-[var(--ink-soft)] sm:block">
              Live sync enabled
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-full border border-[var(--stroke-strong)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-[var(--ink-strong)] transition hover:border-[var(--accent-coral)] hover:text-[var(--accent-coral)]"
            >
              Log out
            </button>
          </div>
        </div>

        <div className="mt-4 grid flex-1 gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="min-w-0">
          {boardError ? (
            <main className="flex min-h-[60vh] items-center justify-center rounded-[32px] border border-[var(--stroke)] bg-[rgba(255,255,255,0.54)]">
              <div className="px-6 text-center">
                <p className="text-sm text-red-600">Failed to load board.</p>
                <button
                  type="button"
                  onClick={loadBoard}
                  className="mt-4 rounded-full border border-[var(--stroke-strong)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-[var(--ink-strong)] transition hover:border-[var(--accent-sky)] hover:text-[var(--accent-sky)]"
                >
                  Retry
                </button>
              </div>
            </main>
          ) : boardData ? (
            <KanbanBoard
              initialBoard={boardData}
              externalBoard={aiBoard}
              onSave={saveBoard}
            />
          ) : (
            <main className="flex min-h-[60vh] items-center justify-center rounded-[32px] border border-[var(--stroke)] bg-[rgba(255,255,255,0.54)]">
              <p className="text-sm font-semibold uppercase tracking-[0.24em] text-[var(--ink-soft)]">
                Loading board...
              </p>
            </main>
          )}
          </div>
          <div className="min-h-[420px] xl:h-[calc(100vh-12rem)]">
            <div className="h-full xl:sticky xl:top-5">
            <ChatSidebar onBoardUpdate={handleAiBoardUpdate} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
