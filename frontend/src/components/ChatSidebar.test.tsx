import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi, type MockInstance } from "vitest";
import { ChatSidebar } from "@/components/ChatSidebar";
import type { BoardData } from "@/lib/kanban";

const mockBoard: BoardData = {
  schemaVersion: 1,
  columns: [{ id: "col-1", title: "AI Column", cardIds: [] }],
  cards: {},
};

function mockFetch(body: object, status = 200): MockInstance {
  return vi.spyOn(global, "fetch").mockResolvedValueOnce({
    ok: status >= 200 && status < 300,
    json: async () => body,
  } as Response);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ChatSidebar", () => {
  it("shows placeholder when no messages", () => {
    render(<ChatSidebar onBoardUpdate={vi.fn()} />);
    expect(screen.getByText(/ask me to/i)).toBeInTheDocument();
  });

  it("shows Thinking indicator while loading", async () => {
    // Never resolves during this check
    vi.spyOn(global, "fetch").mockReturnValueOnce(new Promise(() => {}));
    render(<ChatSidebar onBoardUpdate={vi.fn()} />);
    await userEvent.type(screen.getByLabelText("Chat message"), "hello");
    await userEvent.click(screen.getByRole("button", { name: /send/i }));
    expect(screen.getByText(/thinking/i)).toBeInTheDocument();
  });

  it("displays user message and assistant reply after send", async () => {
    mockFetch({ reply: "Looks great!", boardUpdated: false, board: null });
    render(<ChatSidebar onBoardUpdate={vi.fn()} />);
    await userEvent.type(screen.getByLabelText("Chat message"), "How is my board?");
    await userEvent.click(screen.getByRole("button", { name: /send/i }));
    expect(screen.getByText("How is my board?")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText("Looks great!")).toBeInTheDocument());
  });

  it("calls onBoardUpdate when AI returns a board update", async () => {
    const onBoardUpdate = vi.fn();
    mockFetch({ reply: "Done!", boardUpdated: true, board: mockBoard });
    render(<ChatSidebar onBoardUpdate={onBoardUpdate} />);
    await userEvent.type(screen.getByLabelText("Chat message"), "Rename column");
    await userEvent.click(screen.getByRole("button", { name: /send/i }));
    await waitFor(() => expect(onBoardUpdate).toHaveBeenCalledWith(mockBoard));
  });

  it("does NOT call onBoardUpdate when boardUpdated is false", async () => {
    const onBoardUpdate = vi.fn();
    mockFetch({ reply: "No changes.", boardUpdated: false, board: null });
    render(<ChatSidebar onBoardUpdate={onBoardUpdate} />);
    await userEvent.type(screen.getByLabelText("Chat message"), "Any updates?");
    await userEvent.click(screen.getByRole("button", { name: /send/i }));
    await waitFor(() => expect(screen.getByText("No changes.")).toBeInTheDocument());
    expect(onBoardUpdate).not.toHaveBeenCalled();
  });

  it("shows error message when fetch returns non-ok", async () => {
    mockFetch({ detail: "AI service not configured" }, 503);
    render(<ChatSidebar onBoardUpdate={vi.fn()} />);
    await userEvent.type(screen.getByLabelText("Chat message"), "hello");
    await userEvent.click(screen.getByRole("button", { name: /send/i }));
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("AI service not configured")
    );
  });

  it("shows generic error on network failure", async () => {
    vi.spyOn(global, "fetch").mockRejectedValueOnce(new Error("Network down"));
    render(<ChatSidebar onBoardUpdate={vi.fn()} />);
    await userEvent.type(screen.getByLabelText("Chat message"), "hello");
    await userEvent.click(screen.getByRole("button", { name: /send/i }));
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(/network error/i)
    );
  });

  it("disables send button when input is empty", () => {
    render(<ChatSidebar onBoardUpdate={vi.fn()} />);
    expect(screen.getByRole("button", { name: /send/i })).toBeDisabled();
  });

  it("clears the input after sending", async () => {
    mockFetch({ reply: "Got it!", boardUpdated: false, board: null });
    render(<ChatSidebar onBoardUpdate={vi.fn()} />);
    const input = screen.getByLabelText("Chat message");
    await userEvent.type(input, "test message");
    await userEvent.click(screen.getByRole("button", { name: /send/i }));
    expect(input).toHaveValue("");
  });
});
