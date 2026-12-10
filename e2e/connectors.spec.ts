import { expect, type Locator, type Page } from "@playwright/test";
import { test } from "./fixtures/test";

const EXAMPLE = "/?example=views";
const PROJECTS = /Projects/;
const NAME = /^Name/;
const STATUS = /^Status/;
const TEAM_TRACKER = /^Team tracker/;
const RECORD_ID = /^ID/;
const AS_DISPLAYED = /^As displayed/;
const NEW_DETAILS = /New field “Details”/;
const NEW_DUE = /New field “Due”/;
const NEW_DUE_FR = /New field “Échéance”/;
const DUE_FR = /^Échéance/;
const FRENCH = /^Français/;
const ENGLISH = /^English/;
const DONT_SEND = /Don’t send/;
const SELECTED_TWO = /Selected \(2\)/;
const SHARE_WITH =
  /Share the spreadsheet with yayaw-demo@yayaw-demo\.iam\.gserviceaccount\.com/;

const openConnector = async (page: Page) => {
  await page.getByRole("button", { name: "Data", exact: true }).click();
  const data = page.getByRole("dialog", { name: "Data" });
  await data.getByRole("button", { name: "Connect", exact: true }).click();
  await page.getByRole("button", { name: "Spreadsheet", exact: true }).click();
  const panel = page.locator("[data-connector-panel]");
  await expect(
    panel.getByRole("combobox", { name: "Spreadsheet" })
  ).toBeVisible();
  return panel;
};

const choose = async (panel: Locator, field: string, option: string) => {
  await panel.getByRole("combobox", { name: field, exact: true }).click();
  await panel.page().getByRole("option", { name: option, exact: true }).click();
};

const send = async (panel: Locator, name = "Send") => {
  await panel.getByRole("button", { name, exact: true }).click();
  return panel.locator("[data-connector-summary]");
};

test.beforeEach(async ({ page }) => {
  await page.goto(EXAMPLE);
  await page.evaluate(() => localStorage.clear());
  await page.goto(EXAMPLE);
  await expect(page.getByText("Alpha launch").first()).toBeVisible();
});

test("a connector maps the view's columns to a target, sends and sends again", async ({
  page,
}) => {
  let panel = await openConnector(page);
  await choose(panel, "Spreadsheet", "Team tracker");
  await expect(panel.getByRole("combobox", { name: "Tab" })).toHaveText(
    PROJECTS
  );
  // Same headers map to their field; others become new fields.
  await expect(
    panel.getByRole("combobox", { name: "Name", exact: true })
  ).toHaveText(NAME);
  await expect(
    panel.getByRole("combobox", { name: "Status", exact: true })
  ).toHaveText(STATUS);
  await expect(
    panel.getByRole("combobox", { name: "Due", exact: true })
  ).toHaveText(NEW_DUE);
  await expect(
    panel.getByRole("combobox", { name: "Match records by" })
  ).toHaveText(RECORD_ID);
  await choose(panel, "Values for Due", "As displayed");
  await choose(panel, "Price", "Don’t send");

  await expect(await send(panel)).toHaveText("6 created");
  await expect(await send(panel, "Send again")).toHaveText("6 updated");
  await panel.getByRole("button", { name: "Done", exact: true }).click();
  await expect(panel).toHaveCount(0);

  // The view remembers the target and the mapping.
  await page.keyboard.press("Escape");
  panel = await openConnector(page);
  await expect(panel.getByRole("combobox", { name: "Spreadsheet" })).toHaveText(
    TEAM_TRACKER
  );
  await expect(
    panel.getByRole("combobox", { name: "Price", exact: true })
  ).toHaveText(DONT_SEND);
  await expect(
    panel.getByRole("combobox", { name: "Values for Due", exact: true })
  ).toHaveText(AS_DISPLAYED);
  await choose(panel, "Columns", "All (13)");
  await expect(
    panel.getByRole("combobox", { name: "Details", exact: true })
  ).toHaveText(NEW_DETAILS);
  await expect(
    panel.getByRole("combobox", { name: "Price", exact: true })
  ).toHaveText(DONT_SEND);
  await expect(await send(panel)).toHaveText("6 updated");
});

test("a connector proposes new sheet columns in the language it writes in", async ({
  page,
}) => {
  let panel = await openConnector(page);
  await choose(panel, "Spreadsheet", "Team tracker");
  await expect(
    panel.getByRole("combobox", { name: "Language", exact: true })
  ).toHaveText(ENGLISH);
  await expect(
    panel.getByRole("combobox", { name: "Due", exact: true })
  ).toHaveText(NEW_DUE);
  await choose(panel, "Language", "Français");
  // New columns follow the language; the sheet's own columns stay.
  await expect(
    panel.getByRole("combobox", { name: "Due", exact: true })
  ).toHaveText(NEW_DUE_FR);
  await expect(
    panel.getByRole("combobox", { name: "Name", exact: true })
  ).toHaveText(NAME);
  await expect(await send(panel)).toHaveText("6 created");
  await panel.getByRole("button", { name: "Done", exact: true }).click();

  // The view remembers the language with the mapping.
  await page.keyboard.press("Escape");
  panel = await openConnector(page);
  await expect(
    panel.getByRole("combobox", { name: "Language", exact: true })
  ).toHaveText(FRENCH);
  await expect(
    panel.getByRole("combobox", { name: "Due", exact: true })
  ).toHaveText(DUE_FR);
});

test("a connector never maps `enableExport: false` columns", async ({
  page,
}) => {
  const panel = await openConnector(page);
  await choose(panel, "Spreadsheet", "Team tracker");
  // The demo's 14 columns but its Serial number, never exported.
  await choose(panel, "Columns", "All (13)");
  await expect(
    panel.getByRole("combobox", { name: "Details", exact: true })
  ).toBeVisible();
  await expect(
    panel.getByRole("combobox", { name: "Serial number", exact: true })
  ).toHaveCount(0);
});

test("a connector sends the selected records only", async ({ page }) => {
  const rows = page.getByRole("checkbox");
  await rows.nth(1).click();
  await rows.nth(2).click();
  const panel = await openConnector(page);
  await expect(
    panel.getByRole("combobox", { name: "Records", exact: true })
  ).toHaveCount(0);
  await choose(panel, "Spreadsheet", "Team tracker");
  await expect(
    panel.getByRole("combobox", { name: "Records", exact: true })
  ).toHaveText(SELECTED_TWO);
  await expect(await send(panel)).toHaveText("2 created");
});

test("a target that is not shared explains who to share it with", async ({
  page,
}) => {
  const panel = await openConnector(page);
  await choose(panel, "Spreadsheet", "Private sheet");
  await expect(panel.locator("[data-connector-error]")).toHaveText(SHARE_WITH);
  await expect(
    panel.getByRole("button", { name: "Send", exact: true })
  ).toBeDisabled();
});

test("on phones, the connector screen chooses in the drawer", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto(EXAMPLE);
  await page.getByRole("button", { name: "Data", exact: true }).click();
  await page.getByRole("button", { name: "Connect", exact: true }).click();
  await page.getByRole("button", { name: "Spreadsheet", exact: true }).click();
  const panel = page.locator("[data-connector-panel]");
  // Long choices open as a list inside the drawer.
  await panel.getByRole("button", { name: "Spreadsheet", exact: true }).click();
  await page.getByRole("radio", { name: "Team tracker" }).click();
  await expect(panel.getByRole("button", { name: "Tab" })).toHaveText(PROJECTS);
  await panel.getByRole("button", { name: "Send", exact: true }).click();
  await expect(panel.locator("[data-connector-summary]")).toHaveText(
    "6 created"
  );
});

test("a connector with an account connects first, then browses for its target", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Data", exact: true }).click();
  const data = page.getByRole("dialog", { name: "Data" });
  await data.getByRole("button", { name: "Connect", exact: true }).click();
  await page.getByRole("button", { name: "My Drive", exact: true }).click();
  const panel = page.locator("[data-connector-panel]");
  await expect(panel.locator("[data-connector-account-gate]")).toContainText(
    "Connect your account to choose a destination."
  );
  await panel
    .getByRole("button", { name: "Connect your account", exact: true })
    .click();
  await expect(panel.locator("[data-connector-account]")).toContainText(
    "Connected as ada.lovelace@analytical-engine-society.example.com"
  );
  // A long account name is cut: the screen never grows wider than its menu.
  expect(
    await panel.evaluate(
      (element) => element.scrollWidth <= element.clientWidth
    )
  ).toBe(true);
  await panel.getByRole("button", { name: "Browse…", exact: true }).click();
  const picker = page.getByRole("dialog", {
    name: "Drive picker",
    exact: true,
  });
  await expect(panel).toBeAttached();
  await picker
    .getByRole("button", { name: "Choose Team tracker", exact: true })
    .click();
  await expect(panel.getByRole("combobox", { name: "Spreadsheet" })).toHaveText(
    TEAM_TRACKER
  );
  await expect(panel.getByRole("combobox", { name: "Tab" })).toHaveText(
    PROJECTS
  );
  await panel.getByRole("button", { name: "Disconnect", exact: true }).click();
  await expect(
    panel.getByRole("button", { name: "Connect your account", exact: true })
  ).toBeVisible();
});

for (const compact of [false, true]) {
  test(`a cancelled external picker keeps its connector open (${compact ? "phone" : "desktop"})`, async ({
    page,
  }) => {
    if (compact) {
      await page.setViewportSize({ width: 390, height: 800 });
    }
    await page.getByRole("button", { name: "Data", exact: true }).click();
    await page.getByRole("button", { name: "Connect", exact: true }).click();
    await page.getByRole("button", { name: "My Drive", exact: true }).click();
    const panel = page.locator("[data-connector-panel]");
    await panel
      .getByRole("button", { name: "Connect your account", exact: true })
      .click();
    await panel.getByRole("button", { name: "Browse…", exact: true }).click();
    const picker = page.getByRole("dialog", {
      name: "Drive picker",
      exact: true,
    });
    await expect(panel).toBeAttached();
    await picker.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(panel).toBeVisible();
    await expect(
      panel.getByRole("button", { name: "Browse…", exact: true })
    ).toBeEnabled();
    // After the provider returns, normal menu dismissal must work again.
    await page.keyboard.press("Escape");
    await expect(panel).toHaveCount(0);
  });
}

test("creates a spreadsheet, then adds a tab and selects it", async ({
  page,
}) => {
  const panel = await openConnector(page);
  await choose(panel, "Spreadsheet", "New spreadsheet…");
  const file = panel.getByRole("form", { name: "New Spreadsheet" });
  await file.getByLabel("Name").fill("Coverage tracker");
  await file.getByRole("button", { name: "Create", exact: true }).click();
  await expect(
    panel.getByRole("combobox", { name: "Spreadsheet" })
  ).toContainText("Coverage tracker");
  await choose(panel, "Tab", "New tab…");
  const tab = panel.getByRole("form", { name: "Create a tab" });
  await tab.getByLabel("Name").fill("December");
  await tab.getByRole("button", { name: "Create", exact: true }).click();
  await expect(panel.getByRole("combobox", { name: "Tab" })).toContainText(
    "December"
  );
  await expect(
    panel.getByRole("combobox", { name: "Spreadsheet" })
  ).toContainText("Coverage tracker");
  await expect(await send(panel)).toHaveText("6 created");
});
