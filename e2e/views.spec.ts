import { expect, type Page } from "@playwright/test";
import { test } from "./fixtures/test";

const EXAMPLE = "/?example=views";
const PURPLE_LANE = /--yayaw-tag-purple/;
const DISPLAY_PARAM = "views-display";
const ADDITIONAL_LANES = /Additional lanes/;
const SETTINGS = "View settings";
const FILTERS = /^filters?/i;
const SORT = /^sort/i;
const FIELD_LABELS = /^(Category|Name|Price|Status)$/;
const VISIBILITY_SETTINGS = /^(columns|properties)/i;
const DENSITY = /density/i;
const NAME_HEADER = /^\s*Name\s*$/;
const ALPHA_TITLE = /^Alpha launch$/;
const SEARCH_PLACEHOLDER = /^search/i;
const ROW_ACTIONS = /^(actions|row actions)$/i;
const REORDER = /reorder|réordonner/i;
const TWO_RULES = [
  {
    id: "a",
    columnId: "status",
    type: "select",
    operator: "is",
    values: ["Active"],
    isActive: true,
  },
  {
    id: "b",
    columnId: "category",
    type: "select",
    operator: "is",
    values: ["Service"],
    isActive: true,
  },
];
const FEED_MODE = /^feed$/i;
const DISPLAY_MODE_ROW = /^Display mode/;
const MODE = {
  gallery: /^gallery$/i,
  kanban: /^kanban$/i,
  list: /^list$/i,
  table: /^table$/i,
} as const;

const openViewMenu = async (page: Page) => {
  await page.getByRole("button", { name: SETTINGS }).click();
  return page.getByRole("dialog", { name: SETTINGS });
};

/** As in Notion, the "Display mode" row shows the mode and opens the layout tiles. */
const displayModes = (page: Page) =>
  page
    .getByRole("dialog", { name: SETTINGS })
    .getByRole("button", { name: DISPLAY_MODE_ROW });

const chooseMode = async (page: Page, mode: RegExp) => {
  const menu = page.getByRole("dialog", { name: SETTINGS });
  if (await menu.isVisible()) {
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
  }
  await openViewMenu(page);
  await displayModes(page).click();
  // The layout screen is titled after the display mode.
  await page.getByRole("dialog").getByRole("button", { name: mode }).click();
  // Back to the settings, where the other options are.
  await page.getByRole("dialog").getByRole("button", { name: "Back" }).click();
};

const expectMode = async (page: Page, mode: RegExp) => {
  const menu = page.getByRole("dialog", { name: SETTINGS });
  if (await menu.isVisible()) {
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
  }
  await openViewMenu(page);
  // The row reads "Display mode" then the current mode.
  await expect(displayModes(page)).toContainText(
    new RegExp(mode.source.replace("^", "").replace("$", ""), "i")
  );
  await page.keyboard.press("Escape");
};

/** Views and their actions have their own menu, next to the tabs. */
const openViewActions = async (page: Page) => {
  const menu = page.getByRole("dialog", { name: SETTINGS });
  if (await menu.isVisible()) {
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
  }
  await page.getByRole("button", { name: "View actions" }).click();
};

const displayParam = (page: Page) =>
  new URL(page.url()).searchParams.get(DISPLAY_PARAM);
const urlParam = (page: Page, key: string) =>
  new URL(page.url()).searchParams.get(key);

const ORDER_PARAM = "views-order";
const isDataColumn = (id: string) => id !== "select" && id !== "actions";
/** The first three data columns of the table, left to right. */
const leadColumns = async (page: Page): Promise<string[]> =>
  (
    await page
      .locator("tbody tr")
      .first()
      .locator("td[data-column-id]")
      .evaluateAll((cells) =>
        cells.map((cell) => cell.getAttribute("data-column-id") ?? "")
      )
  )
    .filter(isDataColumn)
    .slice(0, 3);
/** The first three data columns of the URL's column order. */
const urlLeadColumns = (page: Page): string[] =>
  (JSON.parse(urlParam(page, ORDER_PARAM) ?? "[]") as string[])
    .filter(isDataColumn)
    .slice(0, 3);

test.beforeEach(async ({ page }) => {
  await page.goto(EXAMPLE);
  await page.evaluate(() => localStorage.clear());
  await page.goto(EXAMPLE);
  await expect(page.getByText("Alpha launch").first()).toBeVisible();
});

test("the first filter is directly accessible and can be cleared from its summary", async ({
  page,
}) => {
  await page.locator("[data-filter-chip-add]").click();
  await expect(page.getByRole("dialog", { name: SETTINGS })).toHaveCount(0);
  await page.locator('[data-filter-property="status"]').click();
  await page
    .locator('[data-filter-rule="status"]')
    .getByRole("checkbox", { name: "Active", exact: true })
    .check();
  await page.keyboard.press("Escape");
  await expect(page.locator('[data-filter-chip="status"]')).toContainText(
    "Active"
  );
  await expect(page.getByText("Bravo audit", { exact: true })).toHaveCount(0);
  await page.locator("[data-filter-chips-clear]").click();
  await expect(page.getByText("Bravo audit", { exact: true })).toBeVisible();
  await expect(page.locator("[data-filter-chip]")).toHaveCount(0);
  await expect(page.locator("[data-filter-chip-add]")).toBeVisible();
  await expect(page.locator("[data-filter-chips-clear]")).toHaveCount(0);
});

test("switching the display mode writes it to the URL and survives a reload", async ({
  page,
}) => {
  await chooseMode(page, MODE.kanban);
  await expect.poll(() => displayParam(page)).toBe("kanban");
  await page.keyboard.press("Escape");

  await page.reload();
  await expectMode(page, MODE.kanban);
});

test("a shared link opens the requested display mode", async ({ page }) => {
  await page.goto(`${EXAMPLE}&${DISPLAY_PARAM}=gallery`);
  await expectMode(page, MODE.gallery);
});

test("a display mode the table does not offer falls back to the default", async ({
  page,
}) => {
  await page.goto(`${EXAMPLE}&${DISPLAY_PARAM}=gantt`);
  await expect(page.getByText("Alpha launch").first()).toBeVisible();
  await expectMode(page, MODE.table);
});

test("field pickers sort labels without reordering table columns", async ({
  page,
}) => {
  const columnOrder = ["status", "name", "category"];
  await page.addInitScript(() => {
    localStorage.setItem("views-column-drag-enabled", "false");
  });
  await page.goto(
    `${EXAMPLE}&${ORDER_PARAM}=${encodeURIComponent(JSON.stringify(columnOrder))}`
  );
  await expect.poll(() => leadColumns(page)).toEqual(columnOrder);

  await page.locator("[data-filter-chip-add]").click();
  await expect(
    page
      .locator("[data-filter-property-picker] [data-filter-property] span")
      .filter({ hasText: FIELD_LABELS })
  ).toHaveText(["Category", "Name", "Price", "Status"]);
  await page.locator("[data-filter-add-advanced]").click();
  await expect(
    page
      .locator("[data-advanced-rule] select")
      .first()
      .locator("option")
      .filter({ hasText: FIELD_LABELS })
  ).toHaveText(["Category", "Name", "Price", "Status"]);
  await page.goto(page.url());

  const settings = await openViewMenu(page);
  await settings.getByRole("button", { name: VISIBILITY_SETTINGS }).click();
  const properties = page.getByRole("dialog");
  await expect(
    properties.getByText("Serial number", { exact: true })
  ).toHaveCount(0);
  await expect(properties.getByText("Details", { exact: true })).toBeVisible();
  await expect(properties.getByText(FIELD_LABELS)).toHaveText([
    "Category",
    "Name",
    "Price",
    "Status",
  ]);
  await expect.poll(() => leadColumns(page)).toEqual(columnOrder);
});

test("sort field choices retain the priority of active sorts", async ({
  page,
}, testInfo) => {
  const sorting = [
    { id: "price", desc: false },
    { id: "status", desc: true },
  ];
  await page.goto(
    `${EXAMPLE}&views-sort=${encodeURIComponent(JSON.stringify(sorting))}`
  );
  const settings = await openViewMenu(page);
  await settings.getByRole("button", { name: SORT }).click();

  if (testInfo.project.name === "vue") {
    const first = page.getByRole("combobox", { name: "Sort 1" });
    await expect(first).toHaveText("Price");
    await expect(page.getByRole("combobox", { name: "Sort 2" })).toHaveText(
      "Status"
    );
    await first.click();
    await expect(page.getByRole("option", { name: FIELD_LABELS })).toHaveText([
      "Category",
      "Name",
      "Price",
      "Status",
    ]);
  } else {
    await expect(page.getByRole("dialog").getByText(FIELD_LABELS)).toHaveText([
      "Price",
      "Status",
      "Category",
      "Name",
    ]);
  }
  expect(JSON.parse(urlParam(page, "views-sort") ?? "[]")).toEqual(sorting);
});

test("a link naming only a saved view opens it with its settings", async ({
  page,
}) => {
  await page.goto(`${EXAMPLE}&view=updates`);
  await expect(page.getByRole("tab", { name: "Updates" })).toHaveAttribute(
    "aria-selected",
    "true"
  );
  // The view's settings apply, not only its tab: the Feed layout.
  await expect.poll(() => displayParam(page)).toBe("feed");
  await expectMode(page, FEED_MODE);
});

test("a link's page is kept on arrival, in the table and the URL", async ({
  page,
}) => {
  // The six projects fit one page of ten: five per page gives a second one.
  await page.goto(`${EXAMPLE}&views-page=1&views-pageSize=5`);
  const rows = page.getByRole("row");
  await expect(rows.filter({ hasText: "Foxtrot portal" })).toBeVisible();
  await expect(rows.filter({ hasText: "Alpha launch" })).toHaveCount(0);
  // Neither edition writes the default column order: the URL carries only
  // what differs from the defaults. The link's page outlives the arrival.
  await page.waitForTimeout(300);
  await expect.poll(() => urlParam(page, ORDER_PARAM)).toBeNull();
  await expect.poll(() => urlParam(page, "views-page")).toBe("1");
});

test("back and forward show the column order each URL names", async ({
  page,
}) => {
  const statusFirst = ["status", "name", "category"];
  const categoryFirst = ["category", "status", "name"];
  await page.goto(
    `${EXAMPLE}&${ORDER_PARAM}=${encodeURIComponent(JSON.stringify(statusFirst))}`
  );
  await expect.poll(() => leadColumns(page)).toEqual(statusFirst);
  // A second history entry that differs only in its column order.
  await page.evaluate(
    ([key, order]) => {
      const url = new URL(window.location.href);
      url.searchParams.set(key, order);
      window.history.pushState(null, "", url);
      window.dispatchEvent(new PopStateEvent("popstate"));
    },
    [ORDER_PARAM, JSON.stringify(categoryFirst)]
  );
  await expect.poll(() => leadColumns(page)).toEqual(categoryFirst);
  await page.goBack();
  await expect.poll(() => leadColumns(page)).toEqual(statusFirst);
  await expect.poll(() => urlLeadColumns(page)).toEqual(statusFirst);
  await page.goForward();
  await expect.poll(() => leadColumns(page)).toEqual(categoryFirst);
  // Nothing writes the previous order back.
  await page.waitForTimeout(300);
  expect(urlLeadColumns(page)).toEqual(categoryFirst);
  expect(await leadColumns(page)).toEqual(categoryFirst);
});

test("a search from the second page starts on the first page", async ({
  page,
}) => {
  await page.goto(`${EXAMPLE}&views-page=1&views-pageSize=5`);
  const rows = page.getByRole("row");
  await expect(rows.filter({ hasText: "Foxtrot portal" })).toBeVisible();
  // Every project is due in 2026: the results still fill two pages.
  await page.getByPlaceholder(SEARCH_PLACEHOLDER).fill("2026");
  await expect(rows.filter({ hasText: "Alpha launch" })).toBeVisible();
  await expect(rows.filter({ hasText: "Foxtrot portal" })).toHaveCount(0);
  await expect.poll(() => urlParam(page, "views-q")).toBe("2026");
  await expect.poll(() => urlParam(page, "views-page")).toBeNull();
});

test("a link past the last page opens the last page", async ({ page }) => {
  // Five per page, the six projects fill two pages: the fifth is past them.
  await page.goto(`${EXAMPLE}&views-page=4&views-pageSize=5`);
  const rows = page.getByRole("row");
  await expect(rows.filter({ hasText: "Foxtrot portal" })).toBeVisible();
  await expect(rows.filter({ hasText: "Alpha launch" })).toHaveCount(0);
  await expect.poll(() => urlParam(page, "views-page")).toBe("1");
});

test("a saved view restores its display mode", async ({ page }) => {
  await chooseMode(page, MODE.kanban);
  await openViewActions(page);
  await page.getByRole("button", { name: "Save this view…" }).click();
  await page.getByRole("textbox", { name: "Name" }).fill("Board");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("tab", { name: "Board" })).toHaveAttribute(
    "aria-selected",
    "true"
  );

  await chooseMode(page, MODE.table);
  await expect.poll(() => displayParam(page)).toBeNull();
  await page.keyboard.press("Escape");

  await page.getByRole("tab", { name: "Board" }).click();
  await expectMode(page, MODE.kanban);
});

test("advanced filters can match any rule instead of all rules", async ({
  page,
}) => {
  const rules = encodeURIComponent(JSON.stringify(TWO_RULES));
  await page.goto(`${EXAMPLE}&views-advancedFilters=${rules}`);
  const combination = async () => {
    await openViewMenu(page);
    await page
      .getByRole("dialog", { name: SETTINGS })
      .getByRole("button", { name: FILTERS })
      .click();
    await page.locator("[data-filter-add-advanced]").click();
    // The advanced filter's "And" / "Or", on its second rule.
    return page.locator("[data-advanced-filter] [data-advanced-join]");
  };

  const select = await combination();
  await expect(select).toHaveValue("and");
  await select.selectOption("or");
  await expect(select).toHaveValue("or");
  // The URL is written after the change settles; reloading earlier loses it.
  await expect
    .poll(() => decodeURIComponent(decodeURIComponent(page.url())))
    .toContain('"joinOperator":"or"');

  await page.reload();
  await expect(await combination()).toHaveValue("or");
});

test("the list view shows one line per record, grouped by the table grouping", async ({
  page,
}) => {
  await page.goto(
    `${EXAMPLE}&${DISPLAY_PARAM}=list&views-grouping=${encodeURIComponent('["status"]')}`
  );
  await expectMode(page, MODE.list);
  await expect(
    page.getByRole("heading", { name: "Status: Active" })
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Status: Draft" })
  ).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveCount(6);
  await expect(page.getByRole("listitem").first()).toContainText(
    "Alpha launch"
  );
});

const MANUAL_LIST = `${EXAMPLE}&${DISPLAY_PARAM}=list&views-sort=${encodeURIComponent('[{"id":"__manual","desc":false}]')}`;
const handle = (page: Page, name: string) =>
  page.locator("li").filter({ hasText: name }).getByTitle(REORDER);
const centerOf = async (page: Page, name: string, onHandle: boolean) => {
  const target = onHandle
    ? handle(page, name)
    : page.locator("li").filter({ hasText: name });
  const box = await target.boundingBox();
  if (!box) {
    throw new Error(`${name} is not visible`);
  }
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};
const dragHandle = async (page: Page, from: string, to: string) => {
  const start = await centerOf(page, from, true);
  const end = await centerOf(page, to, false);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(end.x, end.y, { steps: 5 });
  await page.mouse.up();
};
const line = (page: Page, name: string) =>
  page
    .locator("li")
    .filter({ hasText: name })
    .locator('[tabindex="0"]')
    .first();

test("the manual order of a list view is moved by keyboard or drag and kept per view", async ({
  page,
}) => {
  await page.goto(MANUAL_LIST);
  const items = page.getByRole("listitem");
  await expect(items.first()).toContainText("Alpha launch");

  await line(page, "Bravo audit").focus();
  await page.keyboard.press("Alt+ArrowUp");
  await expect(items.first()).toContainText("Bravo audit");

  await dragHandle(page, "Echo sensors", "Bravo audit");
  await expect(items.first()).toContainText("Echo sensors");
  await expect(items.nth(1)).toContainText("Bravo audit");

  // A new view starts from its own, empty manual order.
  await openViewActions(page);
  await page.getByRole("button", { name: "Save this view…" }).click();
  await page.getByRole("textbox", { name: "Name" }).fill("Mine");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(items.first()).toContainText("Alpha launch");
});

test("manual order is offered as a sort of the view", async ({ page }) => {
  await openViewMenu(page);
  await page
    .getByRole("dialog", { name: SETTINGS })
    .getByRole("button", { name: SORT })
    .click();
  await page.getByText("Manual order").click();
  await expect
    .poll(() => new URL(page.url()).searchParams.get("views-sort"))
    .toContain("__manual");
});

test("list lines can be reordered by touch", async ({ page }) => {
  await page.goto(MANUAL_LIST);
  const items = page.getByRole("listitem");
  await expect(items.first()).toContainText("Alpha launch");
  const start = await centerOf(page, "Delta support", true);
  const end = await centerOf(page, "Alpha launch", false);
  const cdp = await page.context().newCDPSession(page);
  const touch = (
    type: "touchStart" | "touchMove" | "touchEnd",
    point?: { x: number; y: number }
  ) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: point ? [{ x: point.x, y: point.y }] : [],
    });
  await touch("touchStart", start);
  for (let step = 1; step <= 5; step += 1) {
    await touch("touchMove", {
      x: start.x + ((end.x - start.x) * step) / 5,
      y: start.y + ((end.y - start.y) * step) / 5,
    });
  }
  await touch("touchEnd");
  await expect(items.first()).toContainText("Delta support");
});

test("the list view follows the table density", async ({ page }) => {
  await page.goto(`${EXAMPLE}&${DISPLAY_PARAM}=list`);
  const first = page.locator("li").first().locator("div").first();
  const height = async () => (await first.boundingBox())?.height ?? 0;
  await expect.poll(height).toBeGreaterThan(0);
  const medium = await height();
  await openViewMenu(page);
  await page
    .getByRole("dialog", { name: SETTINGS })
    .getByRole("group", { name: DENSITY })
    .getByRole("radio", { name: "2XL" })
    // The label covers its visually hidden radio.
    .check({ force: true });
  await expect.poll(height).toBeGreaterThan(medium);
});

test("table text and rows follow the density scale", async ({ page }) => {
  await page.goto(EXAMPLE);
  const row = page.getByRole("row").filter({ hasText: "Alpha launch" });
  const cell = row.getByRole("cell").filter({ hasText: ALPHA_TITLE });
  const fontSize = () =>
    cell.first().evaluate((element) => getComputedStyle(element).fontSize);
  const rowHeight = async () =>
    Math.round((await row.first().boundingBox())?.height ?? 0);
  await expect.poll(fontSize).toBe("14px");
  for (const [label, size, minHeight, maxHeight] of [
    ["2XS", "10px", 20, 22],
    ["2XL", "18px", 72, 74],
  ] as const) {
    await openViewMenu(page);
    await page
      .getByRole("dialog", { name: SETTINGS })
      .getByRole("group", { name: DENSITY })
      .getByRole("radio", { name: label, exact: true })
      // The label covers its visually hidden radio.
      .check({ force: true });
    await page.keyboard.press("Escape");
    await expect.poll(fontSize).toBe(size);
    await expect.poll(rowHeight).toBeGreaterThanOrEqual(minHeight);
    await expect.poll(rowHeight).toBeLessThanOrEqual(maxHeight);
  }
});

test("the select-all checkbox stays centered in a 2XS header", async ({
  page,
}) => {
  await page.goto(EXAMPLE);
  await openViewMenu(page);
  await page
    .getByRole("dialog", { name: SETTINGS })
    .getByRole("group", { name: DENSITY })
    .getByRole("radio", { name: "2XS", exact: true })
    // The label covers its visually hidden radio.
    .check({ force: true });
  await page.keyboard.press("Escape");
  const header = page.locator("thead th").first();
  const checkbox = header.getByRole("checkbox");
  const offsets = async () => {
    const cell = await header.boundingBox();
    const box = await checkbox.boundingBox();
    if (!(cell && box)) {
      return Number.POSITIVE_INFINITY;
    }
    const above = box.y - cell.y;
    const below = cell.y + cell.height - (box.y + box.height);
    return Math.abs(above - below);
  };
  await expect
    .poll(async () => (await header.boundingBox())?.height ?? 0)
    .toBeLessThanOrEqual(22);
  await expect.poll(offsets).toBeLessThanOrEqual(1);
});

test("list options from a shared link: labels, limits, alignment, wrapping and actions", async ({
  page,
}) => {
  const settings = {
    maxProperties: 1,
    showActions: false,
    wrap: true,
    propertyAlign: "start",
  };
  await page.goto(
    `${EXAMPLE}&${DISPLAY_PARAM}=list&views-list=${encodeURIComponent(JSON.stringify(settings))}`
  );
  const first = page.getByRole("listitem").first();
  await expect(first).toContainText("Alpha launch");
  await expect(first.locator("dd")).toHaveCount(1);
  await expect(first.getByRole("button", { name: ROW_ACTIONS })).toHaveCount(0);

  await page.setViewportSize({ width: 400, height: 800 });
  await page.goto(
    `${EXAMPLE}&${DISPLAY_PARAM}=list&views-list=${encodeURIComponent('{"mobileMaxProperties":0}')}`
  );
  await expect(page.getByRole("listitem").first().locator("dd")).toHaveCount(0);
});

test("number columns render currency and progress formats alike", async ({
  page,
}) => {
  const alpha = page.getByRole("row").filter({ hasText: "Alpha launch" });
  await expect(alpha).toContainText("€49.00");
  await expect(alpha).toContainText("49%");
});

// Cross-edition visual contract: measurable styles, stable across platforms.
test("both editions share the table and card look", async ({ page }) => {
  const header = page.locator("thead th").filter({ hasText: NAME_HEADER });
  const headerStyle = await header.evaluate((element) => {
    const style = getComputedStyle(element);
    return { size: style.fontSize, weight: style.fontWeight };
  });
  expect(headerStyle).toEqual({ size: "14px", weight: "500" });

  const row = page.getByRole("row").filter({ hasText: "Alpha launch" });
  const rowBox = await row.boundingBox();
  expect(Math.round(rowBox?.height ?? 0)).toBeGreaterThanOrEqual(39);
  expect(Math.round(rowBox?.height ?? 0)).toBeLessThanOrEqual(41);

  const checkbox = await row.getByRole("checkbox").boundingBox();
  expect(Math.round(checkbox?.width ?? 0)).toBe(16);
  // The selection column centers its checkbox about 28px from the table edge.
  const table = await page.locator("table").first().boundingBox();
  expect(
    Math.round((checkbox?.x ?? 0) + 8 - (table?.x ?? 0))
  ).toBeGreaterThanOrEqual(26);
  expect(
    Math.round((checkbox?.x ?? 0) + 8 - (table?.x ?? 0))
  ).toBeLessThanOrEqual(30);

  const search = await page.getByPlaceholder(SEARCH_PLACEHOLDER).boundingBox();
  expect(search?.width ?? 0).toBeLessThanOrEqual(260);

  await page.goto(`${EXAMPLE}&${DISPLAY_PARAM}=kanban`);
  // The element holding the title text, whatever wraps it in each edition.
  const cardTitle = page
    .locator("strong, div, span")
    .filter({ hasText: ALPHA_TITLE })
    .last();
  const titleStyle = await cardTitle.evaluate((element) => {
    const style = getComputedStyle(element);
    return { size: style.fontSize, weight: style.fontWeight };
  });
  expect(titleStyle).toEqual({ size: "14px", weight: "500" });
});

test("a row click opens the record view and both editions name the create button alike", async ({
  page,
}) => {
  await expect(page.getByRole("button", { name: "Add item" })).toBeVisible();
  await page.getByRole("cell", { name: "Charlie display" }).click();
  await expect(page.getByText("Activity").first()).toBeVisible();
  await expect(page.getByText("Charlie display").nth(1)).toBeVisible();
});

test("the create form keeps a compact footer under its fields", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Add item" }).click();
  const save = page.getByRole("button", { name: "Create", exact: true });
  await expect(save).toBeVisible();
  const box = await save.boundingBox();
  expect(box?.height ?? 0).toBeLessThan(60);
});

test("keeps Kanban statuses reachable and reveals more cards on demand", async ({
  page,
}) => {
  const limits = encodeURIComponent(
    JSON.stringify({ maxVisibleLanes: 2, cardsPerLane: 1 })
  );
  await page.goto(`${EXAMPLE}&${DISPLAY_PARAM}=kanban&views-kanban=${limits}`);
  const board = page.locator("[data-kanban-board]");
  const lanes = board.locator("[data-kanban-lane]");
  const extra = page.getByRole("combobox", { name: ADDITIONAL_LANES });
  await expect(lanes).toHaveCount(2);
  const choices = await extra.locator("option").allTextContents();
  expect(choices.length).toBeGreaterThan(1);
  await page
    .getByRole("searchbox", { name: "Find a lane" })
    .fill(choices.at(-1) ?? "");
  await expect(extra.locator("option")).toHaveCount(2);
  await extra.selectOption({ label: choices.at(-1) });
  await expect(board).toContainText(choices.at(-1) ?? "");
  await expect(lanes).toHaveCount(2);
  const laneWithMoreCards = lanes
    .filter({ has: page.getByRole("button", { name: "Load more" }) })
    .first();
  const cards = laneWithMoreCards.locator("[data-row-id]");
  await expect(cards).toHaveCount(1);
  await laneWithMoreCards.getByRole("button", { name: "Load more" }).click();
  await expect(cards).toHaveCount(2);
});

test("colors Kanban lanes like Notion, and a view can pick or drop the colors", async ({
  page,
}) => {
  await page.goto(`${EXAMPLE}&${DISPLAY_PARAM}=kanban`);
  const lanes = page.locator("[data-kanban-board] [data-kanban-lane]");
  await expect(lanes.first()).toBeVisible();
  const count = await lanes.count();
  await expect(page.locator("[data-lane-colored]")).toHaveCount(count);
  const tint = await lanes
    .first()
    .evaluate((lane) => getComputedStyle(lane).backgroundColor);
  expect(tint).not.toBe("rgb(255, 255, 255)");
  await expect(lanes.first().locator(".yayaw-kanban-lane-title")).toBeVisible();

  const picked = encodeURIComponent(
    JSON.stringify({ lanes: { status: { colors: { Draft: "purple" } } } })
  );
  await page.goto(`${EXAMPLE}&${DISPLAY_PARAM}=kanban&views-kanban=${picked}`);
  const draft = lanes.filter({ hasText: "Draft" }).first();
  await expect(draft).toHaveAttribute("style", PURPLE_LANE);

  const plain = encodeURIComponent(JSON.stringify({ laneColors: false }));
  await page.goto(`${EXAMPLE}&${DISPLAY_PARAM}=kanban&views-kanban=${plain}`);
  await expect(lanes.first()).toBeVisible();
  await expect(page.locator("[data-lane-colored]")).toHaveCount(0);
});

test("gallery limits fields on mobile and progressively reveals intact groups", async ({
  page,
}) => {
  const limits = encodeURIComponent(
    JSON.stringify({
      cardColumnIds: ["category", "price"],
      showCardLabels: true,
      maxProperties: 2,
      mobileMaxProperties: 1,
      maxVisibleGroups: 1,
    })
  );
  const grouping = encodeURIComponent(JSON.stringify(["status"]));
  await page.goto(
    `${EXAMPLE}&${DISPLAY_PARAM}=gallery&views-gallery=${limits}&views-grouping=${grouping}`
  );
  const alpha = page.locator('[data-row-id="alpha"]');
  await expect(alpha.locator("dt")).toHaveText(["Category", "Price"]);
  await page.setViewportSize({ width: 640, height: 900 });
  await expect(alpha.locator("dt")).toHaveText(["Category"]);
  const reveal = page.getByRole("button", { name: "Show more groups (2)" });
  await expect(reveal).toBeVisible();
  await reveal.click();
  await expect(
    page.getByRole("button", { name: "Show more groups (1)" })
  ).toBeVisible();
  await expect(page.getByText("Bravo audit", { exact: true })).toBeVisible();
});
