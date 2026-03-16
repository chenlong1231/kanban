import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import Home from "@/app/page";

const createResponse = (ok: boolean, body: unknown = {}) => ({
  ok,
  json: async () => body,
}) as Response;

const minimalBoard = {
  schemaVersion: 1,
  columns: [{ id: "col-1", title: "Backlog", cardIds: [] }],
  cards: {},
};

describe("Home auth gate", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows login form when session is missing", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(createResponse(false))
    );

    render(<Home />);

    expect(await screen.findByRole("heading", { name: "Kanban Studio" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /log in/i })).toBeInTheDocument();
  });

  it("logs in and shows board", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(createResponse(false))          // GET /api/auth/me → 401
        .mockResolvedValueOnce(createResponse(true, { username: "user" })) // POST /api/auth/login
        .mockResolvedValueOnce(createResponse(true, minimalBoard))  // GET /api/board
    );

    render(<Home />);

    await userEvent.type(await screen.findByLabelText(/username/i), "user");
    await userEvent.type(screen.getByLabelText(/password/i), "password");
    await userEvent.click(screen.getByRole("button", { name: /log in/i }));

    expect(await screen.findByRole("button", { name: /log out/i })).toBeInTheDocument();
    // Wait for board to load (GET /api/board resolves) and KanbanBoard to render.
    expect(await screen.findByText(/a clear project runway for the week ahead/i)).toBeInTheDocument();
  });

  it("shows error on invalid credentials", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(createResponse(false))
        .mockResolvedValueOnce(createResponse(false))
    );

    render(<Home />);

    await userEvent.type(await screen.findByLabelText(/username/i), "wrong");
    await userEvent.type(screen.getByLabelText(/password/i), "wrong");
    await userEvent.click(screen.getByRole("button", { name: /log in/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("Invalid credentials");
    });
  });
});
