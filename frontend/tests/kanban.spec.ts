import { expect, test, type Page } from "@playwright/test";

// Default board matching the backend seed data shape.
const defaultBoard = {
  schemaVersion: 1,
  columns: [
    { id: "col-backlog", title: "Backlog", cardIds: ["card-1", "card-2"] },
    { id: "col-discovery", title: "Discovery", cardIds: ["card-3"] },
    { id: "col-progress", title: "In Progress", cardIds: ["card-4", "card-5"] },
    { id: "col-review", title: "Review", cardIds: ["card-6"] },
    { id: "col-done", title: "Done", cardIds: ["card-7", "card-8"] },
  ],
  cards: {
    "card-1": { id: "card-1", title: "Align roadmap themes", details: "Draft quarterly themes." },
    "card-2": { id: "card-2", title: "Gather customer signals", details: "Review feedback." },
    "card-3": { id: "card-3", title: "Prototype analytics view", details: "Sketch dashboard." },
    "card-4": { id: "card-4", title: "Refine status language", details: "Standardize labels." },
    "card-5": { id: "card-5", title: "Design card layout", details: "Add hierarchy." },
    "card-6": { id: "card-6", title: "QA micro-interactions", details: "Verify states." },
    "card-7": { id: "card-7", title: "Ship marketing page", details: "Assets delivered." },
    "card-8": { id: "card-8", title: "Close onboarding sprint", details: "Release notes." },
  },
};

const setupAuthMocks = async (page: Page) => {
  let authenticated = false;

  await page.route("**/api/auth/me", async (route) => {
    if (authenticated) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ username: "user" }),
      });
      return;
    }

    await route.fulfill({
      status: 401,
      contentType: "application/json",
      body: JSON.stringify({ detail: "Not authenticated" }),
    });
  });

  await page.route("**/api/auth/login", async (route) => {
    authenticated = true;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ username: "user" }),
    });
  });

  await page.route("**/api/auth/logout", async (route) => {
    authenticated = false;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ status: "ok" }),
    });
  });
};

const setupBoardMocks = async (page: Page) => {
  // Mutable board state shared across GET and PUT within this test.
  let board = structuredClone(defaultBoard);

  await page.route("**/api/board", async (route) => {
    if (route.request().method() === "PUT") {
      board = (await route.request().postDataJSON()) as typeof defaultBoard;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(board),
      });
    } else {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(board),
      });
    }
  });
};

const login = async (page: Page) => {
  await page.getByLabel("Username").fill("user");
  await page.getByLabel("Password").fill("password");
  await page.getByRole("button", { name: /log in/i }).click();
  await expect(page.getByRole("button", { name: /log out/i })).toBeVisible();
  // Wait for board to load.
  await expect(page.getByRole("heading", { name: "Kanban Studio" })).toBeVisible();
};

test("loads the kanban board", async ({ page }) => {
  await setupAuthMocks(page);
  await setupBoardMocks(page);
  await page.goto("/");
  await login(page);
  await expect(page.getByRole("heading", { name: "Kanban Studio" })).toBeVisible();
  await expect(page.locator('[data-testid^="column-"]')).toHaveCount(5);
});

test("adds a card to a column", async ({ page }) => {
  await setupAuthMocks(page);
  await setupBoardMocks(page);
  await page.goto("/");
  await login(page);
  const firstColumn = page.locator('[data-testid^="column-"]').first();
  await firstColumn.getByRole("button", { name: /add a card/i }).click();
  await firstColumn.getByPlaceholder("Card title").fill("Playwright card");
  await firstColumn.getByPlaceholder("Details").fill("Added via e2e.");
  await firstColumn.getByRole("button", { name: /add card/i }).click();
  await expect(firstColumn.getByText("Playwright card")).toBeVisible();
});

test("moves a card between columns", async ({ page }) => {
  await setupAuthMocks(page);
  await setupBoardMocks(page);
  await page.goto("/");
  await login(page);
  const card = page.getByTestId("card-card-1");
  const targetColumn = page.getByTestId("column-col-review");
  const cardBox = await card.boundingBox();
  const columnBox = await targetColumn.boundingBox();
  if (!cardBox || !columnBox) {
    throw new Error("Unable to resolve drag coordinates.");
  }

  await page.mouse.move(
    cardBox.x + cardBox.width / 2,
    cardBox.y + cardBox.height / 2
  );
  await page.mouse.down();
  await page.mouse.move(
    columnBox.x + columnBox.width / 2,
    columnBox.y + 120,
    { steps: 12 }
  );
  await page.mouse.up();
  await expect(targetColumn.getByTestId("card-card-1")).toBeVisible();
});

test("logs out back to login page", async ({ page }) => {
  await setupAuthMocks(page);
  await setupBoardMocks(page);
  await page.goto("/");
  await login(page);
  await page.getByRole("button", { name: /log out/i }).click();
  await expect(page.getByRole("button", { name: /log in/i })).toBeVisible();
});

test("board changes persist after reload", async ({ page }) => {
  await setupAuthMocks(page);
  await setupBoardMocks(page);
  await page.goto("/");
  await login(page);

  // Rename the first column.
  const firstColumn = page.locator('[data-testid^="column-"]').first();
  const titleInput = firstColumn.getByLabel("Column title");
  await titleInput.clear();
  await titleInput.fill("My Renamed Column");

  // Wait for the debounced PUT /api/board to complete.
  await page.waitForResponse(
    (res) => res.url().includes("/api/board") && res.request().method() === "PUT"
  );

  // Navigate back to simulate a reload.
  await page.goto("/");

  // User is still authenticated (mock persists), board reloads from saved state.
  await expect(page.getByRole("heading", { name: "Kanban Studio" })).toBeVisible();
  await expect(firstColumn.getByLabel("Column title")).toHaveValue("My Renamed Column");
});

test("chat reply-only shows message without board change", async ({ page }) => {
  await setupAuthMocks(page);
  await setupBoardMocks(page);
  await page.route("**/api/chat", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ reply: "Looking good!", boardUpdated: false, board: null }),
    });
  });

  await page.goto("/");
  await login(page);

  const sidebar = page.getByLabel("AI chat sidebar");
  await expect(sidebar).toBeVisible();

  await sidebar.getByLabel("Chat message").fill("How does my board look?");
  await sidebar.getByRole("button", { name: /send/i }).click();

  await expect(sidebar.getByText("Looking good!")).toBeVisible();
  // Board columns unchanged
  await expect(page.locator('[data-testid^="column-"]')).toHaveCount(5);
});

test("chat board update refreshes column titles", async ({ page }) => {
  await setupAuthMocks(page);
  await setupBoardMocks(page);

  const updatedBoard = structuredClone(defaultBoard);
  updatedBoard.columns[0].title = "AI Backlog";

  await page.route("**/api/chat", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ reply: "I renamed it!", boardUpdated: true, board: updatedBoard }),
    });
  });

  await page.goto("/");
  await login(page);

  const sidebar = page.getByLabel("AI chat sidebar");
  await sidebar.getByLabel("Chat message").fill("Rename first column");
  await sidebar.getByRole("button", { name: /send/i }).click();

  await expect(sidebar.getByText("I renamed it!")).toBeVisible();

  // The first column input should reflect the AI-pushed update.
  const firstColumn = page.locator('[data-testid^="column-"]').first();
  await expect(firstColumn.getByLabel("Column title")).toHaveValue("AI Backlog");
});

