import { expect } from "@playwright/test";
import { test } from "./fixtures/test";

const EDIT_ALL = /^Edit all/;

test("saved view counts and record subtitle tones work in table, list and gallery", async ({
  page,
}) => {
  await page.goto("/?example=records&recordOptions");
  const badge = "[data-view-count]";
  const table = page.locator('[data-view-tab="table-count"]');
  const list = page.locator('[data-view-tab="list-count"]');
  const gallery = page.getByRole("tab", { name: "Gallery counts" });
  await expect(table.locator(badge)).toHaveText("0");
  await expect(list.locator(badge)).toHaveText("3");
  const warning = page
    .locator('.yayaw-record-cell-subtitle[data-tone="warning"]')
    .first();
  for (const tab of [table, list, gallery]) {
    await tab.click();
    await expect(tab).toHaveAttribute("aria-selected", "true");
    await expect(warning).toHaveText("Draft");
    await expect(warning).toHaveCSS("color", "rgb(180, 83, 9)");
  }
  await expect(gallery.locator(badge)).toHaveCount(0);
});

test("record header actions work with the keyboard and receive the active record", async ({
  page,
}) => {
  await page.goto("/?example=records&recordOptions");
  await page.getByText("Studio Display", { exact: true }).click();
  const menu = page.getByRole("button", { name: "Record actions" });
  await menu.focus();
  await page.keyboard.press("Enter");
  const archive = page.getByRole("menuitem", { name: "Preview archive" });
  await expect(archive).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
  await expect(archive).toBeHidden();
  // "Edit all" comes first in the record's menu, then the host's actions.
  await menu.press("ArrowDown");
  await expect(page.getByRole("menuitem", { name: EDIT_ALL })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(archive).toBeFocused();
  await archive.press("Enter");
  await expect(
    page.getByText("Archive preview for Studio Display", { exact: true })
  ).toBeVisible();
});
