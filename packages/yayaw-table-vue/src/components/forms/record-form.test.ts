import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { afterEach, expect, it, vi } from "vitest";
import { nextTick } from "vue";
import type { FormConfig, TableRecord } from "../../types";
import RecordForm from "./RecordForm.vue";

// The same scenarios as tests/record-form-experience.test.tsx (React).
const mounted: VueWrapper[] = [];
afterEach(() => {
  for (const wrapper of mounted.splice(0)) {
    wrapper.unmount();
  }
  document.body.replaceChildren();
});
const settle = async () => {
  await flushPromises();
  await nextTick();
  await new Promise((resolve) => setTimeout(resolve, 20));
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
const render = (props: Record<string, unknown>) => {
  const wrapper = mount(RecordForm, {
    props: { config, locale: "en", ...props } as never,
    attachTo: document.body,
  });
  mounted.push(wrapper);
  return wrapper;
};
const button = (name: string) => {
  const found = [...document.querySelectorAll("button")].find(
    (item) => item.textContent?.trim() === name
  );
  if (!found) {
    throw new Error(`Missing button ${name}`);
  }
  return found;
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
const type = async (element: HTMLInputElement, value: string) => {
  element.value = value;
  element.dispatchEvent(new Event("input", { bubbles: true }));
  await settle();
};
const click = async (element: Element) => {
  (element as HTMLElement).click();
  await settle();
};

it("creates a record outside a table, with sections, a segmented choice and an error summary", async () => {
  const submit = vi.fn(async (_values: TableRecord) => ({ success: true }));
  render({ submit });
  await settle();
  const titles = [...document.querySelectorAll(".yayaw-fx-section h3")].map(
    (title) => title.textContent?.trim()
  );
  expect(titles).toEqual(["Identity", "Contact"]);
  expect(
    document.querySelectorAll("[data-segmented-field] input[type=radio]")
  ).toHaveLength(3);
  expect(input("email").getAttribute("autocomplete")).toBe("email");
  await click(button("Create"));
  expect(submit).not.toHaveBeenCalled();
  expect(
    document.querySelector("[data-form-error-summary]")?.textContent
  ).toContain("Name");
  expect(document.activeElement).toBe(input("name"));
  await type(input("name"), "Ada");
  await click(button("Create"));
  expect(submit).toHaveBeenCalledTimes(1);
  expect(submit.mock.calls[0]?.[0]).toMatchObject({ name: "Ada" });
});

it("shows a follow-up while its value matches and submits it", async () => {
  const submit = vi.fn(async (_values: TableRecord) => ({ success: true }));
  render({ submit });
  await settle();
  expect(document.querySelector('[data-field-name="reason"]')).toBeNull();
  const lost = [
    ...document.querySelectorAll<HTMLInputElement>(
      "[data-segmented-field] input"
    ),
  ][2];
  await click(lost as HTMLInputElement);
  await type(input("reason"), "Price");
  await type(input("name"), "Ada");
  await click(button("Create"));
  expect(submit.mock.calls[0]?.[0]).toMatchObject({
    status: "lost",
    reason: "Price",
  });
});

it("asks before closing with changes and locks after an uncertain save", async () => {
  const submit = vi.fn(async () => ({ success: false, uncertain: true }));
  const wrapper = render({
    submit,
    mode: "edit",
    locale: "fr",
    initialValues: { name: "Ada", status: "lead" },
  });
  await settle();
  await type(input("name"), "Grace");
  expect(document.querySelector("[data-changed]")).not.toBeNull();
  await click(
    document.querySelector<HTMLButtonElement>(
      'button[aria-label="Fermer"]'
    ) as HTMLButtonElement
  );
  expect(document.querySelector("[data-discard-confirm]")).not.toBeNull();
  await click(button("Continuer"));
  expect(document.querySelector("[data-discard-confirm]")).toBeNull();
  await click(button("Enregistrer"));
  expect(submit).toHaveBeenCalledTimes(1);
  expect(document.querySelector("[data-save-uncertain]")).not.toBeNull();
  expect(button("Enregistrer").disabled).toBe(true);
  expect(wrapper.emitted("cancel")).toBeUndefined();
});

it("creates an option from a field's search and selects it", async () => {
  const onCreate = vi.fn(async (input: { label: string }) => ({
    value: "acme",
    label: input.label,
  }));
  const submit = vi.fn(async (_values: TableRecord) => ({ success: true }));
  const wrapper = mount(RecordForm, {
    props: {
      locale: "en",
      submit,
      config: {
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
      },
    } as never,
    attachTo: document.body,
    global: {
      stubs: {
        ComboboxContent: { template: '<div role="listbox"><slot /></div>' },
        ComboboxPortal: { template: "<div><slot /></div>" },
      },
    },
  });
  mounted.push(wrapper);
  await settle();
  await wrapper.get("[data-searchable-field]").trigger("click");
  await settle();
  await type(
    document.querySelector(".yayaw-field-combobox-search") as HTMLInputElement,
    "Acme"
  );
  const row = document.querySelector("[data-create-option]");
  expect(row?.textContent).toContain("Acme");
  await click(row as HTMLElement);
  expect(onCreate).toHaveBeenCalledTimes(1);
  expect(wrapper.get("[data-searchable-field]").text()).toContain("Acme");
  await click(button("Create"));
  expect(submit.mock.calls[0]?.[0]).toMatchObject({ company: "acme" });
});

const stubs = {
  ComboboxContent: { template: '<div role="listbox"><slot /></div>' },
  ComboboxPortal: { template: "<div><slot /></div>" },
};
it("offers creation once the search has answered, so Enter picks a result", async () => {
  let answer: (options: { value: string; label: string }[]) => void = () =>
    undefined;
  const wrapper = mount(RecordForm, {
    props: {
      locale: "en",
      submit: async () => ({ success: true }),
      config: {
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
            create: { onCreate: () => ({ value: "new", label: "New" }) },
          },
        ],
      },
    } as never,
    attachTo: document.body,
    global: { stubs },
  });
  mounted.push(wrapper);
  await settle();
  await click(document.querySelector("[data-searchable-field]") as Element);
  const search = document.querySelector<HTMLInputElement>(
    ".yayaw-field-combobox-search"
  );
  await type(search as HTMLInputElement, "Glo");
  expect(document.querySelector("[data-create-option]")).toBeNull();
  answer([{ value: "globex", label: "Globex" }]);
  await settle();
  expect(document.querySelector("[data-create-option]")).not.toBeNull();
  expect(document.querySelector('[role="option"]')?.textContent).toContain(
    "Globex"
  );
});
