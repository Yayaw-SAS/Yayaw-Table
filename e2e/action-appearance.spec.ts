import { expect } from "@playwright/test";
import { test } from "./fixtures/test";

const ROW_ACTIONS = /^(Actions|Open actions menu)$/;

test("customizes row and bulk actions and keeps typed deletion confirmation", async ({
  page,
}) => {
  await page.goto("/?example=records&actions=custom");
  const first = page.getByRole("row").filter({ hasText: "Workspace Pro" });
  await first.getByRole("button", { name: ROW_ACTIONS }).click();

  await expect(
    page.getByRole("menuitem", { name: "Update product" })
  ).toBeVisible();
  const archive = page.getByRole("menuitem", { name: "Archive product" });
  await expect(archive).toHaveCSS("color", "rgb(37, 99, 235)");
  await expect(archive.locator("svg.lucide-archive")).toBeVisible();
  await archive.click();
  const rowDialog = page.getByRole("alertdialog", {
    name: "Archive this product?",
  });
  const confirmRow = rowDialog.getByRole("button", { name: "Confirm archive" });
  await expect(confirmRow).toHaveCSS("color", "rgb(37, 99, 235)");
  await expect(confirmRow).toBeDisabled();
  await rowDialog.getByRole("textbox").fill("ARCHIVE");
  await confirmRow.click();
  await expect(first).toHaveCount(0);

  const second = page.getByRole("row").filter({ hasText: "Studio Display" });
  await second.getByRole("checkbox").check();
  const archiveBulk = page.getByRole("button", { name: "Archive selection" });
  await expect(archiveBulk).toHaveCSS("color", "rgb(124, 58, 237)");
  await expect(archiveBulk.locator("svg.lucide-archive")).toBeVisible();
  await archiveBulk.click();
  const bulkDialog = page.getByRole("alertdialog", {
    name: "Archive selected products?",
  });
  const confirmBulk = bulkDialog.getByRole("button", {
    name: "Confirm bulk archive",
  });
  await expect(confirmBulk).toHaveCSS("color", "rgb(124, 58, 237)");
  await expect(confirmBulk).toBeDisabled();
  await bulkDialog.getByRole("textbox").fill("ARCHIVE");
  await confirmBulk.click();
  await expect(second).toHaveCount(0);
});
