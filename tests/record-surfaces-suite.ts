import assert from "node:assert/strict";

/**
 * What every surface that edits a record must do with the same configuration,
 * run by React (`tests/record-surfaces.test.tsx`) and Vue
 * (`components/forms/record-surfaces.test.ts`) on the table's form and on the
 * standalone `RecordForm` and `RecordDetails`. The suite only reads the page:
 * an option one surface ignores fails here.
 */
type Test = (name: string, run: () => Promise<void>) => void;
type Values = Record<string, unknown>;
type Save = (patch: Values) => Promise<{
  success: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
}>;

export type SurfaceForm =
  | (Values & { id: string })
  | ((context: { values?: Values }) => Values & { id: string });
export type FormSurface = "table" | "standalone";

export interface RecordSurfacesAdapter {
  /** Runs an action, then waits for the framework to draw and for timers. */
  act: (run: () => unknown) => Promise<void>;
  /** Opens the edit form of a record. */
  openForm: (
    surface: FormSurface,
    input: {
      /** The form, or a function building it from the values being edited. */
      config: SurfaceForm;
      record: Values;
      save: Save;
    }
  ) => Promise<void>;
  /** Shows a record outside a table, editable through its own form; `owner` is drawn by the host as a link. */
  openDetails: (input: {
    form: SurfaceForm;
    details: Values;
    record: Values;
    save: Save;
    /** The page's element for the record's actions. */
    actionsTarget?: HTMLElement | null;
  }) => Promise<void>;
}

const find = <T extends Element = HTMLElement>(selector: string): T => {
  const found = document.querySelector<T>(selector);
  if (!found) {
    throw new Error(`Missing ${selector}`);
  }
  return found;
};
const named = (text: string): HTMLButtonElement => {
  const found = [...document.querySelectorAll("button")].find(
    (item) => item.textContent?.trim() === text
  );
  if (!found) {
    throw new Error(`Missing button ${text}`);
  }
  return found;
};
const shows = (element: Element, wanted: string): boolean =>
  element.textContent?.includes(wanted) ?? false;
const input = (name: string) =>
  find<HTMLInputElement>(`[data-field-name="${name}"] input`);
const section = (title: string): HTMLElement => {
  const found = [
    ...document.querySelectorAll<HTMLElement>(".yayaw-fx-section"),
  ].find((item) => item.querySelector("h3")?.textContent?.includes(title));
  if (!found) {
    throw new Error(`Missing section ${title}`);
  }
  return found;
};
const cell = (name: string): HTMLElement => {
  const found = find(`[data-field-name="${name}"]`).closest<HTMLElement>(
    ".yayaw-fx-cell"
  );
  if (!found) {
    throw new Error(`Missing the cell of ${name}`);
  }
  return found;
};
const grid = (title: string) =>
  section(title).querySelector<HTMLElement>(".yayaw-fx-grid");
const text = (name: string, label: string, more: Values = {}): Values => ({
  name,
  label,
  type: "text",
  ...more,
});

export function recordSurfacesSuite(
  test: Test,
  adapter: RecordSurfacesAdapter
) {
  const { act } = adapter;
  const click = (element: Element) =>
    act(() => (element as HTMLElement).click());
  const type = (element: HTMLInputElement, value: string) =>
    act(() => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value"
      )?.set?.call(element, value);
      element.dispatchEvent(new Event("input", { bubbles: true }));
    });
  const press = (element: Element, key: string) =>
    act(() =>
      element.dispatchEvent(
        new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })
      )
    );
  const recorder = (answer: Awaited<ReturnType<Save>> = { success: true }) => {
    const calls: Values[] = [];
    const save: Save = async (patch) => {
      calls.push(patch);
      return await answer;
    };
    return { calls, save };
  };
  const record = { id: "one", name: "Ada", city: "", note: "", code: "A1" };

  for (const surface of ["table", "standalone"] as const) {
    const open = (config: Values, save: Save = recorder().save) =>
      adapter.openForm(surface, {
        config: { id: "people", ...config },
        record,
        save,
      });

    test(`${surface} form: describes, folds and lays out its sections`, async () => {
      await open({
        density: "compact",
        fields: [
          text("name", "Name"),
          text("city", "City", { width: "full" }),
          text("note", "Note"),
        ],
        sections: [
          {
            id: "main",
            title: "Main",
            description: "Who it is",
            fields: ["name", "city"],
          },
          {
            id: "more",
            title: "More",
            collapsible: true,
            defaultOpen: false,
            columns: 3,
            fields: ["note"],
          },
        ],
      });
      assert.ok(shows(section("Main"), "Who it is"));
      assert.equal(
        find(".yayaw-fx-form").getAttribute("data-density"),
        "compact"
      );
      assert.equal(cell("city").style.getPropertyValue("--fx-span"), "6");
      assert.equal(cell("note").style.getPropertyValue("--fx-span"), "2");
      assert.equal(grid("Main")?.hidden, false);
      assert.equal(grid("More")?.hidden, true);
      const toggle = section("More").querySelector("h3 button");
      assert.ok(toggle, "Missing the section's toggle");
      assert.equal(toggle.getAttribute("aria-expanded"), "false");
      await click(toggle);
      assert.equal(toggle.getAttribute("aria-expanded"), "true");
      assert.equal(grid("More")?.hidden, false);
    });

    test(`${surface} form: puts what a folded section holds beside its title`, async () => {
      await open({
        fields: [text("note", "Note")],
        sections: [
          {
            id: "more",
            title: "More",
            description: "Notes and codes",
            collapsible: true,
            fields: ["note"],
          },
        ],
      });
      const header = section("More").querySelector(":scope > header");
      assert.ok(header?.querySelector("h3 > button"));
      assert.ok(header && shows(header, "Notes and codes"));
    });

    test(`${surface} form: draws several picks as chips inside the field`, async () => {
      const { calls, save } = recorder();
      const options = ["Red", "Blue", "Green"].map((label) => ({
        label,
        value: label.toLowerCase(),
      }));
      await adapter.openForm(surface, {
        config: {
          id: "people",
          fields: [
            {
              name: "tags",
              label: "Tags",
              type: "multiSelect",
              searchable: true,
              options,
            },
          ],
        },
        record: { ...record, tags: ["red", "blue"] },
        save,
      });
      const picks = find('[data-field-name="tags"] .yayaw-fx-picks');
      assert.equal(
        picks.querySelector('[role="combobox"]')?.textContent?.trim(),
        ""
      );
      const chips = () =>
        [...document.querySelectorAll(".yayaw-fx-picks .yayaw-fx-pick")].map(
          (chip) => chip.textContent?.trim()
        );
      assert.deepEqual(chips(), ["Red", "Blue"]);
      await click(find(".yayaw-fx-pick button"));
      assert.deepEqual(chips(), ["Blue"]);
      await click(find(".yayaw-fx-pick button"));
      assert.equal(document.querySelector(".yayaw-fx-picks"), null);
      assert.equal(calls.length, 0);
    });

    test(`${surface} form: opens the folded section of a field in error`, async () => {
      const { calls, save } = recorder();
      await open(
        {
          fields: [
            text("name", "Name"),
            text("note", "Note", { required: true }),
          ],
          sections: [
            { id: "main", title: "Main", fields: ["name"] },
            {
              id: "more",
              title: "More",
              collapsible: true,
              defaultOpen: false,
              fields: ["note"],
            },
          ],
        },
        save
      );
      await type(input("name"), "Grace");
      await press(input("name"), "Escape");
      await act(() =>
        input("name").dispatchEvent(
          new KeyboardEvent("keydown", {
            key: "Enter",
            ctrlKey: true,
            bubbles: true,
            cancelable: true,
          })
        )
      );
      assert.equal(calls.length, 0);
      assert.equal(grid("More")?.hidden, false);
    });

    test(`${surface} form: prefills other fields after a choice, never over what was typed`, async () => {
      await open({
        fields: [
          text("code", "Code", {
            afterChange: async (value: unknown) => ({
              city: `City of ${String(value)}`,
              note: "Prefilled",
            }),
          }),
          text("city", "City"),
          text("note", "Note"),
        ],
      });
      await type(input("note"), "Typed");
      await type(input("code"), "B2");
      assert.equal(input("city").value, "City of B2");
      assert.equal(input("note").value, "Typed");
      assert.ok(shows(cell("city"), "Code"));
      assert.ok(!shows(cell("note"), "Code"));
    });

    test(`${surface} form: builds itself again from the values being edited`, async () => {
      await adapter.openForm(surface, {
        config: ({ values }) => ({
          id: "people",
          fields: [
            text("name", "Name"),
            text("city", values?.name === "Grace" ? "Harbour" : "City"),
          ],
        }),
        record,
        save: recorder().save,
      });
      assert.ok(shows(cell("city"), "City"));
      await type(input("name"), "Grace");
      assert.ok(shows(cell("city"), "Harbour"));
      assert.equal(input("name").value, "Grace");
    });

    test(`${surface} form: shows one section at a time with tabs`, async () => {
      await open({
        sectionNav: "tabs",
        fields: [text("name", "Name"), text("city", "City")],
        sections: [
          { id: "main", title: "Main", fields: ["name"] },
          { id: "place", title: "Place", fields: ["city"] },
        ],
      });
      const tabs = [...document.querySelectorAll('.yayaw-fx-nav [role="tab"]')];
      assert.equal(tabs.length, 2);
      assert.equal(section("Main").hidden, false);
      assert.equal(section("Place").hidden, true);
      await click(tabs[1] as Element);
      assert.equal(section("Main").hidden, true);
      assert.equal(section("Place").hidden, false);
    });

    test(`${surface} form: draws its blocks instead of its sections`, async () => {
      await open({
        fields: [text("name", "Name"), text("city", "City")],
        blocks: [{ type: "field", name: "name" }],
      });
      assert.equal(document.querySelector(".yayaw-fx-section"), null);
      assert.ok(input("name"));
    });

    test(`${surface} form: marks changed fields and reverts them`, async () => {
      await open({ fields: [text("name", "Name"), text("city", "City")] });
      await type(input("name"), "Grace");
      const revert = cell("name").querySelector(".yayaw-fx-field-meta button");
      assert.ok(revert, "Missing Revert");
      await click(revert);
      assert.equal(input("name").value, "Ada");
    });
  }

  const details = {
    presentation: "inline",
    title: (row: Values) => String(row.name),
    sections: [
      {
        id: "main",
        title: "Main",
        fields: [
          { id: "name", label: "Name" },
          { id: "owner", label: "Owner" },
          { id: "code", label: "Code" },
        ],
      },
    ],
  };
  const form = {
    id: "people",
    fields: [
      text("name", "Name", { required: true }),
      text("owner", "Owner"),
      text("code", "Code", { readOnly: true }),
    ],
  };
  const shown = { ...record, owner: "Camille" };

  test("standalone record: edits one value in place and saves it alone", async () => {
    const { calls, save } = recorder();
    await adapter.openDetails({ details, form, record: shown, save });
    assert.equal(document.querySelector('[data-edit-field="code"]'), null);
    await click(find('[data-edit-field="name"]'));
    const editor = find<HTMLInputElement>('[data-field-editor="name"] input');
    assert.equal(document.activeElement, editor);
    await type(editor, "Grace");
    await press(editor, "Enter");
    assert.deepEqual(calls, [{ name: "Grace" }]);
    assert.equal(document.querySelector("[data-field-editor]"), null);
    // The host gave the record its new row.
    assert.ok(shows(find(".yayaw-detail"), "Grace"));
  });

  test("standalone record: saves what a choice prefills with the value", async () => {
    const { calls, save } = recorder();
    const filling = {
      ...form,
      fields: form.fields.map((field) =>
        field.name === "name"
          ? {
              ...field,
              afterChange: async (value: unknown) => ({
                owner: `Owner of ${String(value)}`,
              }),
            }
          : field
      ),
    };
    await adapter.openDetails({ details, form: filling, record: shown, save });
    await click(find('[data-edit-field="name"]'));
    const editor = find<HTMLInputElement>('[data-field-editor="name"] input');
    await type(editor, "Grace");
    await press(editor, "Enter");
    assert.deepEqual(calls, [{ owner: "Owner of Grace", name: "Grace" }]);
    assert.ok(shows(find(".yayaw-detail"), "Owner of Grace"));
  });

  test("standalone record: Escape cancels, an invalid or refused value stays open", async () => {
    const { calls, save } = recorder({ success: false, error: "Refused" });
    await adapter.openDetails({ details, form, record: shown, save });
    await click(find('[data-edit-field="name"]'));
    await press(find('[data-field-editor="name"] input'), "Escape");
    assert.equal(document.querySelector("[data-field-editor]"), null);
    await click(find('[data-edit-field="name"]'));
    await type(find('[data-field-editor="name"] input'), "");
    await press(find('[data-field-editor="name"] input'), "Enter");
    assert.equal(calls.length, 0);
    assert.ok(find('[data-field-editor="name"] [role="alert"]'));
    await type(find('[data-field-editor="name"] input'), "Grace");
    await press(find('[data-field-editor="name"] input'), "Enter");
    assert.equal(calls.length, 1);
    assert.ok(shows(find("[data-field-editor]"), "Refused"));
  });

  test("standalone record: keeps the host's rendering of an editable value", async () => {
    const { save } = recorder();
    await adapter.openDetails({ details, form, record: shown, save });
    const link = find('.yayaw-detail-field[data-editable] a[href="/owner"]');
    assert.equal(link.textContent, "Camille");
    assert.ok(find('[data-edit-field="owner"]'));
  });

  test("standalone record: edits every value in the same surface", async () => {
    const { calls, save } = recorder();
    await adapter.openDetails({ details, form, record: shown, save });
    await act(() =>
      find('[data-edit-field="name"]').dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "e",
          ctrlKey: true,
          bubbles: true,
          cancelable: true,
        })
      )
    );
    assert.ok(section("Main"));
    assert.equal(document.querySelectorAll(".yayaw-record-surface").length, 1);
    await type(input("name"), "Grace");
    await click(named("Save"));
    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.name, "Grace");
    assert.equal(document.querySelector("[data-record-form]"), null);
    assert.ok(shows(find(".yayaw-detail"), "Grace"));
  });

  test("standalone record: leaves out the whole form when values only change in place", async () => {
    const { save } = recorder();
    await adapter.openDetails({
      details: { ...details, editAll: false },
      form,
      record: shown,
      save,
    });
    const edit = find('[data-edit-field="name"]');
    await act(() =>
      edit.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "e",
          ctrlKey: true,
          bubbles: true,
          cancelable: true,
        })
      )
    );
    assert.equal(document.querySelector("[data-record-form]"), null);
    assert.equal(document.querySelector("[data-record-edit]"), null);
    await click(edit);
    assert.ok(find('[data-field-editor="name"]'));
  });

  const columns = {
    ...details,
    keyFields: ["code"],
    sections: [
      { ...details.sections[0], column: "aside" },
      { id: "more", title: "More", fields: [{ id: "city", label: "City" }] },
    ],
  };
  const inPage = { ...columns, header: "page" };

  test("record: puts its aside sections in a second column", async () => {
    const { save } = recorder();
    await adapter.openDetails({ details: columns, form, record: shown, save });
    const titles = [...document.querySelectorAll("[data-column]")].map(
      (item) => [
        item.getAttribute("data-column"),
        item.querySelector("h3")?.textContent,
      ]
    );
    assert.deepEqual(titles, [
      ["main", "More"],
      ["aside", "Main"],
    ]);
    assert.ok(find(".yayaw-record-header .yayaw-detail-keys"));
  });

  test("record in a page: leaves the title to the page and leads with its key fields", async () => {
    const { save } = recorder();
    await adapter.openDetails({ details: inPage, form, record: shown, save });
    assert.equal(document.querySelector(".yayaw-record-header"), null);
    assert.ok(shows(find('[role="tabpanel"] .yayaw-detail-strip'), "A1"));
    assert.ok(find(".yayaw-detail-bar [data-record-edit]"));
  });

  test("record in a page: leaves the history to the page, without tabs", async () => {
    const { save } = recorder();
    await adapter.openDetails({
      details: { ...inPage, activityTab: false },
      form,
      record: shown,
      save,
    });
    assert.equal(document.querySelector('[role="tab"]'), null);
    assert.equal(document.querySelector('[role="tabpanel"]'), null);
    assert.ok(shows(find(".yayaw-detail-body"), "Ada"));
  });

  test("record in a page: a drawer still shows its own title", async () => {
    const { save } = recorder();
    await adapter.openDetails({
      details: { ...inPage, presentation: "drawer" },
      form,
      record: shown,
      save,
    });
    assert.ok(find(".yayaw-record-header"));
    assert.equal(document.querySelector(".yayaw-detail-strip"), null);
  });

  test("record in a page: draws its actions in the page's element and edits from there", async () => {
    const { save } = recorder();
    const actionsTarget = document.createElement("div");
    document.body.append(actionsTarget);
    await adapter.openDetails({
      actionsTarget,
      details: inPage,
      form,
      record: shown,
      save,
    });
    assert.equal(document.querySelectorAll("[data-record-edit]").length, 1);
    const trigger = actionsTarget.querySelector("[data-record-edit]");
    assert.ok(trigger, "Missing the menu in the page");
    await act(() =>
      trigger.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "e",
          ctrlKey: true,
          bubbles: true,
          cancelable: true,
        })
      )
    );
    assert.ok(section("Main"));
    assert.equal(actionsTarget.querySelector("[data-record-edit]"), null);
    assert.equal(find("h2").textContent, "Edit all");
  });

  test("record in a page: waits for the page's element", async () => {
    const { save } = recorder();
    await adapter.openDetails({
      actionsTarget: null,
      details: inPage,
      form,
      record: shown,
      save,
    });
    assert.equal(document.querySelector("[data-record-edit]"), null);
  });

  test("record: a value without its label keeps it for assistive technology", async () => {
    const { save } = recorder();
    await adapter.openDetails({
      details: {
        ...details,
        sections: [
          {
            ...details.sections[0],
            fields: details.sections[0]?.fields.map((field) =>
              field.id === "name" ? { ...field, hideLabel: true } : field
            ),
          },
        ],
      },
      form,
      record: shown,
      save,
    });
    const hidden = [...document.querySelectorAll("[data-label-hidden]")];
    assert.equal(hidden.length, 1);
    assert.equal(hidden[0]?.querySelector("dt")?.textContent, "Name");
    await click(find('[data-edit-field="name"]'));
    assert.ok(find('[data-field-editor="name"]'));
  });

  test("record: a section offers the host's action under its values", async () => {
    const { save } = recorder();
    const events: Values[] = [];
    const action = { action: "add-address", label: "Add an address" };
    const sections = [{ ...details.sections[0], action }];
    await adapter.openDetails({
      details: {
        ...details,
        sections,
        onSectionAction: (event: Values) => events.push(event),
      },
      form,
      record: shown,
      save,
    });
    await click(named("Add an address"));
    assert.equal(events.length, 1);
    assert.equal(events[0]?.action, "add-address");
    assert.equal((events[0]?.section as Values).id, details.sections[0]?.id);
    assert.equal((events[0]?.row as Values).name, shown.name);
  });

  test("record: a section's action needs a host handler", async () => {
    const { save } = recorder();
    const action = { action: "add-address", label: "Add an address" };
    await adapter.openDetails({
      details: { ...details, sections: [{ ...details.sections[0], action }] },
      form,
      record: shown,
      save,
    });
    assert.equal(document.querySelector("[data-section-action]"), null);
  });

  for (const surface of ["table", "standalone"] as const) {
    test(`${surface} form: a short list as pills, with icons and any number of options`, async () => {
      const { calls, save } = recorder();
      const kinds = ["web", "print", "tv", "radio", "blog", "other"];
      await adapter.openForm(surface, {
        config: {
          id: "pills",
          fields: [
            {
              name: "name",
              label: "Kind",
              type: "select",
              control: "pills",
              hideLabel: true,
              options: kinds.map((value) => ({
                value,
                label: value,
                ...(value === "other" ? {} : { iconUrl: `/${value}.svg` }),
              })),
            },
          ],
        },
        record: { ...shown, name: "web" },
        save,
      });
      const group = find("[data-pills-field]");
      assert.equal(group.querySelectorAll('input[type="radio"]').length, 6);
      assert.equal(
        group.querySelectorAll("[data-yayaw-option-icon]").length,
        5
      );
      const legend = group.querySelector("legend");
      assert.equal(legend?.textContent, "Kind");
      assert.ok(legend?.classList.contains("yayaw-fx-hidden-label"));
      const radios = group.querySelectorAll<HTMLInputElement>("input");
      assert.equal(radios[0]?.checked, true);
      await click(radios[1] as Element);
      await click(named("Save"));
      assert.equal(calls[0]?.name, "print");
    });
  }
}
