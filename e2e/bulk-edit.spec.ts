import { expect, type Page } from "@playwright/test";
import { test } from "./fixtures/test";

/** The records example in table mode: rows, checkboxes and the row menu. */
const RECORDS = "/?example=records&actions=custom";
const BULK_EDIT = /^(Edit|Bulk edit)$/;
const ROW_ACTIONS = /^(Actions|Open actions menu)$/;
const PRICE_399 = /399/;

const row = (page: Page, name: string) =>
  page.getByRole("row").filter({ hasText: name });
const select = async (page: Page, ...names: string[]) => {
  for (const name of names) {
    await row(page, name).getByRole("checkbox").check();
  }
};
const addField = async (page: Page, name: string) => {
  await page.getByRole("button", { name: "Add a field" }).click();
  await page.locator(`[data-bulk-option="${name}"]`).click();
};

test("adding a field without a value clears nothing; a percentage applies to each row's own price", async ({
  page,
}) => {
  await page.goto(RECORDS);
  await select(page, "Workspace Pro", "Team Support");
  await page.getByRole("button", { name: BULK_EDIT }).click();

  // Added fields start on "Keep": nothing to apply yet.
  await addField(page, "description");
  const description = page.locator('[data-bulk-field="description"]');
  await expect(
    description.locator('[data-bulk-op="keep"] input')
  ).toBeChecked();
  await expect(page.locator('[data-bulk-summary="description"]')).toContainText(
    "A shared workspace for product teams."
  );
  const previewButton = page.getByRole("button", { name: "Preview changes" });
  await expect(previewButton).toBeDisabled();

  await addField(page, "price");
  await page
    .locator('[data-bulk-field="price"] [data-bulk-op="increasePercent"]')
    .click();
  await page.locator('[data-bulk-amount="price"]').fill("10");
  await previewButton.click();

  const preview = page.locator("[data-bulk-preview]");
  await expect(page.locator("[data-bulk-preview-count]")).toHaveText(
    "2 of 2 rows change"
  );
  await expect(preview).toContainText("Price");
  await expect(preview).not.toContainText("Description");
  await page.getByRole("button", { name: "Change 2 rows" }).click();

  // One toast with Undo; each price went up by 10 %.
  await expect(page.getByRole("button", { name: "Undo" })).toBeVisible();
  await expect(row(page, "Workspace Pro")).toContainText("53.9");
  await expect(row(page, "Team Support")).toContainText("108.9");

  // Descriptions are untouched: the summary still lists both values.
  await select(page, "Workspace Pro", "Team Support");
  await page.getByRole("button", { name: BULK_EDIT }).click();
  await addField(page, "description");
  const summary = page.locator('[data-bulk-summary="description"]');
  await expect(summary).toContainText("A shared workspace for product teams.");
  await expect(summary).toContainText("Dedicated support for your team.");
});

test("a bulk action with a precheck and a parameter runs on the ready rows only", async ({
  page,
}) => {
  await page.goto(RECORDS);
  await select(page, "Workspace Pro", "Studio Display", "Team Support");
  await page.getByRole("button", { name: "Send a reminder" }).click();
  const dialog = page.locator("[data-action-dialog]");
  await expect(dialog).toContainText("Ready: 2");
  await expect(dialog.locator("[data-action-blocked-row]")).toHaveText(
    "Studio Display — Draft: not published yet"
  );
  await expect(dialog.getByRole("textbox", { name: "Message" })).toHaveValue(
    "Your renewal is due."
  );
  await dialog.getByRole("button", { name: "Run on 2 rows" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator("[data-example-action]")).toHaveText(
    'Reminder "Your renewal is due." sent to 2 products'
  );
});

test("row actions ask for a confirmation or a parameter first", async ({
  page,
}) => {
  await page.goto(RECORDS);
  const studio = row(page, "Studio Display");
  await studio.getByRole("button", { name: ROW_ACTIONS }).click();
  await page.getByRole("menuitem", { name: "Change price" }).click();
  const dialog = page.locator("[data-action-dialog]");
  await expect(dialog).toContainText("Change the price");
  const price = dialog
    .getByRole("spinbutton", { name: "Price" })
    .or(dialog.getByRole("textbox", { name: "Price" }));
  await expect(price).toHaveValue(PRICE_399);
  await price.fill("450");
  await dialog.getByRole("button", { name: "Save price" }).click();
  await expect(dialog).toBeHidden();
  await expect(studio).toContainText("450");

  const workspace = row(page, "Workspace Pro");
  // Focus went back to the previous row's menu button (its tooltip shows):
  // the keyboard path opens the next row's menu.
  await workspace.getByRole("button", { name: ROW_ACTIONS }).focus();
  await page.keyboard.press("Enter");
  await page.getByRole("menuitem", { name: "Move to draft" }).click();
  await expect(dialog).toContainText("It leaves the catalogue");
  await dialog.getByRole("button", { name: "Move to draft" }).click();
  await expect(dialog).toBeHidden();
  await expect(workspace).toContainText("Draft");
});
