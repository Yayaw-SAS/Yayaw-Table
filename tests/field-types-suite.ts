import assert from "node:assert/strict";
import type * as Collections from "../src/components/ui/yayaw-table/utils/field-types/collections";
import type * as Registry from "../src/components/ui/yayaw-table/utils/field-types/registry";
import type * as RichText from "../src/components/ui/yayaw-table/utils/field-types/rich-text";
import type * as Zoned from "../src/components/ui/yayaw-table/utils/field-types/zoned-time";
import type * as Contracts from "../src/components/ui/yayaw-table/utils/table-contracts";

const EN = { locale: "en" };
const FR = { locale: "fr" };
const CURRENCIES = { currencies: ["EUR", "USD"] };
const SPACED_EUROS = /^1\s234,50\s€$/u;

/**
 * The field types contract (money, ranges, zoned times, files, rich text,
 * lists…), run against the React source and the Vue copy.
 */
export function fieldTypesSuite(
  test: (name: string, run: () => void) => void,
  registry: Pick<
    typeof Registry,
    | "FIELD_TYPE_IDS"
    | "colorCss"
    | "exportFieldTypeValue"
    | "fieldKitEditor"
    | "fieldTypeFilter"
    | "fieldTypeFormCheck"
    | "fieldTypeText"
    | "filterScalar"
    | "importFieldTypeValue"
    | "isFieldType"
    | "normalizeHexColor"
    | "validateFieldType"
  >,
  collections: Pick<
    typeof Collections,
    | "fileProblem"
    | "flagEmoji"
    | "insertAtCursor"
    | "keyValueEntries"
    | "keyValueRecord"
    | "makePrimary"
    | "moveItem"
    | "parsePastedList"
    | "renderTemplate"
    | "richOptionParts"
  >,
  richText: Pick<
    typeof RichText,
    "markdownToRichText" | "richTextToMarkdown" | "sanitizeRichText"
  >,
  zoned: Pick<
    typeof Zoned,
    "formatOffset" | "isTimeZone" | "resolveZonedTime" | "searchTimeZones"
  >,
  contracts: Pick<
    typeof Contracts,
    "dataTypeValueError" | "fieldText" | "TABLE_DATA_TYPES"
  >
) {
  test("declares every field type once, with its editors and filter family", () => {
    for (const type of registry.FIELD_TYPE_IDS) {
      assert.equal(registry.isFieldType(type), true);
      const entry = contracts.TABLE_DATA_TYPES[type];
      assert.ok(entry, type);
      assert.equal(entry.filter, registry.fieldTypeFilter(type));
    }
    assert.equal(registry.isFieldType("text"), false);
    assert.equal(contracts.TABLE_DATA_TYPES.image.form, "image");
    assert.equal(contracts.TABLE_DATA_TYPES.image.inline, "url");
  });

  test("shows money with a fixed, per row or picked currency", () => {
    const euros = registry.fieldTypeText(
      "money",
      1234.5,
      { currency: "EUR" },
      FR
    );
    assert.match(euros, SPACED_EUROS);
    assert.equal(
      registry.fieldTypeText(
        "money",
        10,
        { currencyColumn: "cur" },
        { ...EN, row: { cur: "GBP" } }
      ),
      "£10.00"
    );
    assert.equal(
      registry.fieldTypeText(
        "money",
        { amount: 12.5, currency: "USD" },
        CURRENCIES,
        EN
      ),
      "$12.50"
    );
  });

  test("checks money currencies and bounds", () => {
    assert.equal(
      registry.validateFieldType(
        "money",
        { amount: 5, currency: "JPY" },
        CURRENCIES,
        EN
      ),
      "Currency not allowed: JPY"
    );
    assert.equal(
      registry.validateFieldType(
        "money",
        { amount: 5, currency: "JPY" },
        CURRENCIES,
        FR
      ),
      "Devise non autorisée : JPY"
    );
    assert.ok(registry.validateFieldType("money", -1, { min: 0 }, EN));
    assert.equal(
      registry.validateFieldType("money", 10, { min: 0 }, EN),
      undefined
    );
  });

  test("round-trips every type through export and import", () => {
    const cases: [
      Registry.FieldTypeId,
      unknown,
      Registry.FieldTypeOptions,
      unknown,
    ][] = [
      ["money", { amount: 12.5, currency: "USD" }, CURRENCIES, "12.5 USD"],
      ["range", { min: 10, max: 20 }, {}, "10..20"],
      ["priceOrPercent", { kind: "percent", value: 15 }, {}, "15%"],
      ["measure", { value: 12, unit: "kg" }, { units: ["kg", "g"] }, "12 kg"],
      ["time", "14:30", {}, "14:30"],
      [
        "dateRange",
        { start: "2027-03-01", end: "2027-03-10" },
        {},
        "2027-03-01/2027-03-10",
      ],
      [
        "zonedDateTime",
        { at: "2026-03-29T01:30:00.000Z", timeZone: "Europe/Paris" },
        {},
        "2026-03-29T03:30:00+02:00[Europe/Paris]",
      ],
      ["timeZone", "Europe/Paris", {}, "Europe/Paris"],
      ["color", "#336699", {}, "#336699"],
      ["pastedList", ["a", "b"], {}, "a\nb"],
      ["keyValue", { size: 12, ok: true }, {}, '{"size":12,"ok":true}'],
    ];
    for (const [type, value, options, raw] of cases) {
      assert.equal(
        registry.exportFieldTypeValue(type, value, options),
        raw,
        type
      );
      assert.deepEqual(
        registry.importFieldTypeValue(type, raw, options),
        { ok: true, value },
        type
      );
    }
    const file = { url: "https://files.test/a.pdf", name: "a.pdf" };
    assert.deepEqual(
      registry.importFieldTypeValue(
        "file",
        registry.exportFieldTypeValue("file", file)
      ),
      { ok: true, value: file }
    );
    assert.equal(registry.importFieldTypeValue("range", "20..10").ok, false);
  });

  test("keeps the minimum under the maximum and the end after the start", () => {
    assert.equal(
      registry.validateFieldType("range", { min: 20, max: 10 }, {}, EN),
      "The minimum must not exceed the maximum"
    );
    assert.equal(
      registry.validateFieldType("range", { min: 20, max: 10 }, {}, FR),
      "Le minimum ne doit pas dépasser le maximum"
    );
    assert.equal(
      registry.fieldTypeText("range", { min: 10, max: null }, {}, EN),
      "From 10"
    );
    assert.equal(
      registry.validateFieldType(
        "dateRange",
        { start: "2027-03-10", end: "2027-03-01" },
        {},
        EN
      ),
      "The end must not be before the start"
    );
    assert.equal(
      contracts.dataTypeValueError("range", { min: 3, max: 1 }),
      "The minimum must not exceed the maximum"
    );
  });

  test("reads a price or a percentage and keeps percentages within 0 – 100", () => {
    assert.deepEqual(registry.importFieldTypeValue("priceOrPercent", "12"), {
      ok: true,
      value: { kind: "amount", value: 12 },
    });
    assert.equal(
      registry.validateFieldType(
        "priceOrPercent",
        { kind: "percent", value: 150 },
        {},
        EN
      ),
      "A percentage is between 0 and 100"
    );
  });

  test("shows a measure in the unit of the field or of the row", () => {
    assert.equal(
      registry.fieldTypeText("measure", 12, { unit: "kg" }, EN),
      "12 kg"
    );
    assert.equal(
      registry.fieldTypeText(
        "measure",
        3,
        { unitColumn: "u" },
        { ...EN, row: { u: "m" } }
      ),
      "3 m"
    );
  });

  test("reads times as people write them and shows them in the reader's clock", () => {
    assert.deepEqual(registry.importFieldTypeValue("time", "2:30 pm"), {
      ok: true,
      value: "14:30",
    });
    assert.equal(registry.fieldTypeText("time", "14:30", {}, FR), "14:30");
    assert.equal(
      registry.validateFieldType("time", "25:00", {}, EN),
      "Enter a time such as 14:30"
    );
  });

  test("moves a skipped time forward and asks for a repeated one", () => {
    const gap = zoned.resolveZonedTime(
      "2026-03-29",
      "02:30",
      "Europe/Paris",
      "earlier"
    );
    assert.equal(gap?.status, "gap");
    assert.equal(gap?.time, "03:30");
    assert.equal(gap?.instant, "2026-03-29T01:30:00.000Z");
    const earlier = zoned.resolveZonedTime(
      "2026-10-25",
      "02:30",
      "Europe/Paris",
      "earlier"
    );
    const later = zoned.resolveZonedTime(
      "2026-10-25",
      "02:30",
      "Europe/Paris",
      "later"
    );
    assert.equal(earlier?.status, "overlap");
    assert.equal(earlier?.instant, "2026-10-25T00:30:00.000Z");
    assert.equal(later?.instant, "2026-10-25T01:30:00.000Z");
    assert.deepEqual(later?.offsets, [120, 60]);
    assert.equal(
      zoned.resolveZonedTime("2026-06-01", "10:00", "Europe/Paris", "earlier")
        ?.status,
      "ok"
    );
  });

  test("searches time zones and rejects unknown ones", () => {
    assert.equal(zoned.isTimeZone("Europe/Paris"), true);
    assert.equal(zoned.isTimeZone("Mars/Base"), false);
    assert.ok(zoned.searchTimeZones("paris").includes("Europe/Paris"));
    assert.equal(zoned.formatOffset(90), "UTC+01:30");
    assert.equal(
      registry.validateFieldType("timeZone", "Mars/Base", {}, EN),
      "Unknown time zone"
    );
  });

  test("keeps theme colors as tokens and custom colors as hex", () => {
    assert.equal(registry.normalizeHexColor("#ABC"), "#aabbcc");
    assert.equal(registry.colorCss("chart-1"), "var(--chart-1)");
    assert.equal(
      registry.validateFieldType("color", "chart-1", {}, EN),
      undefined
    );
    assert.ok(registry.validateFieldType("color", "red", {}, EN));
    assert.ok(
      registry.validateFieldType("color", "#336699", { allowCustom: false }, EN)
    );
    assert.equal(
      registry.fieldTypeText("color", "chart-1", {}, FR),
      "Couleur 1"
    );
  });

  test("checks files by type, size, count and link", () => {
    assert.equal(
      collections.fileProblem(
        { name: "a.exe", type: "application/x-msdownload" },
        { accept: "image/*,.pdf" }
      ),
      "type"
    );
    assert.equal(
      collections.fileProblem(
        { name: "a.pdf", size: 5_000_000 },
        { accept: ".pdf", maxSize: 1_000_000 }
      ),
      "size"
    );
    assert.equal(
      collections.fileProblem(
        { name: "a.png", type: "image/png", size: 10 },
        { accept: "image/*" }
      ),
      undefined
    );
    assert.ok(
      registry.validateFieldType(
        "file",
        { url: "javascript:alert(1)", name: "x" },
        {},
        EN
      )
    );
    assert.ok(
      registry.validateFieldType(
        "file",
        [
          { url: "https://files.test/a", name: "a" },
          { url: "https://files.test/b", name: "b" },
        ],
        { multiple: true, maxFiles: 1 },
        EN
      )
    );
    assert.equal(
      registry.fieldTypeText(
        "file",
        [
          { url: "https://files.test/a.pdf", name: "a.pdf" },
          { url: "https://files.test/b.png", name: "b.png" },
        ],
        {},
        EN
      ),
      "a.pdf, b.png"
    );
  });

  test("sanitizes rich text and converts it to and from Markdown", () => {
    const safe = richText.sanitizeRichText(
      '<p onclick="x">Hi <script>alert(1)</script><b>bold</b> <a href="javascript:alert(1)">x</a> <a href="https://a.test">y</a><img src=x onerror=alert(1)></p>'
    );
    assert.equal(
      safe,
      '<p>Hi <strong>bold</strong> <a>x</a> <a href="https://a.test" rel="noopener noreferrer" target="_blank">y</a></p>'
    );
    assert.equal(safe.includes("script"), false);
    assert.equal(safe.includes("onerror"), false);
    const html =
      "<p>Hi <strong>bold</strong> <em>it</em></p><ul><li>a</li><li>b</li></ul>";
    assert.equal(
      richText.richTextToMarkdown(html),
      "Hi **bold** *it*\n\n- a\n- b"
    );
    assert.equal(
      richText.markdownToRichText("Hi **bold** *it*\n\n- a\n- b"),
      html
    );
    assert.equal(
      registry.validateFieldType(
        "richText",
        "<p>abcdef</p>",
        { maxLength: 3 },
        EN
      ),
      "3 characters at most"
    );
  });

  test("inserts template variables at the caret and previews them", () => {
    assert.deepEqual(collections.insertAtCursor("Hello !", "{{name}}", 6), {
      text: "Hello {{name}}!",
      caret: 14,
    });
    const parts = collections.renderTemplate("Hello {{name}} {{bad}}", [
      { key: "name", label: "Name", sample: "Ada" },
    ]);
    assert.deepEqual(
      parts
        .filter((part) => part.kind === "variable")
        .map((part) => [part.text, part.known]),
      [
        ["Ada", true],
        ["[bad]", false],
      ]
    );
    assert.equal(
      registry.validateFieldType(
        "templateText",
        "{{zzz}}",
        { variables: [{ key: "a", label: "A" }] },
        EN
      ),
      "Unknown variable: zzz"
    );
  });

  test("deduplicates and counts pasted lists, line by line", () => {
    const result = collections.parsePastedList(
      "a@x.test\nb@x.test, a@x.test\nnope",
      {
        itemPattern: "email",
      }
    );
    assert.deepEqual(result.items, ["a@x.test", "b@x.test", "nope"]);
    assert.equal(result.duplicates, 1);
    assert.deepEqual(result.invalid, ["nope"]);
    assert.equal(
      registry.validateFieldType(
        "pastedList",
        ["a", "b", "c"],
        { maxItems: 2 },
        EN
      ),
      "2 items at most"
    );
  });

  test("types free keys and reports duplicates and invalid values", () => {
    const record = collections.keyValueRecord([
      { id: "1", key: "size", kind: "number", value: "12" },
      { id: "2", key: "size", kind: "text", value: "x" },
      { id: "3", key: "ok", kind: "boolean", value: true },
      { id: "4", key: "when", kind: "date", value: "bad" },
    ]);
    assert.equal(record.value.size, 12);
    assert.deepEqual(record.duplicates, ["size"]);
    assert.deepEqual(record.invalid, ["when"]);
    assert.deepEqual(
      collections
        .keyValueEntries({
          a: 1,
          b: true,
          c: "https://x.test",
          d: "2027-01-02",
        })
        .map((entry) => entry.kind),
      ["number", "boolean", "url", "date"]
    );
  });

  test("orders choices and puts the primary one first", () => {
    assert.deepEqual(collections.moveItem(["a", "b", "c"], 0, 2), [
      "b",
      "c",
      "a",
    ]);
    assert.deepEqual(collections.makePrimary(["a", "b", "c"], "c"), [
      "c",
      "a",
      "b",
    ]);
    assert.equal(collections.flagEmoji("FR"), "🇫🇷");
    const parts = collections.richOptionParts(
      { label: "France", value: "fr", flag: "FR", description: "EU" },
      "fr"
    );
    assert.equal(parts.label, "France");
    assert.equal(parts.flag, "🇫🇷");
    assert.equal(parts.description, "EU");
  });

  test("filters composite values by their main part", () => {
    assert.equal(
      registry.filterScalar({ amount: 12, currency: "EUR" }, "number"),
      12
    );
    assert.equal(registry.filterScalar({ min: 1, max: 4 }, "number"), 1);
    assert.equal(
      registry.filterScalar({ start: "2027-01-01", end: "2027-01-05" }, "date"),
      "2027-01-01"
    );
    assert.equal(registry.filterScalar("plain", "text"), "plain");
  });

  test("picks the kit editor of a field", () => {
    assert.equal(registry.fieldKitEditor({ type: "money" }), "money");
    assert.equal(
      registry.fieldKitEditor({
        type: "multiSelect",
        typeOptions: { ordered: true },
      }),
      "choices"
    );
    assert.equal(
      registry.fieldKitEditor({
        type: "select",
        options: [{ label: "A", value: "a", flag: "FR" }],
      }),
      "choices"
    );
    assert.equal(
      registry.fieldKitEditor({
        type: "select",
        options: [{ label: "A", value: "a" }],
      }),
      undefined
    );
    assert.equal(
      registry.fieldKitEditor({
        type: "url",
        typeOptions: { infer: () => Promise.resolve({}) },
      }),
      "inferUrl"
    );
    assert.equal(registry.fieldKitEditor({ type: "url" }), undefined);
  });

  test("checks form fields with the field's label in the reader's language", () => {
    assert.deepEqual(
      registry.fieldTypeFormCheck(
        { type: "range", label: "Budget" },
        { min: 5, max: 1 },
        {
          locale: "fr",
          requiredMessage: "requis",
        }
      ),
      {
        handled: true,
        error: "Budget : Le minimum ne doit pas dépasser le maximum",
      }
    );
    assert.deepEqual(
      registry.fieldTypeFormCheck(
        { type: "money", label: "Fee" },
        null,
        {
          locale: "en",
          required: true,
          requiredMessage: "Fee is required",
        }
      ),
      { handled: true, error: "Fee is required" }
    );
    assert.deepEqual(
      registry.fieldTypeFormCheck(
        { type: "image", label: "I" },
        "x",
        {
          locale: "en",
          requiredMessage: "r",
        }
      ),
      { handled: false }
    );
  });

  test("exports formatted text through the shared field text", () => {
    assert.equal(
      contracts.fieldText({ min: 10, max: 20 }, { type: "range" }, "en"),
      "10 – 20"
    );
    assert.equal(
      contracts.fieldText(
        12,
        { type: "money", typeOptions: { currency: "USD" } },
        "en"
      ),
      "$12.00"
    );
  });
}
