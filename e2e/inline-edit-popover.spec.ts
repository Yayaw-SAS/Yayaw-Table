import { expect, type Locator, type Page } from "@playwright/test";
import { test } from "./fixtures/test";

/** The typed number, with or without the reader's group separators. */
const TWO_MILLION = /2.?000.?000/;
const TEXT_HEADER = /^Text$/;

/** The editable part of a cell: its trigger, the cell itself in Vue, a button inside it in React. */
const EDIT_IN_RECORD = /is not edited in the table: open the record/;
const cell = (row: Locator, column: string) =>
  row
    .locator(`[data-inline-cell="${column}"]`)
    .locator("xpath=descendant-or-self::*[@data-inline-trigger]")
    .first();

/**
 * An option of a cell's list, by CSS: Reka's combobox hides its portalled
 * list from the accessibility tree in Vue (existing behavior).
 */
const option = (page: Page, text: string) =>
  page.locator('[role="option"]').filter({ hasText: text }).last();

const panel = (page: Page) => page.locator("[data-inline-panel]");
const saved = (page: Page) => page.getByLabel("Saved typed values");

/** Rows by position: an edit changes their text. */
const bodyRow = (page: Page, index: number) =>
  page
    .locator("tbody tr")
    .filter({ has: page.locator("[data-inline-cell]") })
    .nth(index);

const open = async (page: Page) => {
  await page.goto("/?example=data-types");
  const first = bodyRow(page, 0);
  await expect(cell(first, "text")).toBeVisible();
  return first;
};

test("edits a cell in an anchored panel that keeps the row's size", async ({
  page,
}) => {
  const row = await open(page);
  const before = await row.boundingBox();
  await cell(row, "text").click();
  const editor = panel(page);
  await expect(editor).toBeVisible();
  const box = await editor.boundingBox();
  expect(box?.width ?? 0).toBeGreaterThanOrEqual(280);
  expect((await row.boundingBox())?.height).toBe(before?.height);
  await expect(editor).toContainText("Enter to save");
  const input = editor.getByRole("textbox");
  await expect(input).toBeFocused();
  await input.fill("Edited text");
  await input.press("Enter");
  await expect(editor).toHaveCount(0);
  await expect(cell(row, "text")).toBeFocused();
  await expect(cell(row, "text")).toContainText("Edited text");
  // The saved cell lights up and a toast offers to undo.
  await expect(
    row.locator('[data-inline-cell="text"][data-inline-saved]')
  ).toHaveCount(1);
  const toast = page.getByText("Text updated");
  await expect(toast).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(cell(row, "text")).toContainText("Standard text");
});

test("opens long text in a wide panel", async ({ page }) => {
  const row = await open(page);
  await cell(row, "notes").click();
  const box = await panel(page).boundingBox();
  expect(box?.width ?? 0).toBeGreaterThanOrEqual(420);
  await expect(panel(page)).toContainText("Ctrl/⌘+Enter to save");
  await page.keyboard.press("Escape");
  await expect(panel(page)).toHaveCount(0);
  await expect(cell(row, "notes")).toBeFocused();
});

test("moves with the arrows, types to edit, Tab saves and moves on", async ({
  page,
}) => {
  const row = await open(page);
  await cell(row, "text").focus();
  await page.keyboard.press("ArrowRight");
  await expect(cell(row, "notes")).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(cell(row, "text")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  const second = bodyRow(page, 1);
  await expect(cell(second, "text")).toBeFocused();
  await page.keyboard.type("N");
  const input = panel(page).getByRole("textbox");
  await expect(input).toHaveValue("N");
  await input.pressSequentially("ew");
  await input.press("Tab");
  await expect(panel(page)).toHaveCount(0);
  await expect(cell(second, "text")).toContainText("New");
  await expect(cell(second, "notes")).toBeFocused();
});

test("flips a boolean in one click", async ({ page }) => {
  const row = await open(page);
  await expect(saved(page)).toContainText('"boolean": false');
  await cell(row, "boolean").click();
  await expect(panel(page)).toHaveCount(0);
  await expect(saved(page)).toContainText('"boolean": true');
});

test("shows a refused value in the panel and keeps the input", async ({
  page,
}) => {
  const row = await open(page);
  await cell(row, "number").click();
  const input = panel(page).getByRole("textbox");
  await input.fill("2000000");
  await input.press("Enter");
  const error = panel(page).getByRole("alert");
  await expect(error).toHaveText("Enter at most 1,000,000");
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(input).toHaveValue(TWO_MILLION);
  await input.press("Escape");
  await expect(panel(page)).toHaveCount(0);
});

test("tells which cells do not edit: locked rows and read-only cells", async ({
  page,
}) => {
  await open(page);
  const locked = page.getByRole("row").filter({ hasText: "Locked number" });
  await expect(cell(locked, "number")).toHaveCount(0);
  await expect(cell(locked, "text")).toHaveCount(1);
  const header = page
    .getByRole("columnheader")
    .filter({ hasText: "Custom (read-only)" });
  // No lock in the headers.
  await expect(header.locator("[data-inline-locked]")).toHaveCount(0);
  await expect(
    page
      .getByRole("columnheader")
      .filter({ hasText: TEXT_HEADER })
      .locator("[data-inline-locked]")
  ).toHaveCount(0);
  // Where a click opens the record, the record is the answer; otherwise a hint names it.
  await bodyRow(page, 0).locator("[data-inline-read-only]").first().dblclick();
  await expect(
    page.getByText(EDIT_IN_RECORD).or(page.getByRole("dialog")).first()
  ).toBeVisible();
});

test("fills a value down after a preview", async ({ page }) => {
  const row = await open(page);
  await cell(row, "string").focus();
  await page.keyboard.press("Shift+ArrowDown");
  await page.keyboard.press("ControlOrMeta+d");
  const preview = panel(page);
  await expect(preview).toContainText("1 value will change");
  await preview.getByRole("button", { name: "Apply" }).click();
  await expect(preview).toHaveCount(0);
  const second = bodyRow(page, 1);
  await expect(cell(second, "string")).toContainText("A string");
});

test("edits a custom type with the column's own editor", async ({ page }) => {
  const row = await open(page);
  await cell(row, "rating").click();
  await panel(page).getByRole("button", { name: "★★★★★" }).click();
  await expect(panel(page)).toHaveCount(0);
  await expect(saved(page)).toContainText('"rating": 5');
});

test("makes a list item the main one in the cell", async ({ page }) => {
  const row = await open(page);
  await cell(row, "multiSelectValue").click();
  // The open list hides the chips from assistive tech (Base UI), so the star
  // is found by its label.
  const star = panel(page).locator('[aria-label="Make False the main one"]');
  await star.click();
  await expect(star).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
});

test("creates an option from the cell and saves it", async ({ page }) => {
  const row = await open(page);
  await cell(row, "selectValue").click();
  const search = panel(page).getByRole("combobox");
  await search.fill("Brand new");
  await option(page, 'Create "Brand new"').click();
  await expect(panel(page)).toHaveCount(0);
  await expect(saved(page)).toContainText('"selectValue": "brand new"');
});

test("picks a choice with the pointer in a select cell", async ({ page }) => {
  const row = await open(page);
  await cell(row, "selectValue").click();
  await option(page, "False").click();
  await expect(panel(page)).toHaveCount(0);
  await expect(saved(page)).toContainText('"selectValue": false');
});
