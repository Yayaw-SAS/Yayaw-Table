import { expect, type Locator, type Page } from "@playwright/test";
import { test } from "./fixtures/test";

/**
 * The layer contract in both editions (`?example=layers`): a list in a drawer
 * in a modal, a date picker in that drawer, a tooltip on a sticky footer and
 * a toast are each drawn on top, and Escape closes one layer at a time,
 * giving the focus back to what opened it.
 */

/** Whether the element is the one painted at its own center. */
const isOnTop = (locator: Locator) =>
  locator.evaluate((element) => {
    const box = element.getBoundingClientRect();
    const hit = document.elementFromPoint(
      box.left + box.width / 2,
      box.top + box.height / 2
    );
    return Boolean(hit && (element === hit || element.contains(hit)));
  });

/**
 * The z-index the element stacks with on the page: the outermost ancestor
 * that sets one. A modal makes the rest of the page ignore the pointer, so a
 * toast is compared by its stacking order rather than hit-tested.
 */
const MONDAY_FR = /^lun/i;

const pageZIndex = (locator: Locator) =>
  locator.evaluate((element) => {
    let z = 0;
    for (
      let node: Element | null = element;
      node && node !== document.body;
      node = node.parentElement
    ) {
      const value = Number.parseInt(getComputedStyle(node).zIndex, 10);
      if (Number.isFinite(value)) {
        z = value;
      }
    }
    return z;
  });

const openDrawer = async (page: Page, query = "") => {
  await page.goto(`/?example=layers${query}`);
  await page.locator("[data-layers-open-modal]").click();
  await expect(page.locator("[data-layers-modal]")).toBeVisible();
  await page.locator("[data-layers-open-drawer]").click();
  await expect(page.locator("[data-layers-drawer]")).toBeVisible();
};

const regionTrigger = (page: Page) =>
  page.locator("[data-layers-drawer]").getByRole("combobox").first();

test("opens a list in a drawer in a modal above both", async ({ page }) => {
  await openDrawer(page);
  await regionTrigger(page).click();
  const option = page.getByRole("option", { name: "South" });
  await expect(option).toBeVisible();
  expect(await isOnTop(option)).toBe(true);
  await option.click();
  await expect(page.locator("[data-layers-value]")).toContainText("south");
  // Choosing closed the list only.
  await expect(page.locator("[data-layers-drawer]")).toBeVisible();
});

test("closes one layer per Escape and gives the focus back", async ({
  page,
}) => {
  await openDrawer(page);
  const trigger = regionTrigger(page);
  await trigger.click();
  await expect(page.getByRole("listbox")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  await expect(page.locator("[data-layers-drawer]")).toBeVisible();
  await expect(trigger).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-layers-drawer]")).toHaveCount(0);
  await expect(page.locator("[data-layers-modal]")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-layers-modal]")).toHaveCount(0);
});

test("types a French date and opens a calendar starting on Monday above the drawer", async ({
  page,
}) => {
  await openDrawer(page, "&locale=fr");
  const input = page.locator("[data-layers-drawer] input[data-date-input]");
  await expect(input).toHaveValue("15/03/2027");
  await input.fill("1/4/27");
  await expect(page.locator("[data-layers-value]")).toContainText("2027-04-01");
  await page.locator("[data-layers-drawer] [data-date-input-calendar]").click();
  // React draws a `grid`, Reka (Vue) an `application` table.
  const grid = page.locator("table").filter({ has: page.locator("th") });
  await expect(grid).toBeVisible();
  expect(await isOnTop(grid)).toBe(true);
  const firstWeekday = grid.locator("th").first();
  await expect(firstWeekday).toHaveText(MONDAY_FR);
  // Escape closes the calendar, then the drawer.
  await page.keyboard.press("Escape");
  await expect(grid).toHaveCount(0);
  await expect(page.locator("[data-layers-drawer]")).toBeVisible();
});

test("shows a footer tooltip above the sticky footer", async ({ page }) => {
  await page.goto("/?example=layers");
  await page.locator("[data-layers-tooltip]").hover();
  const tooltip = page.locator('[data-slot="tooltip-content"]');
  await expect(tooltip).toBeVisible();
  expect(await isOnTop(tooltip)).toBe(true);
});

test("shows a toast above an open modal", async ({ page }) => {
  await page.goto("/?example=layers");
  await page.locator("[data-layers-open-modal]").click();
  await page.locator("[data-layers-toast]").click();
  const toast = page.getByText("Saved", { exact: true }).first();
  await expect(toast).toBeVisible();
  const modal = page.locator("[data-layers-modal]");
  expect(await pageZIndex(toast)).toBeGreaterThan(await pageZIndex(modal));
});
