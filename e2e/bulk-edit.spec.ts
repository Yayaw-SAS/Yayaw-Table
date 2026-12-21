import { expect, type Locator, type Page } from "@playwright/test";
import { test } from "./fixtures/test";

/** The records example in table mode: rows, checkboxes and the row menu. */
const RECORDS = "/?example=records&actions=custom";
const BULK_EDIT = /^(Edit|Bulk edit)$/;
const ROW_ACTIONS = /^(Actions|Open actions menu)$/;
const PRICE_399 = /399/;
const ACTIVE_TWICE = /Active\s*×2/;
const DRAFT_ONCE = /Draft\s*×1/;
const FIRST_DESCRIPTION = /A shared workspace for product teams\./;
const BOTH_DESCRIPTIONS =
  /A shared workspace for product teams\..*Dedicated support for your team\./;

const row = (page: Page, name: string) =>
  page.getByRole("row").filter({ hasText: name });
const select = async (page: Page, ...names: string[]) => {
  for (const name of names) {
    await row(page, name).getByRole("checkbox").check();
  }
};
const chooseIn = async (
  page: Page,
  scope: Locator,
  name: string,
  option: string
) => {
  await scope.getByRole("combobox", { name, exact: true }).first().click();
  await page.getByRole("option", { name: option, exact: true }).click();
};
const addField = async (page: Page, name: string) => {
  // Up to twelve fields left are listed with what they hold; more go in the picker.
  await page
    .locator("[data-bulk-available]")
    .or(page.getByRole("button", { name: "Add a field" }))
    .first()
    .waitFor();
  const listed = page.locator(`[data-bulk-pick="${name}"]`);
  if (await listed.count()) {
    await listed.click();
    return;
  }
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
  await expect(
    page.locator('[data-bulk-summary="description"]')
  ).toHaveAttribute("title", FIRST_DESCRIPTION);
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
  await expect(summary).toHaveText("Several values (2)");
  await expect(summary).toHaveAttribute("title", BOTH_DESCRIPTIONS);
});

test("find and replace and replace a value keep the rest of each row", async ({
  page,
}) => {
  await page.goto(RECORDS);
  await select(page, "Workspace Pro", "Studio Display", "Team Support");
  await page.getByRole("button", { name: BULK_EDIT }).click();

  // Find and replace: only the matched words change, case ignored.
  await addField(page, "description");
  await page
    .locator('[data-bulk-field="description"] [data-bulk-op="findReplace"]')
    .click();
  await expect(page.locator('[data-bulk-missing="description"]')).toHaveText(
    "Type the text to find."
  );
  await page.locator('[data-bulk-find="description"]').fill("TEAM");
  await page.locator('[data-bulk-replace="description"]').fill("crew");

  // Replace a value: only the rows holding "Draft" become "Archived".
  await addField(page, "status");
  const status = page.locator('[data-bulk-field="status"]');
  await status.locator('[data-bulk-op="swap"]').click();
  await expect(status.locator("[data-bulk-swap-item]")).toHaveText([
    ACTIVE_TWICE,
    DRAFT_ONCE,
  ]);
  await status.locator('[data-bulk-swap-item="Draft"] input').check();
  await chooseIn(page, status, "Status", "Archived");

  await page.getByRole("button", { name: "Preview changes" }).click();
  await expect(page.locator("[data-bulk-preview-count]")).toHaveText(
    "3 of 3 rows change"
  );
  const preview = page.locator("[data-bulk-preview]");
  await expect(preview).toContainText("A shared workspace for product crews.");
  await expect(preview).toContainText("Dedicated support for your crew.");
  // Rows without a match keep their text: only Studio Display's status changes.
  await expect(preview).not.toContainText("A display for the design studio.");
  await page.getByRole("button", { name: "Change 3 rows" }).click();
  await expect(page.getByRole("button", { name: "Undo" })).toBeVisible();
  await expect(row(page, "Workspace Pro")).toContainText("Active");
  await expect(row(page, "Team Support")).toContainText("Active");
  await expect(row(page, "Studio Display")).toContainText("Archived");

  // Undo puts every row back as it was.
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(row(page, "Studio Display")).toContainText("Draft");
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
  // Focus went back to the previous row's menu button without opening its
  // tooltip, so the next row's menu takes a plain click.
  await workspace.getByRole("button", { name: ROW_ACTIONS }).click();
  await page.getByRole("menuitem", { name: "Move to draft" }).click();
  await expect(dialog).toContainText("It leaves the catalogue");
  await dialog.getByRole("button", { name: "Move to draft" }).click();
  await expect(dialog).toBeHidden();
  await expect(workspace).toContainText("Draft");
});
