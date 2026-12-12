/**
 * Every field type in one table, shared by the React and Vue demos
 * (`?example=field-types`, `&locale=fr`) and `e2e/field-types.spec.ts`:
 * cells and inline editing, the record form (New, Edit) and bulk editing
 * all use the same declaration.
 */
import type { FieldTypeOptions } from "../src/components/ui/yayaw-table/utils/field-types/registry";

export const fieldTypesLocale = (search: string): string =>
  new URLSearchParams(search).get("locale") === "fr" ? "fr-FR" : "en-US";

const french = (locale: string) => locale.toLowerCase().startsWith("fr");

/** A small local picture: no network needed. */
const picture = (letter: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" rx="8" fill="currentColor" opacity="0.2"/><text x="20" y="26" font-size="16" text-anchor="middle">${letter}</text></svg>`
  )}`;

const readAsDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("Unreadable file"));
    reader.readAsDataURL(file);
  });

/** The host's upload action: pictures stay local, other files get a site path. */
const upload: NonNullable<FieldTypeOptions["upload"]> = async (file) => ({
  url: file.type.startsWith("image/")
    ? await readAsDataUrl(file)
    : `/files/${encodeURIComponent(file.name)}`,
  name: file.name,
});

/** The host's library: files already on the site. */
const library: NonNullable<FieldTypeOptions["library"]> = () =>
  Promise.resolve([
    { url: picture("A"), name: "logo-a.svg", type: "image/svg+xml" },
    { url: picture("B"), name: "logo-b.svg", type: "image/svg+xml" },
    {
      url: "/files/press-kit.pdf",
      name: "press-kit.pdf",
      type: "application/pdf",
    },
  ]);

const TITLE_FROM_PATH = /[-_]+/g;

/** The host's link reader: fills the outlet and the title from the address. */
const infer: NonNullable<FieldTypeOptions["infer"]> = (url) => {
  try {
    const address = new URL(url);
    const slug = address.pathname.split("/").filter(Boolean).at(-1) ?? "";
    return Promise.resolve({
      outlet: address.hostname.replace("www.", ""),
      title: slug.replace(TITLE_FROM_PATH, " ").trim() || undefined,
    });
  } catch {
    return Promise.resolve(undefined);
  }
};

const COUNTRIES = [
  { value: "FR", label: "France", flag: "FR", description: "EUR" },
  { value: "DE", label: "Germany", flag: "DE", description: "EUR" },
  { value: "GB", label: "United Kingdom", flag: "GB", description: "GBP" },
  { value: "US", label: "United States", flag: "US", description: "USD" },
  { value: "JP", label: "Japan", flag: "JP", description: "JPY" },
];

const LABELS = {
  en: {
    title: "Field types",
    name: "Name",
    fee: "Fee",
    budget: "Budget",
    discount: "Discount",
    weight: "Weight",
    unit: "Unit",
    callTime: "Call time",
    period: "Period",
    kickoff: "Kick-off",
    zone: "Time zone",
    color: "Color",
    attachment: "Attachment",
    logo: "Logo",
    brief: "Brief",
    template: "Mail template",
    outlets: "Outlets",
    extra: "Extra fields",
    countries: "Countries",
    source: "Source link",
    outlet: "Outlet",
    article: "Article title",
    recipient: "Recipient",
  },
  fr: {
    title: "Types de champs",
    name: "Nom",
    fee: "Honoraires",
    budget: "Budget",
    discount: "Remise",
    weight: "Poids",
    unit: "Unité",
    callTime: "Heure d’appel",
    period: "Période",
    kickoff: "Lancement",
    zone: "Fuseau horaire",
    color: "Couleur",
    attachment: "Pièce jointe",
    logo: "Logo",
    brief: "Brief",
    template: "Modèle de mail",
    outlets: "Médias",
    extra: "Champs libres",
    countries: "Pays",
    source: "Lien source",
    outlet: "Média",
    article: "Titre de l’article",
    recipient: "Destinataire",
  },
};

export const fieldTypeLabels = (locale: string) =>
  french(locale) ? LABELS.fr : LABELS.en;

/** The columns: each type declared once, with its options. */
export function fieldTypeColumns(locale: string) {
  const label = fieldTypeLabels(locale);
  return [
    { id: "name", header: label.name, type: "text" as const },
    {
      id: "fee",
      header: label.fee,
      type: "money" as const,
      typeOptions: { currencies: ["EUR", "USD", "GBP"], min: 0 },
    },
    {
      id: "budget",
      header: label.budget,
      type: "range" as const,
      typeOptions: { valueFormat: "number", min: 0 },
    },
    {
      id: "discount",
      header: label.discount,
      type: "priceOrPercent" as const,
      typeOptions: { currency: "EUR" },
    },
    {
      id: "unit",
      header: label.unit,
      type: "select" as const,
      options: ["kg", "g", "lb"].map((value) => ({ value, label: value })),
    },
    {
      id: "weight",
      header: label.weight,
      type: "measure" as const,
      typeOptions: { unitColumn: "unit" },
    },
    { id: "callTime", header: label.callTime, type: "time" as const },
    { id: "period", header: label.period, type: "dateRange" as const },
    {
      id: "kickoff",
      header: label.kickoff,
      type: "zonedDateTime" as const,
      typeOptions: { timeZone: "Europe/Paris" },
    },
    { id: "zone", header: label.zone, type: "timeZone" as const },
    { id: "color", header: label.color, type: "color" as const },
    {
      id: "attachment",
      header: label.attachment,
      type: "file" as const,
      typeOptions: {
        accept: ".pdf,image/*",
        maxSize: 2_000_000,
        multiple: true,
        maxFiles: 3,
        upload,
        library,
      },
    },
    {
      id: "logo",
      header: label.logo,
      type: "image" as const,
      typeOptions: { accept: "image/*", maxSize: 1_000_000, upload, library },
    },
    {
      id: "brief",
      header: label.brief,
      type: "richText" as const,
      typeOptions: { maxLength: 400 },
    },
    {
      id: "template",
      header: label.template,
      type: "templateText" as const,
      typeOptions: {
        variables: [
          { key: "recipient", label: label.recipient, sample: "Ada" },
          { key: "outlet", label: label.outlet, sample: "Daily News" },
        ],
      },
    },
    {
      id: "outlets",
      header: label.outlets,
      type: "pastedList" as const,
      typeOptions: { itemPattern: "url" as const, maxItems: 50 },
    },
    { id: "extra", header: label.extra, type: "keyValue" as const },
    {
      id: "countries",
      header: label.countries,
      type: "multiSelect" as const,
      options: COUNTRIES,
      typeOptions: { ordered: true, primary: true },
    },
    {
      id: "source",
      header: label.source,
      type: "url" as const,
      typeOptions: { infer },
    },
    { id: "outlet", header: label.outlet, type: "text" as const },
    { id: "title", header: label.article, type: "text" as const },
  ];
}

export const fieldTypeRows = (): Record<string, unknown>[] => [
  {
    id: "launch",
    name: "Launch",
    fee: { amount: 1200, currency: "EUR" },
    budget: { min: 5000, max: 8000 },
    discount: { kind: "percent", value: 10 },
    unit: "kg",
    weight: 12.5,
    callTime: "14:30",
    period: { start: "2027-03-01", end: "2027-03-10" },
    kickoff: { at: "2027-03-01T08:00:00.000Z", timeZone: "Europe/Paris" },
    zone: "Europe/Paris",
    color: "chart-1",
    attachment: [{ url: "/files/brief.pdf", name: "brief.pdf" }],
    logo: picture("L"),
    brief: "<p>Launch <strong>brief</strong></p>",
    template: "Hello {{recipient}}, here is our news for {{outlet}}.",
    outlets: ["https://news.test", "https://daily.test"],
    extra: { audience: 1200, embargo: true },
    countries: ["FR", "DE"],
    source: "https://news.test/launch-day",
    outlet: "news.test",
    title: "launch day",
  },
  {
    id: "tour",
    name: "Tour",
    fee: { amount: 900, currency: "USD" },
    budget: { min: 1000, max: 2500 },
    discount: { kind: "amount", value: 50 },
    unit: "lb",
    weight: 3,
    callTime: "09:00",
    period: { start: "2027-04-02", end: "2027-04-20" },
    kickoff: { at: "2027-04-02T13:00:00.000Z", timeZone: "America/New_York" },
    zone: "America/New_York",
    color: "#336699",
    attachment: null,
    logo: "",
    brief: "",
    template: "",
    outlets: null,
    extra: null,
    countries: ["US"],
    source: "",
    outlet: "",
    title: "",
  },
];

/** The host's actions, in memory. */
export function createFieldTypeActions(
  onChange: (rows: Record<string, unknown>[]) => void = () => undefined
) {
  let records = fieldTypeRows();
  const publish = () => onChange(records.map((row) => ({ ...row })));
  return {
    list: () =>
      Promise.resolve({
        data: records.map((row) => ({ ...row })),
        meta: { pageCount: 1, totalCount: records.length },
      }),
    create: (values: Record<string, unknown>) => {
      records = [...records, { ...values, id: `row-${records.length + 1}` }];
      publish();
      return Promise.resolve({ success: true });
    },
    update: (id: string, values: Record<string, unknown>) => {
      records = records.map((row) =>
        row.id === String(id) ? { ...row, ...values } : row
      );
      publish();
      return Promise.resolve({ success: true });
    },
    bulkUpdate: (ids: string[], values: Record<string, unknown>) => {
      const selected = new Set(ids.map(String));
      records = records.map((row) =>
        selected.has(String(row.id)) ? { ...row, ...values } : row
      );
      publish();
      return Promise.resolve({ success: true });
    },
    delete: (id: string) => {
      records = records.filter((row) => row.id !== String(id));
      publish();
      return Promise.resolve({ success: true });
    },
  };
}

export const fieldTypeTableOptions = {
  syncUrl: false,
  allowInlineEdit: true,
  inlineEdit: { enabled: true },
  allowCreate: true,
  allowEdit: true,
  enableAdvancedFilters: true,
  defaultDisplayMode: "table" as const,
  displayModes: ["table" as const],
};

/** The record form: the same declaration, so bulk editing offers each field. */
export function fieldTypesForm(locale: string) {
  return {
    id: "field-types",
    submitMode: "patch" as const,
    fields: fieldTypeColumns(locale).map((column) => ({
      name: column.id,
      label: column.header,
      type: column.type,
      options: "options" in column ? column.options : undefined,
      typeOptions: "typeOptions" in column ? column.typeOptions : undefined,
      required: column.id === "name",
    })),
  };
}
