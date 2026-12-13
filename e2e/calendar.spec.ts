import { expect, type Page } from "@playwright/test";
import { test } from "./fixtures/test";

/** As in Notion, the "Display mode" row shows the mode and opens the layout tiles. */
const DISPLAY_MODE_ROW = /^Display mode/;
const CALENDAR_MODE = /calendar/i;

const DUE_FIELD = /^Due/;

const CALENDAR = "/?example=views&views-display=calendar";
const SETTINGS_PARAM = "views-calendar";
const CARD_SETTINGS = /^card settings/i;

const event = (page: Page, title: string) =>
  page.locator(".yayaw-calendar-event", { hasText: title });
const day = (page: Page, date: string) =>
  page.locator(`[role="gridcell"][data-date="${date}"]`);
const settingsParam = (page: Page) =>
  JSON.parse(new URL(page.url()).searchParams.get(SETTINGS_PARAM) ?? "{}");

const dragTo = async (page: Page, title: string, date: string) => {
  const from = await event(page, title).boundingBox();
  const to = await day(page, date).boundingBox();
  if (!(from && to)) {
    throw new Error(`Cannot drag ${title} to ${date}`);
  }
  await page.mouse.move(from.x + 20, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + 60, from.y + 10, { steps: 5 });
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, {
    steps: 10,
  });
  await page.mouse.up();
};

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-09-23T10:00:00"));
});

test("records appear on their date in the month grid", async ({ page }) => {
  await page.goto(CALENDAR);
  await expect(page.locator("[data-calendar-title]")).toHaveText(
    "September 2026"
  );
  await expect(day(page, "2026-09-02")).toContainText("Alpha launch");
  await expect(day(page, "2026-09-18")).toContainText("Foxtrot portal");
  await expect(
    event(page, "Alpha launch").locator(".yayaw-tag")
  ).toHaveAttribute("data-colored", "true");
});

test("the layout is a view setting kept in the URL", async ({ page }) => {
  await page.goto(CALENDAR);
  // The calendar's own layout, not the toolbar's "List" display mode.
  await page
    .locator("[data-calendar-layout]")
    .getByRole("button", { name: "List", exact: true })
    .click();
  await expect(page.locator("[data-calendar-layout]")).toHaveAttribute(
    "data-calendar-layout",
    "list"
  );
  await expect
    .poll(() => settingsParam(page))
    .toMatchObject({ layout: "list" });
  await page.reload();
  await expect(
    page
      .locator("[data-calendar-layout]")
      .getByRole("button", { name: "List", exact: true })
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Charlie display")).toBeVisible();
});

test("settings from a shared link hide weekends and start weeks on Sunday", async ({
  page,
}) => {
  const settings = { showWeekends: false, weekStartsOn: 0 };
  await page.goto(
    `${CALENDAR}&${SETTINGS_PARAM}=${encodeURIComponent(JSON.stringify(settings))}`
  );
  await expect(day(page, "2026-09-02")).toBeVisible();
  await expect(day(page, "2026-09-05")).toHaveCount(0);
  await expect(page.getByRole("columnheader").first()).toContainText("Mon");
});

test("dragging a record to another day saves its new date", async ({
  page,
}) => {
  await page.goto(CALENDAR);
  await dragTo(page, "Alpha launch", "2026-09-03");
  await expect(day(page, "2026-09-03")).toContainText("Alpha launch");
  // Leaving the month and coming back reloads rows from the list action.
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.locator("[data-calendar-title]")).toHaveText(
    "October 2026"
  );
  await page.getByRole("button", { name: "Previous" }).click();
  await expect(day(page, "2026-09-03")).toContainText("Alpha launch");
  await expect(day(page, "2026-09-02")).not.toContainText("Alpha launch");
});

test("clicking a day opens the create form with that date", async ({
  page,
}) => {
  await page.goto(CALENDAR);
  await day(page, "2026-09-22").click({ position: { x: 40, y: 70 } });
  const form = page.getByRole("dialog");
  await expect(form).toBeVisible();
  // The create form's date is the shared date input in both editions: the
  // day is typed in the locale's order, with a calendar beside it.
  await expect(form.getByRole("textbox", { name: DUE_FIELD })).toHaveValue(
    "09/22/2026"
  );
});

test("calendar settings are offered in the view menu", async ({ page }) => {
  await page.goto(CALENDAR);
  await page.getByRole("button", { name: "View settings" }).click();
  const menu = page.getByRole("dialog", { name: "View settings" });
  await expect(
    menu.getByRole("button", { name: DISPLAY_MODE_ROW })
  ).toContainText(CALENDAR_MODE);
  await menu.getByRole("button", { name: CARD_SETTINGS }).click();
  await expect(
    page.getByRole("combobox", { name: "Date", exact: true })
  ).toContainText("Due");
  await expect(page.getByRole("combobox", { name: "Color" })).toContainText(
    "Status"
  );
  await expect(page.getByRole("combobox", { name: "Weekends" })).toContainText(
    "On"
  );
});

test("clicking an event opens its record view", async ({ page }) => {
  await page.goto(CALENDAR);
  await event(page, "Bravo audit").click();
  await expect(page.getByText("Activity").first()).toBeVisible();
});

test("fields from a shared link show under the title, with their labels", async ({
  page,
}) => {
  const settings = {
    cardColumnIds: ["category", "price"],
    showCardLabels: true,
  };
  await page.goto(
    `${CALENDAR}&${SETTINGS_PARAM}=${encodeURIComponent(JSON.stringify(settings))}`
  );
  const alpha = event(page, "Alpha launch");
  await expect(alpha.locator('[data-calendar-field="category"]')).toHaveText(
    "Category: Software"
  );
  await expect(alpha.locator('[data-calendar-field="price"]')).toHaveText(
    "Price: €49.00"
  );
});

test("the fields shown on events are chosen in the calendar settings", async ({
  page,
}) => {
  await page.goto(CALENDAR);
  const alpha = event(page, "Alpha launch");
  await expect(alpha.locator("[data-calendar-field]")).toHaveCount(0);
  await page.getByRole("button", { name: "View settings" }).click();
  const menu = page.getByRole("dialog", { name: "View settings" });
  await menu.getByRole("button", { name: CARD_SETTINGS }).click();
  await page.getByRole("button", { name: "Fields" }).click();
  await page.getByRole("checkbox", { name: "Category" }).click();
  await expect(alpha.locator('[data-calendar-field="category"]')).toHaveText(
    "Software"
  );
  await expect
    .poll(() => settingsParam(page))
    .toMatchObject({ cardColumnIds: ["category"] });
});

test("bounds extra event fields without removing the event", async ({
  page,
}) => {
  const limits = encodeURIComponent(
    JSON.stringify({
      cardColumnIds: ["status", "category"],
      maxProperties: 1,
      eventsPerDay: 2,
    })
  );
  await page.goto(`${CALENDAR}&${SETTINGS_PARAM}=${limits}`);
  const launch = event(page, "Alpha launch");
  await expect(launch).toContainText("Active");
  await expect(launch).not.toContainText("Software");
});
