import { expect, type Locator, type Page } from "@playwright/test";
import { test } from "./fixtures/test";

/**
 * The field types in both editions (`?example=field-types`): each type is
 * declared once and edited the same way in cells, in the record form and
 * in bulk editing.
 */
const PAGE = "/?example=field-types";
const ROW_CHECKBOX = /^Select (row|launch|tour)$/;
const BULK_EDIT = /^(Edit|Bulk edit)$/;
const SAVED_FEE = /"amount": 1500/;
const MINIMUM_ERROR = /minimum/i;
const TWO_ITEMS = /2 items/;
const ONE_DUPLICATE = /1 duplicate/;
const NAME_LABEL = /^Name( \*)?$/;
const CHANGE_ROWS = /^Change 2 rows$/;
const ADD_ITEM = /^(Add item|Ajouter.*)$/;

const savedRows = async (page: Page) =>
  JSON.parse(
    (await page.locator("[data-field-types-rows]").textContent()) ?? "[]"
  ) as Record<string, unknown>[];

/** Opens a cell's panel by clicking the cell's value, in both editions. */
const openCell = async (page: Page, value: Locator) => {
  await value.click();
  const panel = page.locator("[data-field-type-panel]");
  await expect(panel).toBeVisible();
  return panel;
};

const openCreateForm = async (page: Page) => {
  await page.goto(PAGE);
  await page.getByRole("button", { name: "Add item" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator('[data-field-type="money"]')).toBeVisible();
  return dialog;
};

test("edits a money cell in its panel and saves it with Enter", async ({
  page,
}) => {
  await page.goto(PAGE);
  const panel = await openCell(
    page,
    page.locator('[data-field-type-value="money"]').first()
  );
  await panel.getByLabel("Fee – Amount").fill("1500");
  await page.keyboard.press("Enter");
  await expect(panel).toBeHidden();
  await expect(page.locator("[data-field-types-rows]")).toContainText(
    SAVED_FEE
  );
  await expect(
    page.locator('[data-field-type-value="money"]').first()
  ).toContainText("1,500.00");
});

test("keeps an inverted range in the panel with its message, Escape keeps the value", async ({
  page,
}) => {
  await page.goto(PAGE);
  const panel = await openCell(
    page,
    page.locator('[data-field-type-value="range"]').first()
  );
  const maximum = panel.getByLabel("Budget – Maximum");
  await maximum.fill("10");
  await panel.locator("[data-field-type-save]").click();
  const alert = panel.getByRole("alert");
  await expect(alert).toContainText(MINIMUM_ERROR);
  await expect(panel).toBeVisible();
  // The focused, refused input keeps the error colour, not the focus one.
  await maximum.focus();
  await expect(maximum).toHaveAttribute("aria-invalid", "true");
  const errorColor = await alert.evaluate(
    (node) => getComputedStyle(node).color
  );
  await expect(maximum).toHaveCSS("border-top-color", errorColor);
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  expect((await savedRows(page))[0]?.budget).toEqual({ min: 5000, max: 8000 });
});

test("opens a field type's panel from the keyboard and returns to its cell", async ({
  page,
}) => {
  await page.goto(PAGE);
  const trigger = page
    .locator('[data-field-type-value="money"]')
    .first()
    .locator("xpath=ancestor-or-self::*[@data-inline-trigger][1]");
  await trigger.focus();
  await page.keyboard.press("F2");
  const panel = page.locator("[data-field-type-panel]");
  await expect(panel).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(trigger).toBeFocused();
  // Typing opens it too, with the value as it is.
  await page.keyboard.press("5");
  await expect(panel).toBeVisible();
  await expect(panel.getByLabel("Fee – Amount")).not.toHaveValue("5");
  await page.keyboard.press("Escape");
});

test("creates a record with the new types from the form", async ({ page }) => {
  const dialog = await openCreateForm(page);
  await dialog.getByLabel(NAME_LABEL).fill("Press day");
  await dialog.getByLabel("Fee – Amount").fill("250");
  await dialog.locator("select[data-field-type-currency]").selectOption("USD");
  await dialog.getByLabel("Budget – Minimum").fill("100");
  await dialog.getByLabel("Budget – Maximum").fill("300");
  await dialog.locator('[data-color-swatch="chart-3"]').click();
  await dialog
    .getByLabel("Outlets", { exact: true })
    .fill("https://a.test\nhttps://b.test\nhttps://a.test");
  const count = dialog.locator("[data-pasted-count]");
  await expect(count).toContainText(TWO_ITEMS);
  await expect(count).toContainText(ONE_DUPLICATE);
  await dialog.locator('[data-add-choice="FR"]').click();
  await dialog.locator('[data-add-choice="JP"]').click();
  await dialog.locator("[data-make-primary]").nth(1).click();
  await dialog.getByRole("button", { name: "Create" }).click();
  await expect(dialog).toBeHidden();
  const created = (await savedRows(page)).find(
    (row) => row.name === "Press day"
  );
  expect(created).toMatchObject({
    fee: { amount: 250, currency: "USD" },
    budget: { min: 100, max: 300 },
    color: "chart-3",
    outlets: ["https://a.test", "https://b.test"],
    countries: ["JP", "FR"],
  });
});

test("says when a kick-off time is skipped by a clock change", async ({
  page,
}) => {
  const dialog = await openCreateForm(page);
  await dialog.getByLabel("Kick-off – Date").fill("03/29/2026");
  await dialog.getByLabel("Kick-off – Time", { exact: true }).fill("02:30");
  await expect(dialog.locator('[data-zoned-status="gap"]')).toContainText(
    "03:30"
  );
});

test("checks a file's type before sending it and lists the sent one", async ({
  page,
}) => {
  const dialog = await openCreateForm(page);
  const input = dialog.locator('[data-field-type="file"] input[type="file"]');
  await input.setInputFiles({
    name: "tool.exe",
    mimeType: "application/x-msdownload",
    buffer: Buffer.from("x"),
  });
  await expect(
    dialog.locator('[data-field-type="file"] [role="alert"]')
  ).toContainText("tool.exe");
  await input.setInputFiles({
    name: "notes.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF"),
  });
  await expect(dialog.locator('[data-file-item="notes.pdf"]')).toBeVisible();
});

test("fills the outlet and the title from a link, with an Undo", async ({
  page,
}) => {
  const dialog = await openCreateForm(page);
  const source = dialog.getByLabel("Source link", { exact: true });
  await source.fill("https://press.test/big-news");
  await source.press("Tab");
  await expect(dialog.locator('[data-infer-status="done"]')).toBeVisible();
  await expect(dialog.getByLabel("Outlet", { exact: true })).toHaveValue(
    "press.test"
  );
  await expect(dialog.getByLabel("Article title", { exact: true })).toHaveValue(
    "big news"
  );
  await dialog.locator('[data-infer-status="done"] button').click();
  await expect(dialog.getByLabel("Outlet", { exact: true })).toHaveValue("");
});

test("pastes rich text without its scripts", async ({ page }) => {
  const dialog = await openCreateForm(page);
  await dialog.getByLabel(NAME_LABEL).fill("Rich");
  const editor = dialog.locator("[data-rich-text-input]");
  await editor.click();
  await editor.evaluate((element) => {
    const data = new DataTransfer();
    data.setData(
      "text/html",
      '<p>Safe <b>bold</b><script>alert(1)</script><img src=x onerror="alert(1)"></p>'
    );
    element.dispatchEvent(
      new ClipboardEvent("paste", {
        clipboardData: data,
        bubbles: true,
        cancelable: true,
      })
    );
  });
  await expect(editor.locator("strong")).toHaveText("bold");
  await expect(editor.locator("script, img")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Create" }).click();
  await expect(dialog).toBeHidden();
  const brief = String(
    (await savedRows(page)).find((row) => row.name === "Rich")?.brief ?? ""
  );
  expect(brief).toContain("<strong>bold</strong>");
  expect(brief).not.toContain("script");
});

test("edits a range on several records at once", async ({ page }) => {
  await page.goto(PAGE);
  const rows = page.getByRole("checkbox", { name: ROW_CHECKBOX });
  await rows.nth(0).click();
  await rows.nth(1).click();
  await page.getByRole("button", { name: BULK_EDIT }).click();
  await page.getByRole("button", { name: "Add a field" }).click();
  await page.locator('[data-bulk-option="budget"]').click();
  // An added field starts on "Keep": "Replace with" shows its editor.
  await page
    .locator('[data-bulk-field="budget"] [data-bulk-op="replace"]')
    .click();
  const editor = page.locator('[data-field-type="range"]').last();
  await editor.getByLabel("Budget – Minimum").fill("10");
  await editor.getByLabel("Budget – Maximum").fill("20");
  await page.getByRole("button", { name: "Preview changes" }).click();
  await page.getByRole("button", { name: CHANGE_ROWS }).click();
  await expect
    .poll(async () => (await savedRows(page)).map((row) => row.budget))
    .toEqual([
      { min: 10, max: 20 },
      { min: 10, max: 20 },
    ]);
});

test("speaks French with &locale=fr", async ({ page }) => {
  await page.goto(`${PAGE}&locale=fr`);
  await page.getByRole("button", { name: ADD_ITEM }).first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Honoraires – Montant")).toBeVisible();
  await expect(dialog.locator('[data-color-swatch="chart-1"]')).toHaveAttribute(
    "aria-label",
    "Couleur 1"
  );
});
