import { expect, type Locator, type Page } from "@playwright/test";
import { test } from "./fixtures/test";

const VIEWS = "/?example=views";
const STANDALONE = "/?example=form";
const RECORDS = "/?example=records";
const REQUEST_SUCCESS = "Thank you! Your request is in the Draft column.";
const REQUIRED = "Answer this question.";
const SELECT_ROW = /^Select (row|Workspace Pro|Studio Display|Team Support)$/;
const WANTED_BY = /^Wanted by/;
const SERIAL_NUMBER = /^Serial number/;
const CREATED = /^Created/;
const BULK_EDIT = /^(Edit|Bulk edit)$/;
/** The Request form's consent to the privacy policy. */
const CONSENT = /^I agree that my request is processed/;

/** Selects are the table's own listboxes in both editions. */
const choose = async (page: Page, name: string, option: string) => {
  await page.getByRole("combobox", { name, exact: true }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
};

/** The same, for a select inside a part of the page (a dialog, a group). */
const chooseIn = async (
  page: Page,
  scope: Locator,
  name: string,
  option: string
) => {
  await scope.getByRole("combobox", { name, exact: true }).first().click();
  await page.getByRole("option", { name: option, exact: true }).click();
};

const progress = (page: Page) => page.locator("[data-form-progress]");

test.beforeEach(async ({ page }) => {
  await page.goto(VIEWS);
  await page.evaluate(() => localStorage.clear());
});

test("page layout: rules show, hide and require questions", async ({
  page,
}) => {
  await page.goto(STANDALONE);
  const form = page.getByRole("region", { name: "Standalone form" });
  const serial = form.getByRole("textbox", { name: "Serial number" });
  const more = form.getByRole("textbox", { name: "Tell us more" });
  await expect(serial).toHaveCount(0);
  await expect(more).toHaveCount(0);

  await form.getByRole("textbox", { name: "Project name" }).fill("Rules");
  await choose(page, "Category", "Hardware");
  await expect(serial).toBeVisible();
  // "Budget" is now required: the label shows it and sending needs it.
  const budget = form.getByRole("textbox", { name: "Budget" });
  await expect(budget).toHaveAttribute("required", "");
  await serial.fill("SN-1");
  await form.getByRole("button", { name: "Send request" }).click();
  await expect(budget).toBeFocused();
  await expect(budget).toHaveAccessibleDescription(
    `In euros, excluding tax. ${REQUIRED}`
  );

  await choose(page, "Category", "Other");
  await expect(serial).toHaveCount(0);
  await expect(more).toBeVisible();
  await expect(budget).not.toHaveAttribute("required", "");
  await more.fill("A custom project");
  await form.getByRole("checkbox", { name: CONSENT }).check();
  await form.getByRole("button", { name: "Send request" }).click();
  await expect(form.getByText(REQUEST_SUCCESS)).toBeVisible();

  // The hidden serial number was not sent with the response.
  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("yayaw-demo-form-responses") ?? "[]")
  );
  expect(saved.at(-1)).toMatchObject({
    name: "Rules",
    category: "Other",
    details: "A custom project",
  });
  expect(saved.at(-1).serialNumber).toBeUndefined();
});

test("steps layout: progress, Back/Next/Skip, conditional steps, review and submit", async ({
  page,
}) => {
  await page.goto(VIEWS);
  await page.getByRole("tab", { name: "Guided request" }).click();
  await expect(progress(page)).toHaveText("Step 1 of 5");
  await expect(page.getByRole("button", { name: "Back" })).toBeHidden();

  const name = page.getByRole("textbox", { name: "Project name" });
  await name.fill("Guided");
  // Enter goes to the next step.
  await name.press("Enter");
  await expect(progress(page)).toHaveText("Step 2 of 5");
  await expect(progress(page)).toHaveAttribute("aria-valuetext", "Step 2 of 5");
  await choose(page, "Category", "Hardware");
  // The serial number step appears.
  await expect(progress(page)).toHaveText("Step 2 of 6");
  await page.getByRole("button", { name: "Next" }).click();

  // Budget is required for hardware: no Skip, and Next checks it.
  await expect(progress(page)).toHaveText("Step 3 of 6");
  await expect(page.getByRole("button", { name: "Skip" })).toBeHidden();
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByText(REQUIRED)).toBeVisible();
  await page.getByRole("textbox", { name: "Budget" }).fill("1500");
  await page.getByRole("button", { name: "Next" }).click();

  await expect(progress(page)).toHaveText("Step 4 of 6");
  await expect(
    page.getByRole("textbox", { name: "Serial number" })
  ).toBeVisible();
  await page.getByRole("button", { name: "Back" }).click();
  await expect(progress(page)).toHaveText("Step 3 of 6");
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("textbox", { name: "Serial number" }).fill("SN-9");
  await page.getByRole("button", { name: "Next" }).click();

  // Optional question: Skip goes on without an answer.
  await expect(progress(page)).toHaveText("Step 5 of 6");
  await page.getByRole("button", { name: "Skip" }).click();
  await expect(progress(page)).toHaveText("Step 6 of 6");
  await expect(page.getByText("Review your answers")).toBeVisible();
  const review = page.locator("[data-form-review]");
  await expect(review).toContainText("Guided");
  await expect(review).toContainText("SN-9");

  // Changing the category skips the serial number step again.
  await page.getByRole("button", { name: "Change Category" }).click();
  await expect(progress(page)).toHaveText("Step 2 of 6");
  await choose(page, "Category", "Service");
  await expect(progress(page)).toHaveText("Step 2 of 5");
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByRole("button", { name: "Skip" })).toBeVisible();
  await page.getByRole("button", { name: "Next" }).click();
  await expect(progress(page)).toHaveText("Step 4 of 5");
  await expect(page.getByRole("button", { name: "Wanted by" })).toBeVisible();
  await page.getByRole("button", { name: "Next" }).click();
  await expect(review).not.toContainText("SN-9");
  // The consent, placed last, is on the last step: the review.
  const consent = review.getByRole("checkbox", { name: CONSENT });
  await page.getByRole("button", { name: "Send request" }).click();
  await expect(consent).toBeFocused();
  await expect(consent).toHaveAttribute("aria-invalid", "true");
  await expect(review.getByText("Check this box to continue.")).toBeVisible();
  await consent.check();
  await page.getByRole("button", { name: "Send request" }).click();
  await expect(page.getByText(REQUEST_SUCCESS)).toBeVisible();
});

test("the form builder edits conditions in place and shows their summary", async ({
  page,
}) => {
  await page.goto(VIEWS);
  await page.getByRole("tab", { name: "Request", exact: true }).click();
  const wanted = page.getByRole("button", { name: WANTED_BY });
  await expect(wanted).toBeVisible();
  await page
    .locator("[data-form-toolbar]")
    .getByRole("button", { name: "Edit form" })
    .click();
  const builder = page.getByRole("dialog", { name: "Edit form" });
  const outline = builder.locator("[data-form-builder-outline]");
  // The shipped rules mark their questions and are summarised in their properties.
  const serial = outline.getByRole("button", { name: SERIAL_NUMBER });
  await expect(serial).toContainText("has conditions");
  await serial.click();
  const properties = builder.locator("[data-form-builder-properties]");
  await expect(properties.locator("[data-form-rule-summary]")).toHaveText(
    "Shown when Category is Hardware"
  );

  // A question's conditions are edited in its properties.
  await outline.getByRole("button", { name: WANTED_BY }).click();
  const dialog = properties.locator("[data-form-rules]");
  await expect(dialog).toContainText("Always shown.");
  await dialog.getByRole("button", { name: "Add a condition" }).click();
  const issue = dialog.locator("[data-rule-issue]");
  await expect(issue).toHaveText("Choose a question.");
  const question = dialog.getByRole("combobox", {
    name: "Question",
    exact: true,
  });
  await expect(question).toHaveAttribute("aria-invalid", "true");
  await expect(question).toHaveAccessibleDescription("Choose a question.");
  await chooseIn(page, dialog, "Question", "Category");
  await expect(issue).toHaveText("Enter a value.");
  await chooseIn(page, dialog, "Value", "Software");
  await expect(issue).toHaveCount(0);

  // A nested group: an indented card with its own All/Any toggle.
  await dialog.getByRole("button", { name: "Add group" }).click();
  const group = dialog.locator("[data-rule-group]");
  await expect(group.getByRole("radio", { name: "Any" })).toBeChecked();
  await chooseIn(page, group, "Question", "Budget");
  await chooseIn(page, group, "Comparison", ">");
  const amount = group.getByRole("textbox", { name: "Value", exact: true });
  await amount.fill("1000");
  await amount.press("Enter");
  await group.getByRole("button", { name: "Add condition" }).click();
  await chooseIn(
    page,
    group.locator("[data-rule-condition]").nth(1),
    "Question",
    "Budget"
  );
  await chooseIn(
    page,
    group.locator("[data-rule-condition]").nth(1),
    "Comparison",
    "is empty"
  );
  await expect(issue).toHaveCount(0);
  // Every condition keeps a short, complete comparison.
  await expect(
    group.getByRole("combobox", { name: "Comparison", exact: true }).nth(1)
  ).toContainText("is empty");
  await expect(dialog.locator("[data-form-rule-summary]")).toHaveText(
    "Shown when Category is Software and (Budget > 1000 or Budget is empty)"
  );
  await builder.getByRole("button", { name: "Save", exact: true }).click();
  await builder.getByRole("button", { name: "Close", exact: true }).click();
  await expect(builder).toBeHidden();

  await expect(wanted).toHaveCount(0);
  await choose(page, "Category", "Software");
  await expect(wanted).toBeVisible();
  const budget = page.getByRole("textbox", { name: "Budget" });
  await budget.fill("500");
  await expect(wanted).toHaveCount(0);
  await budget.fill("2000");
  await expect(wanted).toBeVisible();
});

test("the create form applies its condition and picks dates in a calendar", async ({
  page,
}) => {
  await page.goto(RECORDS);
  await page.getByRole("button", { name: "Add item" }).click();
  const dialog = page.getByRole("dialog", { name: "Create" });
  await dialog.getByRole("textbox", { name: "Name" }).fill("Rack server");
  await choose(page, "Category", "Hardware");
  // Same controls in both editions: the table's dropdowns and the shared
  // date input, whose calendar fills the typed text.
  const created = dialog.getByRole("textbox", { name: CREATED });
  await dialog
    .locator('[data-slot="date-input"]')
    .filter({ has: page.getByRole("textbox", { name: CREATED }) })
    .getByRole("button", { name: "Open the calendar" })
    .click();
  const today = new Date();
  await page
    .getByRole("button", {
      name: new Intl.DateTimeFormat("en", { dateStyle: "full" }).format(today),
    })
    .click();
  await expect(created).toHaveValue(
    new Intl.DateTimeFormat("en-US", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(today)
  );
  // A create form names its action "Create" (it said "Save" before).
  await dialog.getByRole("button", { name: "Create", exact: true }).click();
  await expect(
    dialog.getByText("Description is required").first()
  ).toBeVisible();

  await choose(page, "Category", "Service");
  await dialog.getByRole("button", { name: "Create", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("Rack server").first()).toBeVisible();
});

test("bulk edit notes conditions on values that differ across rows", async ({
  page,
}) => {
  await page.goto(RECORDS);
  const rows = page.getByRole("checkbox", { name: SELECT_ROW });
  await rows.nth(0).click();
  await rows.nth(1).click();
  await page.getByRole("button", { name: BULK_EDIT }).click();
  await page.getByRole("button", { name: "Add a field" }).click();
  await page.locator('[data-bulk-option="description"]').click();
  // The rule names the field to choose first, with a button that adds it.
  const mixed = page.locator('[data-bulk-mixed="description"]');
  await expect(mixed).toContainText(
    "Category differs across the selection, so this rule does not apply. Choose Category first."
  );
  await mixed.getByRole("button", { name: "Choose Category" }).click();
  // An added field keeps its values until an operation is chosen.
  await page
    .locator('[data-bulk-field="category"] [data-bulk-op="replace"]')
    .click();
  await choose(page, "Category", "Service");
  await expect(page.locator('[data-bulk-mixed="description"]')).toHaveCount(0);
});
