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
  expect(workbook).toContain("[$€]#,##0.00");
  expect(workbook).toMatch(CELL_WITH_PRICE);
});

test("raw visible Excel export omits raw-restricted and hidden columns", async ({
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
  await panel.getByRole("combobox", { name: "Values", exact: true }).click();
  await page.getByRole("option", { name: "Raw", exact: true }).click();
  const saved = page.waitForEvent("download");
  await panel.getByRole("button", { name: "Export", exact: true }).click();
  const download = await saved;
  const workbook = await readFile(await download.path(), "utf8");
  expect(workbook).not.toContain(">Name</t>");
  expect(workbook).not.toContain(">Alpha launch</t>");
  expect(workbook).not.toContain(">Update</t>");
  expect(workbook).toContain(">Price</t>");
});
