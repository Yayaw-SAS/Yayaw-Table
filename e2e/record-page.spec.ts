import { expect, type Page } from "@playwright/test";
import { test } from "./fixtures/test";

/**
 * A record outside a table in both editions (`?example=record-page`): one
 * value edited in place, undone, refused, a link the host draws, and every
 * value edited in the same surface.
 */
const COMPANY_URL = /#analytical-engines$/;
const open = (page: Page) => page.goto("/?example=record-page");
const value = (page: Page, label: string) =>
  page.locator(".yayaw-detail-field", { hasText: label });
const field = (page: Page, name: string) =>
  page.locator(`[data-field-name="${name}"]`).first();

test("edits a value where it is shown, undoes it and shows a refusal", async ({
  page,
}) => {
  await open(page);
  await expect(value(page, "Code").locator("[data-edit-field]")).toHaveCount(0);
  const name = value(page, "Name");
  await name.locator('[data-edit-field="name"]').click();
  const input = page.locator('[data-field-editor="name"] input');
  await expect(input).toBeFocused();
  await input.fill("Grace Hopper");
  await input.press("Enter");
  await expect(name).toContainText("Grace Hopper");
  await expect(
    page.getByRole("heading", { name: "Grace Hopper" })
  ).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(name).toContainText("Ada Lovelace");

  await name.locator('[data-edit-field="name"]').click();
  await input.fill("Refused");
  await input.press("Enter");
  await expect(page.locator("[data-field-editor]")).toContainText(
    "This name is not accepted."
  );
  await input.press("Escape");
  await expect(page.locator("[data-field-editor]")).toHaveCount(0);
});

test("keeps the host's link clickable on a value that edits in place", async ({
  page,
}) => {
  await open(page);
  await page.getByRole("link", { name: "Analytical Engines" }).click();
  await expect(page).toHaveURL(COMPANY_URL);
  await expect(page.locator("[data-field-editor]")).toHaveCount(0);
});

test("edits every value in the same surface, with a folded section and a prefill", async ({
  page,
}) => {
  await open(page);
  await page.locator("[data-record-edit]").click();
  await page.locator("[data-record-edit-all]").click();
  await expect(page.locator(".yayaw-record-surface")).toHaveCount(1);
  await expect(field(page, "city")).toBeHidden();
  await page.getByRole("button", { name: "Place" }).click();
  await field(page, "city").locator("input").fill("Paris");
  await expect(field(page, "country").locator("input")).toHaveValue("France");
  // Two fields share a line of the 6-column grid.
  const city = await field(page, "city").boundingBox();
  const country = await field(page, "country").boundingBox();
  expect(city?.y).toBe(country?.y);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(value(page, "City")).toContainText("Paris");
  await expect(value(page, "Country")).toContainText("France");
});

test("sits in a page that has its title and its actions, in two columns when there is room", async ({
  page,
}) => {
  await page.goto("/?example=record-page-header");
  await expect(page.getByRole("heading", { name: "Ada Lovelace" })).toHaveCount(
    1
  );
  await expect(page.locator(".yayaw-record-header")).toHaveCount(0);
  const main = page.locator('[data-column="main"]');
  const aside = page.locator('[data-column="aside"]');
  const top = async (column: typeof main) => (await column.boundingBox())?.y;
  await page.setViewportSize({ width: 1280, height: 900 });
  expect(await top(aside)).toBe(await top(main));
  await page.setViewportSize({ width: 820, height: 900 });
  expect((await top(aside)) ?? 0).toBeGreaterThan((await top(main)) ?? 0);

  // From nowhere in the page, the shortcut opens every value; the page keeps the title.
  await page.keyboard.press("ControlOrMeta+e");
  await expect(page.locator("[data-record-form]")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Edit all" })).toBeVisible();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  const menu = page.locator("[data-page-actions] [data-record-edit]");
  await expect(menu).toBeFocused();
  await menu.click();
  await page.locator("[data-record-edit-all]").click();
  await expect(page.locator("[data-record-form]")).toBeVisible();
});
