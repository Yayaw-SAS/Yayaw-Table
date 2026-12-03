import { readFile } from "node:fs/promises";
import { expect } from "@playwright/test";
import { test } from "./fixtures/test";

const CELL_WITH_PRICE = /<c r="[A-Z]+[0-9]+" s="2"><v>49<\/v><\/c>/;

test("downloads a formatted Excel file with numeric prices", async ({
  page,
}) => {
  await page.goto("/?example=views");
  await page.getByRole("button", { name: "Data", exact: true }).click();
  await page
    .getByRole("dialog", { name: "Data" })
    .getByRole("button", { name: "Export", exact: true })
    .click();
  const panel = page.locator("[data-export-panel]");
  await panel.getByRole("combobox", { name: "Format", exact: true }).click();
  await page
    .getByRole("option", { name: "Excel (.xlsx)", exact: true })
    .click();

  const saved = page.waitForEvent("download");
  await panel.getByRole("button", { name: "Export", exact: true }).click();
  const download = await saved;
  expect(download.suggestedFilename()).toContain(".xlsx");
  // The writer stores the XML entries in the ZIP without compression.
  const workbook = await readFile(await download.path(), "utf8");
  expect(workbook).toContain("[&gt;=1000000]0.0,,&quot; M€&quot;");
  expect(workbook).toMatch(CELL_WITH_PRICE);
});
