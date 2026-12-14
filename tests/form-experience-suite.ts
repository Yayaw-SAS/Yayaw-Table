import assert from "node:assert/strict";
import type * as FormExperience from "../src/components/ui/yayaw-table/utils/form-experience";

type Test = (name: string, run: () => void | Promise<void>) => void;

/** The record form's experience, run against the React source and its Vue copy. */
export type FormExperienceApi = Pick<
  typeof FormExperience,
  | "applyCollectionTemplate"
  | "applyComputedValues"
  | "applyPrefill"
  | "changedFieldNames"
  | "classifySaveOutcome"
  | "clearFormDraft"
  | "collectionDuplicates"
  | "collectionIssues"
  | "collectionTotals"
  | "createAutoSave"
  | "createPermission"
  | "createPrefill"
  | "createShortcut"
  | "dateShortcuts"
  | "DEFAULT_AUTO_SAVE_DELAY"
  | "defaultFieldWidth"
  | "deriveFormSections"
  | "ensureSinglePrimary"
  | "expandFollowUps"
  | "fieldErrorVisible"
  | "fieldGridSpan"
  | "fieldIsReadOnly"
  | "fieldValueChanged"
  | "firstErrorField"
  | "foldText"
  | "followUpActive"
  | "FORM_GRID_COLUMNS"
  | "FORM_SINGLE_COLUMN_PX"
  | "formDensityGap"
  | "formDraftKey"
  | "formErrorSummary"
  | "formFooterState"
  | "formIsEmpty"
  | "formUxLabel"
  | "hasExactOption"
  | "inactiveFollowUpNames"
  | "inferFieldInput"
  | "keyboardInset"
  | "layoutFormSections"
  | "loadFormDraft"
  | "moveCollectionItem"
  | "normalizeFieldErrors"
  | "prepareExperienceFields"
  | "presetOptions"
  | "remoteSearchHint"
  | "requiredMarkers"
  | "resolveChoiceControl"
  | "resolveDefaultValues"
  | "resolveFormExperience"
  | "resolveFormSteps"
  | "resolveSectionNav"
  | "ruleHints"
  | "saveFormDraft"
  | "sectionErrorCount"
  | "sectionStartsOpen"
  | "setPrimaryItem"
  | "shouldConfirmDiscard"
  | "similarOptions"
  | "splitSeparateSaves"
  | "stepErrorPaths"
>;

export function formExperienceSuite(test: Test, api: FormExperienceApi): void {
  test("labels are English and French, overridable by the host", () => {
    assert.equal(api.formUxLabel("formUx.discard", "fr"), "Abandonner");
    assert.equal(api.formUxLabel("formUx.discard", "en"), "Discard");
    assert.equal(
      api.formUxLabel("formUx.createOption", "fr", undefined, {
        label: "Acme",
      }),
      "+ Créer « Acme »"
    );
    assert.equal(
      api.formUxLabel("formUx.discard", "en", (key, fallback) =>
        key === "formUx.discard" ? "Throw away" : fallback
      ),
      "Throw away"
    );
  });

  test("widths default per type on a 6-column grid", () => {
    assert.equal(api.defaultFieldWidth("textarea"), "full");
    assert.equal(api.defaultFieldWidth("number"), "sm");
    assert.equal(api.defaultFieldWidth("text"), "md");
    assert.equal(api.fieldGridSpan({ type: "text" }), 3);
    assert.equal(api.fieldGridSpan({ type: "text", width: "full" }), 6);
    assert.equal(api.fieldGridSpan({ type: "text" }, 3), 2);
    assert.equal(api.FORM_GRID_COLUMNS, 6);
    assert.equal(api.FORM_SINGLE_COLUMN_PX, 520);
  });

  test("section navigation appears from three sections, tabs on request", () => {
    assert.equal(api.resolveSectionNav("auto", 2), "none");
    assert.equal(api.resolveSectionNav(undefined, 3), "anchors");
    assert.equal(api.resolveSectionNav("tabs", 2), "tabs");
    assert.equal(api.resolveSectionNav(false, 5), "none");
    assert.equal(api.formDensityGap("compact"), "0.75rem");
  });

  test("sections are deduced from column groups, leftovers in Other", () => {
    const sections = api.deriveFormSections(
      [
        { name: "name", section: "Identity" },
        { name: "notes" },
        { name: "email", section: "Contact" },
        { name: "vat", section: "Identity" },
      ],
      undefined,
      "Other"
    );
    assert.deepEqual(
      sections.map((section) => [section.title, section.fields]),
      [
        ["Identity", ["name", "vat"]],
        ["Contact", ["email"]],
        ["Other", ["notes"]],
      ]
    );
    assert.deepEqual(
      api
        .deriveFormSections([{ name: "a" }], undefined, "Other")
        .map((section) => section.title),
      [undefined]
    );
  });

  test("collapsible sections open automatically on required fields and errors", () => {
    const section = {
      id: "s",
      fields: ["a", "b"],
      collapsible: true,
      defaultOpen: "auto" as const,
    };
    const open = (index: number, errors = {}, required = new Set<string>()) =>
      api.sectionStartsOpen(section, { index, errors, required });
    assert.equal(open(0), true);
    assert.equal(open(1), false);
    assert.equal(open(1, { "b.0": "x" }), true);
    assert.equal(open(1, {}, new Set(["a"])), true);
    assert.equal(
      api.sectionErrorCount(section, { a: "x", "b.1.c": "y", z: "w" }),
      2
    );
  });

  test("required markers mark the smaller group in auto mode", () => {
    const names = ["a", "b", "c"];
    assert.deepEqual(api.requiredMarkers(names, new Set(["a"])), {
      a: "required",
    });
    assert.deepEqual(api.requiredMarkers(names, new Set(["a", "b"])), {
      c: "optional",
    });
    assert.deepEqual(
      api.requiredMarkers(names, new Set(["a", "b"]), "required"),
      {
        a: "required",
        b: "required",
      }
    );
  });

  test("rule hints follow matching rules", () => {
    const hinted = (id: string, hint: string, fieldIds: string[]) => {
      const then = { fieldIds };
      return { id, hint, then };
    };
    const hints = api.ruleHints(
      [
        hinted("r1", "Needed for refunds", ["iban"]),
        hinted("r2", "Unused", ["x"]),
      ],
      new Set(["r1"])
    );
    assert.deepEqual(hints, { iban: "Needed for refunds" });
  });

  test("errors show when touched by default, once each, in form order", () => {
    assert.equal(api.fieldErrorVisible({ touched: false }), false);
    assert.equal(api.fieldErrorVisible({ touched: true }), true);
    assert.equal(api.fieldErrorVisible({ submitted: true }), true);
    assert.equal(
      api.fieldErrorVisible({ validateOn: "change", dirty: true }),
      true
    );
    assert.equal(
      api.fieldErrorVisible({ validateOn: "submit", touched: true }),
      false
    );
    const summary = api.formErrorSummary(
      {
        email: "Email is required",
        name: "Name is required",
        form: "Name is required; Email is required",
      },
      [
        { name: "name", label: "Name" },
        { name: "email", label: "Email" },
      ]
    );
    assert.deepEqual(
      summary.items.map((item) => item.name),
      ["name", "email"]
    );
    assert.equal(summary.formError, undefined);
    // A message that names its field is the link: no "Name: Name is…".
    assert.deepEqual(
      summary.items.map((item) => [item.link, item.rest]),
      [
        ["Name is required", ""],
        ["Email is required", ""],
      ]
    );
    assert.deepEqual(
      api
        .formErrorSummary({ name: "Too short" }, [
          { name: "name", label: "Name" },
        ])
        .items.map((item) => [item.link, item.rest]),
      [["Name", ": Too short"]]
    );
    assert.equal(
      api.formErrorSummary({ form: "Server down" }, []).formError,
      "Server down"
    );
    assert.equal(
      api.firstErrorField({ "b.0": "x", c: "y" }, ["a", "b", "c"]),
      "b"
    );
  });

  test("fieldErrors from actions are normalized to dotted paths", () => {
    assert.deepEqual(
      api.normalizeFieldErrors({
        name: ["Taken", "Too short"],
        lines: { 0: { qty: { message: "Too many" } } },
        empty: "",
      }),
      { name: "Taken; Too short", "lines.0.qty": "Too many" }
    );
  });

  test("changes ignore empty values; empty forms are detected", () => {
    assert.deepEqual(
      api.changedFieldNames({ a: "", b: 2, c: [] }, { a: null, b: 1 }, [
        "a",
        "b",
        "c",
      ]),
      ["b"]
    );
    assert.equal(api.formIsEmpty({ a: "" }, { a: null }, ["a"]), true);
  });

  test("drafts round-trip through storage, dates included", () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    };
    const key = api.formDraftKey({ formType: "contact", mode: "create" });
    const date = new Date("2026-03-15T10:00:00.000Z");
    api.saveFormDraft(storage, key, { name: "A", at: date }, 42);
    const draft = api.loadFormDraft(storage, key);
    assert.equal(draft?.savedAt, 42);
    assert.equal(draft?.values.name, "A");
    assert.ok(draft?.values.at instanceof Date);
    assert.equal((draft?.values.at as Date).getTime(), date.getTime());
    api.clearFormDraft(storage, key);
    assert.equal(api.loadFormDraft(storage, key), undefined);
    assert.equal(api.shouldConfirmDiscard({ dirty: true }), true);
    assert.equal(
      api.shouldConfirmDiscard({ dirty: true, confirmDiscard: false }),
      false
    );
    assert.equal(api.shouldConfirmDiscard({ dirty: false }), false);
  });

  test("footer labels follow the mode, changes and save state", () => {
    const created = api.formFooterState({
      mode: "create",
      changes: 0,
      platform: "MacIntel",
    });
    assert.equal(created.primary, "formUx.create");
    assert.equal(created.status, "formUx.statusNew");
    assert.equal(created.shortcut, "⌘↵");
    const edit = api.formFooterState({
      mode: "edit",
      changes: 0,
      platform: "Win32",
      requireChanges: true,
    });
    assert.equal(edit.primaryDisabled, true);
    assert.equal(
      api.formFooterState({ mode: "edit", changes: 0 }).primaryDisabled,
      false
    );
    assert.equal(edit.shortcut, "Ctrl+↵");
    const changed = api.formFooterState({ mode: "edit", changes: 2 });
    assert.equal(changed.status, "formUx.statusChanged");
    assert.equal(changed.primaryDisabled, false);
    assert.equal(
      api.formFooterState({ mode: "edit", changes: 1, saveMode: "auto" })
        .showPrimary,
      false
    );
    assert.equal(
      api.formFooterState({ mode: "edit", changes: 1, status: "uncertain" })
        .primaryDisabled,
      true
    );
    // Saved automatically: the changes since the opening are saved.
    assert.equal(
      api.formFooterState({
        mode: "edit",
        changes: 1,
        saveMode: "auto",
        status: "saved",
      }).status,
      "formUx.statusSaved"
    );
    assert.equal(
      api.formFooterState({ mode: "edit", changes: 1, status: "saved" }).status,
      "formUx.statusChanged"
    );
  });

  test("an uncertain save is told apart from a refusal", () => {
    assert.equal(
      api.classifySaveOutcome({ result: { success: true } }).kind,
      "saved"
    );
    const rejected = api.classifySaveOutcome({
      result: { success: false, error: "No", fieldErrors: { name: ["Taken"] } },
    });
    assert.equal(rejected.kind, "rejected");
    assert.deepEqual(rejected.kind === "rejected" && rejected.fieldErrors, {
      name: "Taken",
    });
    assert.equal(
      api.classifySaveOutcome({ error: new TypeError("Failed to fetch") }).kind,
      "uncertain"
    );
    assert.equal(
      api.classifySaveOutcome({ result: { uncertain: true } }).kind,
      "uncertain"
    );
    assert.equal(
      api.classifySaveOutcome({ error: new Error("Forbidden") }).kind,
      "rejected"
    );
  });

  test("automatic saving merges patches, keeps refused ones and locks when uncertain", async () => {
    const saved: Record<string, unknown>[] = [];
    let answer: unknown = { success: true };
    const statuses: string[] = [];
    let pending: (() => void) | undefined;
    const auto = api.createAutoSave({
      delay: 500,
      save: async (patch) => {
        saved.push(patch);
        if (answer instanceof Error) {
          throw answer;
        }
        return await Promise.resolve(answer);
      },
      onStatus: (status) => statuses.push(status),
      schedule: (run) => {
        pending = run;
        return 1;
      },
      clear: () => {
        pending = undefined;
      },
    });
    auto.schedule({ a: 1 });
    auto.schedule({ b: 2 });
    assert.equal(auto.status, "pending");
    await auto.flush();
    assert.deepEqual(saved, [{ a: 1, b: 2 }]);
    assert.equal(auto.status, "saved");
    answer = { success: false };
    auto.schedule({ c: 3 });
    await auto.flush();
    assert.equal(auto.status, "error");
    answer = new TypeError("Failed to fetch");
    auto.schedule({ d: 4 });
    await auto.flush();
    assert.deepEqual(saved.at(-1), { c: 3, d: 4 });
    assert.equal(auto.status, "uncertain");
    auto.schedule({ e: 5 });
    assert.equal(pending, undefined);
    auto.unlock();
    assert.equal(auto.status, "idle");
    assert.ok(statuses.includes("saving"));
  });

  test("steps split the fields, leftovers join the last step", () => {
    const steps = api.resolveFormSteps(
      [
        { id: "one", fields: ["a"] },
        { id: "two", sections: ["s"] },
      ],
      ["a", "b", "c", "d"],
      [{ id: "s", fields: ["b"] }]
    );
    assert.deepEqual(
      steps.map((step) => step.fields),
      [["a"], ["b", "c", "d"]]
    );
    assert.deepEqual(
      api.stepErrorPaths(steps[0] ?? { fields: [] }, { a: "x", c: "y" }),
      ["a"]
    );
    assert.deepEqual(api.resolveFormSteps(undefined, ["a"]), []);
    // A step names a section by the title its fields declare.
    const byTitle = api.resolveFormSteps(
      [
        { id: "one", sections: ["Project"] },
        { id: "two", sections: ["Client"] },
      ],
      ["a", "b"],
      [
        { id: "section-project", title: "Project", fields: ["a"] },
        { id: "section-client", title: "Client", fields: ["b"] },
      ]
    );
    assert.deepEqual(
      byTitle.map((step) => step.fields),
      [["a"], ["b"]]
    );
  });

  test("follow-ups appear after their field while the value matches", () => {
    interface F {
      followUp?: { when: unknown; field: F };
      name: string;
      required?: boolean;
    }
    const fields: F[] = [
      {
        name: "status",
        followUp: { when: "refused", field: { name: "reason" } },
      },
      { name: "notes" },
    ];
    assert.deepEqual(
      api
        .expandFollowUps(fields, { status: "refused" })
        .map((field) => [field.name, field.required]),
      [
        ["status", undefined],
        ["reason", true],
        ["notes", undefined],
      ]
    );
    assert.equal(api.expandFollowUps(fields, { status: "ok" }).length, 2);
    assert.deepEqual(api.inactiveFollowUpNames(fields, { status: "ok" }), [
      "reason",
    ]);
    assert.equal(
      api.followUpActive({ when: (v: unknown) => v === 3 }, 3, {}),
      true
    );
    assert.equal(
      api.followUpActive({ when: ["a", "b"] }, ["c", "b"], {}),
      true
    );
  });

  test("computed values, read-only fields, prefill and separate saves", () => {
    const values = api.applyComputedValues(
      [
        {
          name: "total",
          compute: (v: Record<string, unknown>) =>
            Number(v.qty) * Number(v.price),
        },
      ],
      { qty: 2, price: 3 },
      {}
    );
    assert.equal(values.total, 6);
    assert.equal(api.fieldIsReadOnly({ compute: () => 1 }), true);
    assert.equal(api.fieldIsReadOnly({}), false);
    const prefilled = api.applyPrefill(
      { city: "Lyon", zip: "" },
      { city: "Paris", zip: "75001" },
      { touched: new Set(["city"]) }
    );
    assert.deepEqual(prefilled.values, { city: "Lyon", zip: "75001" });
    assert.deepEqual(prefilled.filled, ["zip"]);
    const split = api.splitSeparateSaves(
      { name: "A", address: { city: "Paris" }, notes: "n" },
      [
        { name: "address", saveSeparately: () => undefined },
        { name: "notes", saveSeparately: () => undefined },
      ],
      new Set(["address"])
    );
    assert.deepEqual(split.main, { name: "A" });
    assert.deepEqual(
      split.separate.map((entry) => entry.field.name),
      ["address"]
    );
  });

  test("choice controls: list up to 7, search above, segmented up to 4, chips for multi", () => {
    assert.equal(
      api.resolveChoiceControl({ type: "select", optionCount: 7 }),
      "select"
    );
    assert.equal(
      api.resolveChoiceControl({ type: "select", optionCount: 8 }),
      "combobox"
    );
    assert.equal(
      api.resolveChoiceControl({
        type: "select",
        optionCount: 3,
        remote: true,
      }),
      "combobox"
    );
    assert.equal(
      api.resolveChoiceControl({
        type: "select",
        optionCount: 3,
        creatable: true,
      }),
      "combobox"
    );
    assert.equal(
      api.resolveChoiceControl({
        type: "select",
        optionCount: 3,
        control: "segmented",
      }),
      "segmented"
    );
    assert.equal(
      api.resolveChoiceControl({
        type: "select",
        optionCount: 5,
        control: "segmented",
      }),
      "select"
    );
    assert.equal(
      api.resolveChoiceControl({
        type: "select",
        optionCount: 3,
        control: "cards",
      }),
      "cards"
    );
    assert.equal(
      api.resolveChoiceControl({ type: "multiSelect", optionCount: 2 }),
      "combobox"
    );
    assert.equal(
      api.resolveChoiceControl({ type: "radio", optionCount: 2 }),
      "radio"
    );
    assert.equal(
      api.remoteSearchHint(3, "fr"),
      "Tapez 3 caractères pour rechercher"
    );
  });

  test("date shortcuts: today, +7 days, end of month", () => {
    assert.deepEqual(
      api.dateShortcuts("2026-02-25").map((shortcut) => shortcut.day),
      ["2026-02-25", "2026-03-04", "2026-02-28"]
    );
    assert.deepEqual(api.dateShortcuts("bad"), []);
  });

  test("autocomplete and input modes are deduced from the type and name", () => {
    assert.deepEqual(api.inferFieldInput({ name: "email", type: "text" }), {
      autocomplete: "email",
      inputMode: "email",
    });
    assert.deepEqual(
      api.inferFieldInput({ name: "x", type: "text", inputType: "tel" }),
      {
        autocomplete: undefined,
        inputMode: "tel",
      }
    );
    assert.equal(
      api.inferFieldInput({ name: "firstName", type: "text" }).autocomplete,
      "given-name"
    );
    assert.equal(
      api.inferFieldInput({ name: "email", type: "text", autocomplete: "off" })
        .autocomplete,
      "off"
    );
    assert.equal(
      api.inferFieldInput({ name: "email", type: "number" }).autocomplete,
      undefined
    );
  });

  test("defaults can depend on the context", () => {
    assert.deepEqual(
      api.resolveDefaultValues(
        (context: { mode: string }) => ({ mode: context.mode }),
        { mode: "create" }
      ),
      { mode: "create" }
    );
    assert.deepEqual(api.resolveDefaultValues({ a: 1 }, {}), { a: 1 });
    assert.deepEqual(api.resolveDefaultValues(undefined, {}), {});
  });

  test("option presets name countries and languages in the table's language", () => {
    const countries = api.presetOptions("countries", "fr");
    assert.ok(countries.length > 200);
    assert.equal(
      countries.find((option) => option.value === "DE")?.label,
      "Allemagne"
    );
    const locales = api.presetOptions("locales", "en");
    assert.equal(
      locales.find((option) => option.value === "fr")?.label,
      "French"
    );
  });

  test("collections: totals, duplicates, primary item, move and templates", () => {
    const items = [
      { label: "Été", qty: 2, main: false },
      { label: "ete", qty: 3, main: true },
      { label: "Hiver", qty: 1, main: true },
    ];
    assert.deepEqual(
      api.collectionTotals(items, { qty: "sum", label: "count" }),
      {
        qty: 6,
        label: 3,
      }
    );
    assert.deepEqual(api.collectionTotals(items, { qty: "avg" }), { qty: 2 });
    assert.deepEqual([...api.collectionDuplicates(items, ["label"])], [1]);
    assert.deepEqual(
      api.ensureSinglePrimary(items, "main").map((item) => item.main),
      [false, true, false]
    );
    assert.deepEqual(
      api.setPrimaryItem(items, 2, "main").map((item) => item.main),
      [false, false, true]
    );
    assert.deepEqual(api.moveCollectionItem([1, 2, 3], 0, 2), [2, 3, 1]);
    assert.deepEqual(api.moveCollectionItem([1, 2], 0, 5), [1, 2]);
    const template = { id: "t", label: "T", items: [{ label: "X" }] };
    assert.equal(api.applyCollectionTemplate(items, template).length, 1);
    assert.equal(
      api.applyCollectionTemplate(items, { ...template, mode: "append" })
        .length,
      4
    );
    assert.deepEqual(
      api.collectionIssues(items, {
        unique: ["label"],
        duplicateMessage: "dup",
      }),
      { 1: "dup" }
    );
  });

  test("creation from a search: permission, prefill, similar records, shortcut", () => {
    assert.equal(api.createPermission(undefined, {}), "none");
    assert.equal(api.createPermission({}, {}), "allowed");
    assert.equal(
      api.createPermission({ canCreate: () => false }, {}),
      "denied"
    );
    assert.deepEqual(api.createPrefill({}, " Acme ", {}), { name: "Acme" });
    assert.deepEqual(api.createPrefill({ titleField: "title" }, "Acme", {}), {
      title: "Acme",
    });
    assert.deepEqual(
      api.createPrefill(
        { prefill: (label) => ({ label: label.toUpperCase() }) },
        "a",
        {}
      ),
      { label: "A" }
    );
    const options = [
      { label: "Société Générale", value: 1 },
      { label: "Societe", value: 2 },
      { label: "Other", value: 3 },
    ];
    assert.deepEqual(
      api.similarOptions("societe", options).map((option) => option.value),
      [2, 1]
    );
    assert.equal(api.hasExactOption("SOCIETE", options), true);
    assert.equal(api.foldText("ÉtÉ"), "ete");
    assert.equal(
      api.createShortcut({ key: "Enter", matches: 0, text: "x" }),
      true
    );
    assert.equal(
      api.createShortcut({ key: "Enter", matches: 2, text: "x" }),
      false
    );
    assert.equal(
      api.createShortcut({
        key: "Enter",
        metaKey: true,
        matches: 2,
        text: "x",
      }),
      true
    );
    assert.equal(
      api.createShortcut({ key: "Enter", matches: 0, text: " " }),
      false
    );
  });

  test("keyboard inset and option resolution", () => {
    assert.equal(api.keyboardInset({ height: 400, offsetTop: 0 }, 700), 300);
    assert.equal(api.keyboardInset(undefined, 700), 0);
    const resolved = api.resolveFormExperience(
      { saveMode: "auto" },
      { density: "compact", saveMode: "immediate" }
    );
    assert.equal(resolved.saveMode, "auto");
    assert.equal(resolved.density, "compact");
    assert.equal(resolved.confirmDiscard, true);
    assert.equal(resolved.validateOn, "touched");
    assert.equal(resolved.autoSaveDelay, api.DEFAULT_AUTO_SAVE_DELAY);
  });

  test("prepared fields add follow-ups, input hints and presets", () => {
    const fields = api.prepareExperienceFields(
      [
        { name: "email", type: "text" },
        {
          name: "country",
          type: "select",
          optionsPreset: "countries" as const,
        },
        {
          name: "status",
          type: "select",
          followUp: {
            when: "refused",
            field: { name: "reason", type: "textarea" },
          },
        },
      ],
      { status: "refused" },
      "fr"
    );
    assert.deepEqual(
      fields.map((field) => field.name),
      ["email", "country", "status", "reason"]
    );
    assert.equal(fields[0]?.autocomplete, "email");
    assert.ok(Array.isArray(fields[1]?.options));
  });

  test("changed values ignore empty differences", () => {
    assert.equal(api.fieldValueChanged("", null), false);
    assert.equal(api.fieldValueChanged(undefined, ""), false);
    assert.equal(api.fieldValueChanged("a", "b"), true);
    assert.equal(api.fieldValueChanged([1], [1]), false);
  });

  test("sections keep declared ones, add the rest and follow-ups", () => {
    const sections = api.layoutFormSections(
      [
        { name: "a" },
        { name: "b" },
        { name: "b2", followUpOf: "b" },
        { name: "c" },
      ],
      [{ id: "main", title: "Main", fields: ["a", "b", "gone"] }],
      "Other"
    );
    assert.deepEqual(
      sections.map((section) => [section.id, section.fields]),
      [
        ["main", ["a", "b", "b2"]],
        ["__ungrouped", ["c"]],
      ]
    );
  });
}
