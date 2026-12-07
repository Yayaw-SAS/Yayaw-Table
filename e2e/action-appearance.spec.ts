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

test("bulk action hover waits 150 ms while hit targets and keyboard focus stay fixed", async ({
  page,
}) => {
  const start = new Date("2026-01-01T00:00:00Z");
  await page.clock.install({ time: start });
  await page.goto("/?example=records&actions=custom");
  await page
    .getByRole("row")
    .filter({ hasText: "Workspace Pro" })
    .getByRole("checkbox")
    .check();
  const bar = page.locator('[data-slot="bulk-actions-bar"]');
  const archive = bar.getByRole("button", {
    name: "Archive selection",
    exact: true,
  });
  const neighbor = archive.locator("xpath=preceding-sibling::button[1]");
  const archiveTip = page
    .locator('[data-slot="tooltip-content"]')
    .filter({ hasText: "Archive selection" });
  await expect(neighbor).toBeVisible();
  await bar.evaluate((element) =>
    Promise.all(
      element.parentElement
        ?.getAnimations()
        .map((animation) => animation.finished) ?? []
    )
  );
  await page.clock.pauseAt(new Date(start.getTime() + 10_000));

  const neighborBounds = await neighbor.boundingBox();
  const archiveBounds = await archive.boundingBox();
  if (!(neighborBounds && archiveBounds)) {
    throw new Error("Missing bulk action bounds");
  }
  await page.mouse.move(
    neighborBounds.x + neighborBounds.width / 2,
    neighborBounds.y + neighborBounds.height / 2
  );
  await page.clock.runFor(250);
  await expect(page.locator('[data-slot="tooltip-content"]')).toBeVisible();
  expect(await archive.boundingBox()).toEqual(archiveBounds);

  await page.mouse.move(
    archiveBounds.x + archiveBounds.width / 2,
    archiveBounds.y + archiveBounds.height / 2
  );
  await page.clock.runFor(149);
  await expect(archiveTip).toHaveCount(0);
  await page.clock.runFor(1);
  await expect(archiveTip).toBeVisible();
  expect(await archive.boundingBox()).toEqual(archiveBounds);
  expect(await neighbor.boundingBox()).toEqual(neighborBounds);
  expect(
    await archiveTip.evaluate(
      (element) =>
        getComputedStyle(element.parentElement ?? element).pointerEvents
    )
  ).toBe("none");

  await page.mouse.move(0, 0);
  await neighbor.focus();
  await page.keyboard.press("Tab");
  await expect(archive).toBeFocused();
  await expect(archiveTip).toBeVisible();

  await page.keyboard.press("Escape");
  await page.mouse.click(
    archiveBounds.x + archiveBounds.width / 2,
    archiveBounds.y + archiveBounds.height / 2
  );
  await expect(
    page.getByRole("alertdialog", { name: "Archive selected products?" })
  ).toBeVisible();
});
