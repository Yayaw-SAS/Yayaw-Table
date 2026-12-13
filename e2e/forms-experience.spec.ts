import { expect, type Page } from "@playwright/test";
import { test } from "./fixtures/test";

/**
 * The record form experience in both editions (`?example=record-form`):
 * sections with anchors, an error summary that focuses the first faulty
 * field, a follow-up, date shortcuts, a collection template feeding a
 * computed total, creation from a field's search, a wizard, the discard
 * confirmation and automatic saving.
 */

const RECORD_FORM = "/?example=record-form";
/** 1000 with or without a thousands separator. */
const THOUSAND = /1,?000/;
const field = (page: Page, name: string) =>
  page.locator(`[data-field-name="${name}"]`).first();
const result = (page: Page) => page.locator("[data-demo-result] pre");

test("validates, reveals a follow-up and saves the computed total", async ({
  page,
}) => {
  await page.goto(RECORD_FORM);
  const nav = page.getByRole("navigation", { name: "Sections" });
  await expect(nav.getByRole("link")).toHaveText([
    "Project",
    "Client",
    "Order",
  ]);
  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.locator("[data-form-error-summary]")).toContainText(
    "Project name"
  );
  const name = field(page, "name").locator("input");
  await expect(name).toBeFocused();
  await expect(name).toHaveAttribute("aria-invalid", "true");
  await name.fill("Intranet");

  await expect(field(page, "kindDetail")).toHaveCount(0);
  await field(page, "kind").getByText("Other", { exact: true }).click();
  await field(page, "kindDetail").locator("input").fill("Migration");

  await field(page, "start").getByRole("button", { name: "Today" }).click();
  await field(page, "lines")
    .getByRole("button", { name: "Starter pack" })
    .click();
  await expect(field(page, "total").locator("output")).toHaveText(THOUSAND);

  await page.getByRole("button", { name: "Create", exact: true }).click();
  await expect(result(page)).toContainText('"name": "Intranet"');
  await expect(result(page)).toContainText('"kindDetail": "Migration"');
  await expect(result(page)).toContainText('"label": "Training"');
  // Computed values are shown, not sent: the host computes its own.
  await expect(result(page)).not.toContainText('"total"');
});

test("proposes similar records before creating one from the search", async ({
  page,
}) => {
  await page.goto(RECORD_FORM);
  await field(page, "company").getByRole("combobox").click();
  await page.keyboard.type("Northwind Labs");
  await expect(page.getByText("Already exists?")).toBeVisible();
  await expect(
    page.getByRole("option", { name: "Northwind Traders" })
  ).toBeVisible();
  await page.locator("[data-create-option]").click();
  await expect(field(page, "company").getByRole("combobox")).toContainText(
    "Northwind Labs"
  );
});

test("says who may create when creation is refused", async ({ page }) => {
  await page.goto(`${RECORD_FORM}&create=denied`);
  await field(page, "company").getByRole("combobox").click();
  await page.keyboard.type("Umbrella");
  await expect(
    page.getByText("You cannot create one: ask a manager")
  ).toBeVisible();
  await expect(page.locator("[data-create-option]")).toHaveCount(0);
});

test("asks before discarding changes on close", async ({ page }) => {
  await page.goto(RECORD_FORM);
  await field(page, "name").locator("input").fill("Draft");
  // Inline, the form is no layer: its Close button asks, as Escape does in a drawer.
  await page.getByRole("button", { name: "Close", exact: true }).click();
  const confirm = page.locator("[data-discard-confirm]");
  await expect(confirm).toContainText("Discard your changes?");
  await confirm.getByRole("button", { name: "Keep editing" }).click();
  await expect(confirm).toHaveCount(0);
  await expect(field(page, "name").locator("input")).toHaveValue("Draft");
});

test("walks a wizard one step at a time", async ({ page }) => {
  await page.goto(`${RECORD_FORM}&steps=1`);
  await expect(page.getByText("Step 1 of 3")).toBeVisible();
  await expect(field(page, "country")).toHaveCount(0);
  await field(page, "name").locator("input").fill("Wizard");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText("Step 2 of 3")).toBeVisible();
  await expect(field(page, "country")).toBeVisible();
  await expect(field(page, "name")).toHaveCount(0);
});

test("saves an edit form automatically", async ({ page }) => {
  await page.goto(`${RECORD_FORM}&mode=edit`);
  const name = field(page, "name").locator("input");
  await expect(name).toHaveValue("Website refresh");
  await name.fill("Website relaunch");
  await expect(page.locator("[data-form-status]")).toHaveText("Saved", {
    timeout: 5000,
  });
  await expect(result(page)).toContainText('"name": "Website relaunch"');
});
