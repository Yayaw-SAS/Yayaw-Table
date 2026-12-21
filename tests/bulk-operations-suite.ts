import assert from "node:assert/strict";
import type * as Bulk from "../src/components/ui/yayaw-table/utils/bulk-operations";

type BulkHelper =
  | "applyBulkOperation"
  | "bulkActionRowResults"
  | "bulkConfirmReasons"
  | "bulkEditorWords"
  | "bulkFieldExclusion"
  | "bulkFieldOperations"
  | "bulkItemCounts"
  | "bulkOperationFieldOf"
  | "bulkOperationLabel"
  | "bulkOperationMissingValue"
  | "bulkPlanChanges"
  | "bulkPrecheck"
  | "bulkResponseResults"
  | "bulkSummaryDetail"
  | "bulkSummaryText"
  | "bulkUndoChanges"
  | "bulkValueLabel"
  | "fillBulkWords"
  | "planBulkEdit"
  | "runBulkChanges"
  | "summarizeBulkValues";

type Test = (name: string, run: () => void | Promise<void>) => void;

const status = {
  name: "status",
  label: "Status",
  type: "select",
  options: [
    { value: "active", label: "Active" },
    { value: "draft", label: "Draft" },
  ],
};
const price = { name: "price", label: "Price", type: "number" };
const description = { name: "description", label: "Description", type: "text" };
const markets = { name: "markets", label: "Markets", type: "multiSelect" };
const due = { name: "due", label: "Due", type: "date" };
const meeting = {
  name: "meeting",
  label: "Meeting",
  type: "date",
  withTime: true,
  timeZone: "Europe/Paris",
};
const targets: { id: string; row: Record<string, unknown> }[] = [
  {
    id: "a",
    row: {
      name: "Alpha",
      status: "active",
      price: 100,
      description: "One",
      markets: ["FR"],
      due: "2026-03-28",
    },
  },
  {
    id: "b",
    row: {
      name: "Beta",
      status: "active",
      price: "15.00",
      description: "",
      markets: ["FR", "DE"],
      due: "2026-12-31",
    },
  },
  {
    id: "c",
    row: { name: "Gamma", status: "draft", price: null, markets: [] },
  },
];

/** The same contract runs against the React utils and the Vue copy. */
export function bulkOperationsSuite(
  test: Test,
  bulk: Pick<typeof Bulk, BulkHelper>
): void {
  test("every field starts on keep: added fields without a value change nothing", () => {
    const plan = bulk.planBulkEdit({
      targets,
      fields: [status, price, description],
      operations: {
        status: { op: "keep" },
        price: { op: "replace", value: undefined },
        description: { op: "replace", value: "" },
      },
    });
    assert.equal(plan.changed, 0);
    assert.equal(plan.unchanged, 3);
    assert.deepEqual(bulk.bulkPlanChanges(plan), []);
    assert.equal(
      bulk.bulkOperationMissingValue({ op: "replace", value: "" }),
      true
    );
    assert.equal(
      bulk.bulkOperationMissingValue({ op: "replace", value: false }),
      false
    );
  });

  test("operations follow the field type, the host's ops and required fields", () => {
    assert.deepEqual(bulk.bulkFieldOperations(markets), [
      "keep",
      "replace",
      "add",
      "remove",
      "swap",
      "clear",
    ]);
    assert.deepEqual(bulk.bulkFieldOperations(price), [
      "keep",
      "replace",
      "increaseBy",
      "increasePercent",
      "clear",
    ]);
    assert.deepEqual(bulk.bulkFieldOperations({ ...due, required: true }), [
      "keep",
      "replace",
      "shiftDays",
    ]);
    assert.deepEqual(bulk.bulkFieldOperations(description), [
      "keep",
      "replace",
      "findReplace",
      "append",
      "clear",
    ]);
    assert.deepEqual(
      bulk.bulkFieldOperations({
        ...price,
        bulk: { ops: ["increasePercent", "add", "replace"] },
      }),
      ["keep", "increasePercent", "replace"]
    );
    assert.deepEqual(
      bulk.bulkFieldOperations({
        name: "tags",
        type: "tablePicker",
        multiple: true,
      }),
      ["keep", "replace", "add", "remove", "swap", "clear"]
    );
    assert.deepEqual(bulk.bulkFieldOperations({ name: "on", type: "switch" }), [
      "keep",
      "replace",
    ]);
  });

  test("unique, read-only and bulk: false fields stay out", () => {
    assert.equal(
      bulk.bulkFieldExclusion({ ...description, bulk: false }),
      "disabled"
    );
    assert.equal(
      bulk.bulkFieldExclusion({ ...description, bulkEdit: false }),
      "disabled"
    );
    assert.equal(
      bulk.bulkFieldExclusion({ ...description, unique: true }),
      "unique"
    );
    assert.equal(
      bulk.bulkFieldExclusion({ ...description, readOnly: true }),
      "readOnly"
    );
    assert.equal(bulk.bulkFieldExclusion(description), undefined);
  });

  test("lists add, remove and replace on each row's stored values", () => {
    const plan = bulk.planBulkEdit({
      targets,
      fields: [markets],
      operations: { markets: { op: "add", value: ["DE", "IT"] } },
    });
    assert.deepEqual(
      plan.rows.map((row) => row.patch.markets),
      [
        ["FR", "DE", "IT"],
        ["FR", "DE", "IT"],
        ["DE", "IT"],
      ]
    );
    const removed = bulk.planBulkEdit({
      targets,
      fields: [markets],
      operations: { markets: { op: "remove", value: ["FR"] } },
    });
    assert.equal(removed.changed, 2);
    assert.deepEqual(removed.rows[1]?.patch.markets, ["DE"]);
    assert.equal(removed.rows[2]?.status, "same");
  });

  test("numbers are set, increased by an amount or a percentage, from text too", () => {
    const options = { locale: "en" };
    assert.equal(
      bulk.applyBulkOperation(
        price,
        { op: "increaseBy", value: "5" },
        100,
        options
      ),
      105
    );
    assert.equal(
      bulk.applyBulkOperation(
        price,
        { op: "increasePercent", value: 10 },
        "15.00",
        options
      ),
      16.5
    );
    assert.equal(
      bulk.applyBulkOperation(
        price,
        { op: "increasePercent", value: 10 },
        null,
        options
      ),
      null
    );
    assert.equal(
      bulk.applyBulkOperation(
        price,
        { op: "increasePercent", value: 3 },
        9.99,
        { decimals: 2 }
      ),
      10.29
    );
    assert.equal(
      bulk.applyBulkOperation(price, { op: "increaseBy", value: "1,5" }, 1, {
        locale: "fr",
      }),
      2.5
    );
  });

  test("dates shift by days, instants keep their wall-clock time across DST", () => {
    assert.equal(
      bulk.applyBulkOperation(due, { op: "shiftDays", value: 3 }, "2026-12-30"),
      "2027-01-02"
    );
    assert.equal(
      bulk.applyBulkOperation(
        due,
        { op: "shiftDays", value: -1 },
        "2026-03-01"
      ),
      "2026-02-28"
    );
    // 09:00 in Paris before the spring change (UTC+1) stays 09:00 after it (UTC+2).
    assert.equal(
      bulk.applyBulkOperation(
        meeting,
        { op: "shiftDays", value: 2 },
        "2026-03-28T08:00:00.000Z"
      ),
      "2026-03-30T07:00:00.000Z"
    );
  });

  test("text is replaced or appended, clear writes each type's empty value", () => {
    assert.equal(
      bulk.applyBulkOperation(
        description,
        { op: "append", value: "(EU)" },
        "One"
      ),
      "One (EU)"
    );
    assert.equal(
      bulk.applyBulkOperation(description, { op: "append", value: "(EU)" }, ""),
      "(EU)"
    );
    assert.equal(
      bulk.applyBulkOperation(
        { ...description, type: "textarea" },
        { op: "append", value: "B" },
        "A"
      ),
      "A\nB"
    );
    assert.equal(
      bulk.applyBulkOperation(description, { op: "clear" }, "One"),
      ""
    );
    assert.deepEqual(
      bulk.applyBulkOperation(markets, { op: "clear" }, ["FR"]),
      []
    );
    assert.equal(bulk.applyBulkOperation(price, { op: "clear" }, 3), null);
  });

  test("the summary names the shared value or the number of differing ones, listed apart", () => {
    const words = bulk.bulkEditorWords("fr");
    const label = (field: Bulk.BulkOperationField) => (value: unknown) =>
      bulk.bulkValueLabel(field, value, words);
    assert.equal(
      bulk.bulkSummaryText(
        bulk.summarizeBulkValues(
          status,
          targets.map((t) => t.row),
          label(status)
        ),
        words
      ),
      "Plusieurs valeurs (2)"
    );
    assert.equal(
      bulk.bulkSummaryDetail(
        bulk.summarizeBulkValues(
          status,
          targets.map((t) => t.row),
          label(status)
        ),
        words
      ),
      "Active ×2, Draft ×1"
    );
    assert.equal(
      bulk.bulkSummaryText(
        bulk.summarizeBulkValues(
          status,
          targets.slice(0, 2).map((t) => t.row),
          label(status)
        ),
        words
      ),
      "Même valeur partout : Active"
    );
    assert.equal(
      bulk.bulkSummaryText(
        bulk.summarizeBulkValues(
          description,
          targets.map((t) => t.row),
          label(description)
        ),
        bulk.bulkEditorWords("en")
      ),
      "Several values (2)"
    );
    assert.equal(
      bulk.bulkSummaryDetail(
        bulk.summarizeBulkValues(
          description,
          targets.map((t) => t.row),
          label(description)
        ),
        bulk.bulkEditorWords("en")
      ),
      "One ×1, empty ×2"
    );
    assert.equal(
      bulk.bulkSummaryText(
        bulk.summarizeBulkValues(due, [{}, { due: null }], label(due)),
        words
      ),
      "Vide partout"
    );
  });

  test("the preview counts changes, blocked rows and confirmation reasons", () => {
    const plan = bulk.planBulkEdit({
      targets,
      fields: [status, description],
      operations: {
        status: { op: "replace", value: "active" },
        description: { op: "clear" },
      },
      blockRow: (row) => (row.name === "Gamma" ? "" : undefined),
      blockedReason: "Read-only",
    });
    assert.equal(plan.changed, 1);
    assert.equal(plan.unchanged, 1);
    assert.equal(plan.blocked, 1);
    assert.equal(plan.rows[2]?.reason, "Read-only");
    assert.deepEqual(plan.clears, ["Description"]);
    assert.deepEqual(plan.rows[0]?.changes, [
      { field: "description", label: "Description", before: "One", after: "" },
    ]);
    assert.deepEqual(bulk.bulkConfirmReasons(plan), ["clear"]);
    const many = bulk.planBulkEdit({
      targets,
      fields: [{ ...status, bulk: { irreversible: true } }],
      operations: { status: { op: "replace", value: "draft" } },
    });
    assert.deepEqual(bulk.bulkConfirmReasons(many, 1), [
      "many",
      "irreversible",
    ]);
    assert.deepEqual(bulk.bulkConfirmReasons(many, 10), ["irreversible"]);
  });

  test("rows sharing a patch go in one bulkUpdate call; undo restores the old values", async () => {
    const plan = bulk.planBulkEdit({
      targets,
      fields: [status, markets],
      operations: {
        status: { op: "replace", value: "draft" },
        markets: { op: "add", value: ["FR"] },
      },
    });
    const calls: [string[], Record<string, unknown>][] = [];
    const progress: number[] = [];
    const results = await bulk.runBulkChanges(
      bulk.bulkPlanChanges(plan),
      {
        bulkUpdate: (ids, patch) => {
          calls.push([ids, patch]);
          return Promise.resolve({ success: true });
        },
      },
      (done) => progress.push(done)
    );
    assert.deepEqual(calls, [
      [["a", "b"], { status: "draft" }],
      [["c"], { markets: ["FR"] }],
    ]);
    assert.deepEqual(progress, [2, 3]);
    assert.ok(results.every((result) => result.success));
    assert.deepEqual(
      bulk.bulkUndoChanges(plan, ["a", "c"]).map((change) => change.patch),
      [{ status: "active" }, { markets: [] }]
    );
  });

  test("onBulkUpdate takes the whole batch in one request with per-row results", async () => {
    const plan = bulk.planBulkEdit({
      targets,
      fields: [price],
      operations: { price: { op: "increaseBy", value: 1 } },
    });
    let requests = 0;
    const results = await bulk.runBulkChanges(bulk.bulkPlanChanges(plan), {
      onBulkUpdate: (changes) => {
        requests += 1;
        assert.deepEqual(
          changes.map((change) => [change.id, change.patch.price]),
          [
            ["a", 101],
            ["b", 16],
          ]
        );
        return Promise.resolve({
          success: false,
          results: [
            { id: "a", success: true },
            { id: "b", success: false, error: "Locked" },
          ],
        });
      },
      bulkUpdate: () => Promise.reject(new Error("unused")),
    });
    assert.equal(requests, 1);
    assert.deepEqual(results, [
      { id: "a", success: true },
      { id: "b", success: false, error: "Locked" },
    ]);
  });

  test("partial failures are named; invalid reports and errors fail the group", async () => {
    assert.deepEqual(
      bulk.bulkResponseResults(["a", "b"], {
        success: false,
        failedIds: ["b"],
        error: "No",
      }),
      [
        { id: "a", success: true },
        { id: "b", success: false, error: "No", fieldErrors: undefined },
      ]
    );
    assert.deepEqual(
      bulk
        .bulkResponseResults(["a"], { success: false, failedIds: ["zzz"] })
        .map((r) => r.success),
      [false]
    );
    const results = await bulk.runBulkChanges(
      [
        { id: "a", patch: { x: 1 } },
        { id: "b", patch: { x: 1 } },
      ],
      {
        update: (id) =>
          id === "b"
            ? Promise.reject(new Error("Offline"))
            : Promise.resolve({ success: true }),
      }
    );
    assert.deepEqual(results, [
      { id: "a", success: true },
      { id: "b", success: false, error: "Offline" },
    ]);
  });

  test("the precheck splits ready and blocked rows with their reasons", () => {
    const precheck = bulk.bulkPrecheck(targets, (row) =>
      row.status === "draft" ? "Publish it first" : undefined
    );
    assert.deepEqual(
      precheck.ready.map((row) => row.label),
      ["Alpha", "Beta"]
    );
    assert.deepEqual(precheck.blocked, [
      { id: "c", label: "Gamma", reason: "Publish it first" },
    ]);
    assert.deepEqual(
      bulk.bulkActionRowResults(["a", "b"], {
        success: false,
        failedIds: ["a"],
        message: "Quota",
      }),
      [
        { id: "a", success: false, error: "Quota", fieldErrors: undefined },
        { id: "b", success: true },
      ]
    );
    assert.equal(
      bulk.bulkActionRowResults(["a"], { success: true }),
      undefined
    );
  });

  test("a table picker holds several records unless tablePicker.multiple is false", () => {
    const relation = (multiple?: boolean) =>
      bulk.bulkOperationFieldOf({
        name: "medias",
        label: "Medias",
        type: "tablePicker",
        tablePicker: { tableType: "media", multiple },
      } as Parameters<typeof bulk.bulkOperationFieldOf>[0]);
    assert.deepEqual(bulk.bulkFieldOperations(relation()), [
      "keep",
      "replace",
      "add",
      "remove",
      "swap",
      "clear",
    ]);
    assert.deepEqual(bulk.bulkFieldOperations(relation(false)), [
      "keep",
      "replace",
      "swap",
      "clear",
    ]);
    const files = bulk.bulkOperationFieldOf({
      name: "files",
      type: "file",
      typeOptions: { multiple: true },
    } as Parameters<typeof bulk.bulkOperationFieldOf>[0]);
    assert.ok(bulk.bulkFieldOperations(files).includes("add"));
    assert.ok(
      bulk
        .bulkFieldOperations({ name: "emails", type: "pastedList" })
        .includes("remove")
    );
  });

  test("relations add and remove one record whatever form its id takes", () => {
    const medias = { name: "medias", label: "Medias", type: "multiSelect" };
    // A row's loaded relations against the picker's ids, as text or numbers.
    const row = [
      { id: 12, name: "Le Monde" },
      { id: 15, name: "Libération" },
    ];
    assert.deepEqual(
      bulk.applyBulkOperation(
        medias,
        { op: "add", value: ["12", 20, 20] },
        row
      ),
      [...row, 20]
    );
    assert.deepEqual(
      bulk.applyBulkOperation(medias, { op: "remove", value: ["15"] }, row),
      [row[0]]
    );
    // Nothing to add or remove leaves the row untouched (no request).
    assert.equal(
      bulk.applyBulkOperation(medias, { op: "add", value: [12] }, row),
      row
    );
    assert.equal(
      bulk.applyBulkOperation(medias, { op: "remove", value: [99] }, row),
      row
    );
  });

  test("replace a value swaps it only on the rows holding it", () => {
    const plan = bulk.planBulkEdit({
      targets,
      fields: [markets],
      operations: {
        markets: { op: "swap", value: { from: ["FR"], to: ["ES"] } },
      },
    });
    assert.deepEqual(
      plan.rows.map((row) => row.patch.markets),
      [["ES"], ["ES", "DE"], undefined]
    );
    assert.equal(plan.unchanged, 1);
    // A replacement already held is not doubled.
    assert.deepEqual(
      bulk.applyBulkOperation(
        markets,
        { op: "swap", value: { from: ["FR"], to: ["DE"] } },
        ["FR", "DE"]
      ),
      ["DE"]
    );
    const statuses = bulk.planBulkEdit({
      targets,
      fields: [status],
      operations: {
        status: { op: "swap", value: { from: ["draft"], to: "active" } },
      },
    });
    assert.deepEqual(
      statuses.rows.map((row) => row.status),
      ["same", "same", "change"]
    );
    assert.equal(
      bulk.bulkOperationMissingValue({
        op: "swap",
        value: { from: [], to: "a" },
      }),
      true
    );
    assert.equal(
      bulk.bulkOperationMissingValue({ op: "swap", value: { from: ["a"] } }),
      true
    );
    const items = bulk.bulkItemCounts(
      markets,
      targets.map((target) => target.row),
      String
    );
    assert.deepEqual(
      items.map((item) => [item.label, item.count]),
      [
        ["FR", 2],
        ["DE", 1],
      ]
    );
  });

  test("find and replace keeps the rest of the text, case ignored unless asked", () => {
    const find = (value: unknown, text: string) =>
      bulk.applyBulkOperation(description, { op: "findReplace", value }, text);
    assert.equal(
      find({ find: "paris", replace: "Lyon" }, "Paris office, PARIS desk"),
      "Lyon office, Lyon desk"
    );
    assert.equal(
      find({ find: "paris", replace: "Lyon", matchCase: true }, "Paris paris"),
      "Paris Lyon"
    );
    assert.equal(find({ find: "(EU)", replace: "" }, "Sales (EU)"), "Sales ");
    assert.equal(find({ find: "$1", replace: "$&" }, "a $1 b"), "a $& b");
    assert.equal(
      bulk.applyBulkOperation(
        description,
        { op: "findReplace", value: { find: "x", replace: "y" } },
        null
      ),
      null
    );
    assert.equal(
      bulk.bulkOperationMissingValue({
        op: "findReplace",
        value: { find: "", replace: "y" },
      }),
      true
    );
  });

  test("money, measures and periods change relatively and keep their unit", () => {
    const fee = { name: "fee", type: "money" };
    assert.deepEqual(
      bulk.applyBulkOperation(
        fee,
        { op: "increasePercent", value: 10 },
        { amount: 200, currency: "EUR" }
      ),
      { amount: 220, currency: "EUR" }
    );
    assert.equal(
      bulk.applyBulkOperation(fee, { op: "increaseBy", value: 5 }, 10),
      15
    );
    assert.deepEqual(
      bulk.applyBulkOperation(
        { name: "weight", type: "measure" },
        { op: "increaseBy", value: -1 },
        { value: 3, unit: "kg" }
      ),
      { value: 2, unit: "kg" }
    );
    assert.ok(
      bulk
        .bulkFieldOperations({ name: "period", type: "dateRange" })
        .includes("shiftDays")
    );
    assert.deepEqual(
      bulk.applyBulkOperation(
        { name: "period", type: "dateRange" },
        { op: "shiftDays", value: 2 },
        { start: "2026-12-30", end: null }
      ),
      { start: "2027-01-01", end: null }
    );
    assert.deepEqual(
      bulk.applyBulkOperation(
        { name: "launch", type: "zonedDateTime" },
        { op: "shiftDays", value: 2 },
        { at: "2026-03-28T08:00:00.000Z", timeZone: "Europe/Paris" }
      ),
      { at: "2026-03-30T07:00:00.000Z", timeZone: "Europe/Paris" }
    );
  });

  test("a relative change on a field no row holds refuses the rows instead of overwriting", () => {
    const tagIds = { name: "tagIds", label: "Tags", type: "multiSelect" };
    const plan = bulk.planBulkEdit({
      targets: [
        { id: "a", row: { tags: [{ id: 1 }, { id: 2 }] } },
        { id: "b", row: { tags: [] } },
      ],
      fields: [tagIds],
      operations: { tagIds: { op: "add", value: [9] } },
      unknownValueReason: "Unknown: {fields}",
    });
    assert.equal(plan.changed, 0);
    assert.equal(plan.blocked, 2);
    assert.equal(plan.rows[0]?.reason, "Unknown: Tags");
    // Replacing does not read the current value: it still applies.
    const replaced = bulk.planBulkEdit({
      targets: [{ id: "a", row: { tags: [] } }],
      fields: [tagIds],
      operations: { tagIds: { op: "replace", value: [9] } },
    });
    assert.equal(replaced.changed, 1);
    // A key missing from some rows only is an empty value.
    const some = bulk.planBulkEdit({
      targets: [
        { id: "a", row: { tagIds: [1] } },
        { id: "b", row: {} },
      ],
      fields: [tagIds],
      operations: { tagIds: { op: "add", value: [9] } },
    });
    assert.deepEqual(
      some.rows.map((row) => row.patch.tagIds),
      [[1, 9], [9]]
    );
  });

  test("operation labels read naturally in both languages", () => {
    const fr = bulk.bulkEditorWords("fr");
    assert.equal(bulk.bulkOperationLabel(price, "replace", fr), "Fixer à");
    assert.equal(
      bulk.bulkOperationLabel(status, "replace", fr),
      "Remplacer par"
    );
    assert.equal(
      bulk.bulkOperationLabel(due, "shiftDays", bulk.bulkEditorWords("en")),
      "Shift by days"
    );
    assert.equal(
      bulk.fillBulkWords(fr.previewCount, { changed: 4, total: 6 }),
      "4 sur 6 changent"
    );
    assert.equal(
      bulk.bulkOperationLabel(description, "findReplace", fr),
      "Rechercher et remplacer"
    );
    assert.equal(
      bulk.bulkOperationLabel(markets, "swap", fr),
      "Remplacer une valeur"
    );
  });
}
