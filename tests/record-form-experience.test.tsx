import "./setup-dom";
import { afterEach, expect, it, mock } from "bun:test";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { RecordForm } from "../src/components/ui/yayaw-table/components/forms/record-form";
import type { FormConfig } from "../src/components/ui/yayaw-table/components/forms/types";

const roots: Root[] = [];
afterEach(async () => {
  for (const root of roots.splice(0)) {
    await act(() => root.unmount());
  }
  document.body.replaceChildren();
});
const settle = () => new Promise((resolve) => setTimeout(resolve, 40));
async function render(node: ReactNode) {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  roots.push(root);
  await act(async () => {
    root.render(node);
    await settle();
  });
  return container;
}
const buttonNamed = (name: string) => {
  const found = [...document.querySelectorAll("button")].find(
    (button) => button.textContent?.trim() === name
  );
  if (!found) {
    throw new Error(`Missing button ${name}`);
  }
  return found;
};
const click = async (element: Element) => {
  await act(async () => {
    (element as HTMLElement).click();
    await settle();
  });
};
const type = async (input: HTMLInputElement, value: string) => {
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value"
    )?.set?.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    await settle();
  });
};
const input = (name: string) => {
  const found = document.querySelector<HTMLInputElement>(
    `[data-field-name="${name}"] input`
  );
  if (!found) {
    throw new Error(`Missing input ${name}`);
  }
  return found;
};

const config: FormConfig = {
  id: "contacts",
  fields: [
    {
      name: "name",
      label: "Name",
      type: "text",
      required: true,
      section: "Identity",
    },
    {
      name: "status",
      label: "Status",
      type: "select",
      control: "segmented",
      section: "Identity",
      options: [
        { value: "lead", label: "Lead" },
        { value: "client", label: "Client" },
        { value: "lost", label: "Lost" },
      ],
      followUp: {
        when: "lost",
        field: { name: "reason", label: "Reason", type: "text" },
      },
    },
    { name: "email", label: "Email", type: "text", section: "Contact" },
  ],
};

it("creates a record outside a table, with sections, a segmented choice and an error summary", async () => {
  const submit = mock(async () => ({ success: true }));
  await render(<RecordForm config={config} locale="en" onSubmit={submit} />);
  const sections = [...document.querySelectorAll(".yayaw-fx-section")];
  expect(
    sections.map((section) => section.querySelector("h3")?.textContent)
  ).toEqual(["Identity", "Contact"]);
  // Three options asked as segments: native radios in one row.
  expect(
    document.querySelectorAll("[data-segmented-field] input[type=radio]")
  ).toHaveLength(3);
  expect(input("email").getAttribute("autocomplete")).toBe("email");
  await click(buttonNamed("Create"));
  expect(submit).not.toHaveBeenCalled();
  const summary = document.querySelector("[data-form-error-summary]");
  expect(summary?.textContent).toContain("Name");
  // The first faulty field takes the focus.
  await act(() => settle());
  expect(document.activeElement).toBe(input("name"));
  await type(input("name"), "Ada");
  await click(buttonNamed("Create"));
  expect(submit).toHaveBeenCalledTimes(1);
  expect((submit.mock.calls[0] as unknown[])[0]).toMatchObject({ name: "Ada" });
});

it("shows a follow-up while its value matches and submits it", async () => {
  const submit = mock(async () => ({ success: true }));
  await render(<RecordForm config={config} locale="en" onSubmit={submit} />);
  expect(document.querySelector('[data-field-name="reason"]')).toBeNull();
  const lost = [
    ...document.querySelectorAll<HTMLInputElement>(
      "[data-segmented-field] input"
    ),
  ][2];
  await click(lost as HTMLInputElement);
  await type(input("reason"), "Price");
  await type(input("name"), "Ada");
  await click(buttonNamed("Create"));
  expect((submit.mock.calls[0] as unknown[])[0]).toMatchObject({
    status: "lost",
    reason: "Price",
  });
});

it("asks before closing with changes and locks after an uncertain save", async () => {
  const cancel = mock(() => undefined);
  const submit = mock(async () => ({ success: false, uncertain: true }));
  await render(
    <RecordForm
      config={config}
      initialValues={{ name: "Ada", status: "lead" }}
      locale="fr"
      mode="edit"
      onCancel={cancel}
      onSubmit={submit}
    />
  );
  await type(input("name"), "Grace");
  expect(
    document.querySelector('[data-field-name="name"] [data-changed]') ??
      document.querySelector("[data-changed]")
  ).not.toBeNull();
  await click(
    document.querySelector<HTMLButtonElement>(
      ".yayaw-record-header button, [data-slot='record-close'], button[aria-label='Fermer']"
    ) as HTMLButtonElement
  );
  expect(document.querySelector("[data-discard-confirm]")).not.toBeNull();
  await click(buttonNamed("Continuer"));
  expect(document.querySelector("[data-discard-confirm]")).toBeNull();
  await click(buttonNamed("Enregistrer"));
  expect(submit).toHaveBeenCalledTimes(1);
  expect(document.querySelector("[data-save-uncertain]")).not.toBeNull();
  expect(buttonNamed("Enregistrer").disabled).toBe(true);
  expect(cancel).not.toHaveBeenCalled();
});

it("creates an option from a field's search and selects it", async () => {
  const onCreate = mock(async (input: { label: string }) => ({
    value: "acme",
    label: input.label,
  }));
  const submit = mock(async () => ({ success: true }));
  await render(
    <RecordForm
      config={{
        id: "deals",
        fields: [
          {
            name: "company",
            label: "Company",
            type: "select",
            options: [{ value: "globex", label: "Globex" }],
            create: { onCreate },
          },
        ],
      }}
      locale="en"
      onSubmit={submit}
    />
  );
  const trigger = document.querySelector<HTMLButtonElement>(
    "[data-searchable-field]"
  );
  await click(trigger as HTMLButtonElement);
  const search = document.querySelector<HTMLInputElement>("[cmdk-input]");
  await type(search as HTMLInputElement, "Acme");
  const row = document.querySelector("[data-create-option]");
  expect(row?.textContent).toContain("Acme");
  await click(row as HTMLElement);
  expect(onCreate).toHaveBeenCalledTimes(1);
  expect(trigger?.textContent).toContain("Acme");
  await click(buttonNamed("Create"));
  expect((submit.mock.calls[0] as unknown[])[0]).toMatchObject({
    company: "acme",
  });
});

const pendingSearch = (onCreate: () => { value: string; label: string }) => {
  let answer: (options: { value: string; label: string }[]) => void = () =>
    undefined;
  const form: FormConfig = {
    id: "deals",
    fields: [
      {
        name: "company",
        label: "Company",
        type: "select",
        searchMinLength: 1,
        searchDebounceMs: 0,
        searchOptions: () =>
          new Promise((resolve) => {
            answer = resolve;
          }),
        create: { onCreate },
      },
    ],
  };
  return {
    form,
    answer: (options: Parameters<typeof answer>[0]) => answer(options),
  };
};
it("offers creation once the search has answered, so Enter picks a result", async () => {
  const onCreate = mock(() => ({ value: "new", label: "New" }));
  const { form, answer } = pendingSearch(onCreate);
  await render(
    <RecordForm
      config={form}
      locale="en"
      onSubmit={async () => ({ success: true })}
    />
  );
  await click(document.querySelector("[data-searchable-field]") as Element);
  await type(
    document.querySelector<HTMLInputElement>(
      "[cmdk-input]"
    ) as HTMLInputElement,
    "Glo"
  );
  expect(document.querySelector("[data-create-option]")).toBeNull();
  await act(async () => {
    answer([{ value: "globex", label: "Globex" }]);
    await settle();
  });
  expect(document.querySelector("[data-create-option]")).not.toBeNull();
  expect(
    document.querySelector('[role="option"][aria-selected="true"]')?.textContent
  ).toContain("Globex");
  expect(onCreate).not.toHaveBeenCalled();
});
