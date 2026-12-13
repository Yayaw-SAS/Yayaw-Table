import assert from "node:assert/strict";
import { formatColumns, formatRows } from "../examples/value-formats";
import type * as FieldKit from "../src/components/ui/yayaw-table/utils/field-kit";
import type * as Format from "../src/components/ui/yayaw-table/utils/value-format";

type Test = (name: string, run: () => void | Promise<void>) => void;

/** The format contract and the field kit, in either edition. */
export interface ValueFormatContractApi {
  applyTableFormats: typeof Format.applyTableFormats;
  assertValueFormatRoundTrip: typeof Format.assertValueFormatRoundTrip;
  checkValueFormatRoundTrip: typeof Format.checkValueFormatRoundTrip;
  defineValueFormat: typeof Format.defineValueFormat;
  exportColumnValue: typeof Format.exportColumnValue;
  formatColumnValue: typeof Format.formatColumnValue;
  importColumnValue: typeof Format.importColumnValue;
  localeWeekStart: typeof Format.localeWeekStart;
  parseLocaleDay: typeof Format.parseLocaleDay;
  parseLocaleNumber: typeof Format.parseLocaleNumber;
  resolveValueFormat: typeof Format.resolveValueFormat;
  valueFormatIds: typeof Format.valueFormatIds;
  fieldLabel: typeof FieldKit.fieldLabel;
  resolveFieldEditor: typeof FieldKit.resolveFieldEditor;
  translationLookup: typeof FieldKit.translationLookup;
}

/** Intl writes no-break spaces in French: compare them as plain spaces. */
const NO_BREAK_SPACES = /[  ]/g;
const FRENCH_NUMBER_MESSAGE = /Saisissez un nombre/;
const plain = (text: string | undefined) => text?.replace(NO_BREAK_SPACES, " ");

type MatrixColumn = (typeof formatColumns)[number];
const matrixColumn = (id: string) =>
  formatColumns.find((column) => column.id === id) as MatrixColumn;
const [firstRow] = formatRows;

export function valueFormatContractSuite(
  test: Test,
  api: ValueFormatContractApi
): void {
  test("round-trips every matrix value through edit and display, in English and French", () => {
    for (const locale of ["en", "fr"]) {
      for (const column of formatColumns) {
        for (const row of formatRows) {
          const value = (row as Record<string, unknown>)[column.id];
          for (const usage of ["edit", "display"] as const) {
            const result = api.checkValueFormatRoundTrip(column, value, {
              locale,
              row,
              usage,
            });
            if (result.reason === "no value format") {
              continue;
            }
            assert.ok(
              result.ok,
              `${locale} ${column.id} ${usage}: ${JSON.stringify(value)} → ${JSON.stringify(result.text)} → ${JSON.stringify(result.parsed)}`
            );
          }
        }
      }
    }
    // The exported helper throws on a value its format cannot read back.
    api.assertValueFormatRoundTrip(matrixColumn("amount"), 2499, {
      locale: "fr",
    });
  });

  test("shows the matrix values as each language writes them", () => {
    const shown = (id: string, locale: string) =>
      plain(
        api
          .resolveValueFormat(matrixColumn(id), {
            locale,
            row: firstRow,
            usage: "display",
          })
          ?.format((firstRow as Record<string, unknown>)[id])
      );
    assert.equal(shown("amount", "en"), "€2,499.00");
    assert.equal(shown("amount", "fr"), "2 499,00 €");
    assert.equal(shown("weight", "fr"), "12,5 kg");
    assert.equal(shown("score", "fr"), "≈ 1 234,5 pts");
    // 22:30 UTC is already the next day in Paris.
    assert.equal(shown("due", "fr"), "06/09/2026 00:30");
    // The legacy helpers read the same contract.
    assert.equal(
      plain(api.formatColumnValue(2499, matrixColumn("amount"), "fr")),
      "2 499,00 €"
    );
  });

  test("reads numbers and days typed the way people write them", () => {
    assert.equal(
      api.parseLocaleNumber("12 500,5 €", { locale: "fr" }),
      12_500.5
    );
    assert.equal(api.parseLocaleNumber("12500.5", { locale: "fr" }), 12_500.5);
    assert.equal(api.parseLocaleNumber("15.00", { locale: "fr" }), 15);
    assert.equal(api.parseLocaleNumber("12,500", { locale: "en" }), 12_500);
    assert.equal(api.parseLocaleNumber("", { locale: "fr" }), undefined);
    assert.equal(api.parseLocaleDay("15/3/27", { locale: "fr" }), "2027-03-15");
    assert.equal(api.parseLocaleDay("3/15/27", { locale: "en" }), "2027-03-15");
  });

  test("edits a date and time in the column's zone, in the reader's order", () => {
    const column = {
      type: "date",
      withTime: true,
      timeZone: "Europe/Paris",
    };
    const fr = api.resolveValueFormat(column, { locale: "fr", usage: "edit" });
    assert.equal(fr?.editText("2026-09-05T22:30:00.000Z"), "06/09/2026 00:30");
    assert.deepEqual(fr?.parse("06/09/2026 00:30"), {
      ok: true,
      value: "2026-09-05T22:30:00.000Z",
    });
    assert.equal(fr?.editor.placeholder, "jj/mm/aaaa hh:mm");
    assert.equal(fr?.editor.weekStartsOn, 1);
    assert.equal(api.localeWeekStart("fr"), 1);
    assert.equal(api.localeWeekStart("en"), 0);
  });

  test("cascades library, table, column and row options", () => {
    assert.ok(api.valueFormatIds().includes("money"));
    // Table defaults reach columns that name a format…
    const [money] = api.applyTableFormats(
      [{ id: "price", type: "number", valueFormat: "money" }],
      { defaults: { currency: "EUR", locale: "fr" } }
    );
    assert.equal(
      plain(
        api
          .resolveValueFormat(money, { locale: "en", usage: "display" })
          ?.format(10)
      ),
      "10,00 €"
    );
    // …row options win last, given as functions of the row.
    const perRow = api.resolveValueFormat(
      {
        valueFormat: {
          id: "money",
          options: { currency: (row) => String(row?.currency) },
        },
      },
      { locale: "en", usage: "display", row: { currency: "JPY" } }
    );
    assert.equal(perRow?.format(2499), "¥2,499");
  });

  test("exports, imports and registers formats", () => {
    const amount = matrixColumn("amount");
    assert.equal(api.exportColumnValue(2499, amount, { locale: "fr" }), 2499);
    assert.equal(
      plain(
        api.exportColumnValue(2499, amount, {
          locale: "fr",
          mode: "formatted",
        }) as string
      ),
      "2 499,00 €"
    );
    assert.equal(
      api.importColumnValue("2 499,00 €", amount, { locale: "fr" }),
      2499
    );
    api.defineValueFormat({
      id: "contract-temperature",
      kind: "number",
      format: (value) => `${String(value)} °C`,
      parse: (text) => {
        const value = Number(text.replace("°C", "").trim());
        return Number.isFinite(value)
          ? { ok: true as const, value }
          : { ok: false as const, error: "invalid" as const, text };
      },
    });
    const temperature = api.resolveValueFormat(
      { valueFormat: "contract-temperature" },
      { locale: "fr", usage: "display" }
    );
    assert.equal(temperature?.format(21), "21 °C");
    assert.deepEqual(temperature?.parse("21 °C"), { ok: true, value: 21 });
  });

  test("gives every surface one editor per type, with translated messages", () => {
    const amount = api.resolveFieldEditor(matrixColumn("amount"), {
      surface: "form",
      locale: "fr",
    });
    assert.equal(amount.kind, "number");
    assert.equal(amount.suffix, "€");
    assert.deepEqual(amount.parse("12 500,5 €"), { ok: true, value: 12_500.5 });
    const invalid = amount.parse("abc");
    assert.equal(invalid.ok, false);
    assert.match(invalid.ok ? "" : invalid.message, FRENCH_NUMBER_MESSAGE);
    const inline = api.resolveFieldEditor(matrixColumn("amount"), {
      surface: "inline",
      locale: "fr",
    });
    assert.equal(inline.toText(2499), amount.toText(2499));
    const day = api.resolveFieldEditor(
      { type: "date" },
      { surface: "form", locale: "fr" }
    );
    assert.equal(day.kind, "date");
    assert.equal(day.weekStartsOn, 1);
    assert.deepEqual(day.parse("15/3/27"), { ok: true, value: "2027-03-15" });
    assert.equal(
      api.fieldLabel("form.required", "fr", undefined, { label: "Nom" }),
      "Nom est obligatoire"
    );
    assert.equal(
      api.fieldLabel(
        "form.required",
        "en",
        api.translationLookup({ form: { required: "{label} needed" } }),
        { label: "Name" }
      ),
      "Name needed"
    );
  });
}
