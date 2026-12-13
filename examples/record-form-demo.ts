/**
 * Shared settings of the record form example (`?example=record-form`): the
 * React and Vue pages type them with their own `FormConfig`, so both editions
 * draw the same form.
 */

export interface DemoOption {
  label: string;
  value: string;
}

const COUNTRY_OPTIONS: DemoOption[] = [
  { value: "be", label: "Belgium" },
  { value: "ca", label: "Canada" },
  { value: "de", label: "Germany" },
  { value: "es", label: "Spain" },
  { value: "fr", label: "France" },
  { value: "it", label: "Italy" },
  { value: "jp", label: "Japan" },
  { value: "nl", label: "Netherlands" },
  { value: "ch", label: "Switzerland" },
  { value: "gb", label: "United Kingdom" },
];

const companies: DemoOption[] = [
  { value: "northwind", label: "Northwind Traders" },
  { value: "globex", label: "Globex" },
  { value: "initech", label: "Initech" },
];

const DIACRITICS = /\p{Diacritic}/gu;
const fold = (text: string) =>
  text.normalize("NFD").replace(DIACRITICS, "").toLowerCase().trim();

const toSlug = (text: string) =>
  fold(text).replaceAll(" ", "-") || `company-${companies.length + 1}`;

/** Records whose name shares a word with the typed text. */
export function similarCompanies(label: string): DemoOption[] {
  const words = fold(label)
    .split(" ")
    .filter((word) => word.length > 2);
  return companies.filter((company) =>
    words.some((word) => fold(company.label).includes(word))
  );
}

/** The host's server creates the record and answers with its option. */
export function createCompany(label: string): DemoOption {
  const option = { value: toSlug(label), label: label.trim() };
  companies.push(option);
  return option;
}

export const companyOptions = (): DemoOption[] => [...companies];

interface DemoLine {
  label?: unknown;
  price?: unknown;
  quantity?: unknown;
}

/** Sum of quantity × price over the order lines. */
export function linesTotal(values: Record<string, unknown>): number {
  const lines = Array.isArray(values.lines) ? (values.lines as DemoLine[]) : [];
  let total = 0;
  for (const line of lines) {
    total += (Number(line.quantity) || 0) * (Number(line.price) || 0);
  }
  return Math.round(total * 100) / 100;
}

/** Fields that do not depend on the edition (callbacks are plain functions). */
export const recordFormDemoFields = [
  {
    name: "name",
    label: "Project name",
    type: "text" as const,
    required: true,
    section: "Project",
    description: "Shown to the whole team.",
  },
  {
    name: "kind",
    label: "Kind",
    type: "select" as const,
    control: "segmented" as const,
    section: "Project",
    options: [
      { value: "build", label: "Build" },
      { value: "audit", label: "Audit" },
      { value: "other", label: "Other" },
    ],
    followUp: {
      when: "other",
      field: {
        name: "kindDetail",
        label: "Which kind?",
        type: "text" as const,
      },
    },
  },
  {
    name: "priority",
    label: "Priority",
    type: "select" as const,
    control: "cards" as const,
    section: "Project",
    options: [
      { value: "low", label: "Low", description: "When the team is free" },
      { value: "normal", label: "Normal", description: "Within the month" },
      { value: "high", label: "High", description: "This week" },
    ],
  },
  {
    name: "tags",
    label: "Tags",
    type: "multiSelect" as const,
    section: "Project",
    options: [
      { value: "web", label: "Web" },
      { value: "mobile", label: "Mobile" },
      { value: "data", label: "Data" },
    ],
  },
  {
    name: "start",
    label: "Start date",
    type: "date" as const,
    section: "Project",
    dateShortcuts: true,
  },
  {
    name: "email",
    label: "Contact email",
    type: "text" as const,
    section: "Client",
  },
  {
    name: "country",
    label: "Country",
    type: "select" as const,
    section: "Client",
    options: COUNTRY_OPTIONS,
  },
  {
    name: "lines",
    label: "Order lines",
    type: "collection" as const,
    section: "Order",
    width: "full" as const,
    itemLabel: "line",
    itemFields: [
      { name: "label", label: "Item", type: "text" as const },
      { name: "quantity", label: "Quantity", type: "number" as const },
      { name: "price", label: "Unit price", type: "number" as const },
      { name: "primary", label: "Main", type: "checkbox" as const },
    ],
    totals: { quantity: "sum" as const },
    primaryKey: "primary",
    templates: [
      {
        id: "starter",
        label: "Starter pack",
        items: [
          { label: "Setup", quantity: 1, price: 500 },
          { label: "Training", quantity: 2, price: 250 },
        ],
      },
    ],
  },
  {
    name: "total",
    label: "Order total",
    type: "number" as const,
    section: "Order",
    readOnly: true,
    compute: linesTotal,
  },
];

/** The wizard variant (`&steps=1`): one step per section. */
export const recordFormDemoSteps = [
  { id: "project", title: "Project", sections: ["Project"] },
  { id: "client", title: "Client", sections: ["Client"] },
  { id: "order", title: "Order", sections: ["Order"] },
];

/** The record the edit variant (`&mode=edit`) starts from. */
export const recordFormDemoRecord = {
  name: "Website refresh",
  kind: "build",
  priority: "normal",
  tags: ["web"],
  company: "globex",
  email: "team@example.com",
  country: "fr",
  lines: [{ label: "Design", quantity: 3, price: 400, primary: true }],
};

/** The example's options, from the page's search parameters. */
export function recordFormDemoParams(search: string) {
  const params = new URLSearchParams(search);
  return {
    edit: params.get("mode") === "edit",
    locale: params.get("lang") ?? "en",
    steps: params.get("steps") === "1",
    denied: params.get("create") === "denied",
  };
}
