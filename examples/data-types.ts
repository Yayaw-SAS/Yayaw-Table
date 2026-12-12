/** Options created from a select cell: the host would persist them. */
const createDataTypeOption = (label: string) =>
  Promise.resolve({ label, value: label.trim().toLowerCase() });

/** Shared declaration used by the React and Vue data-type walkthroughs. */
export const dataTypeColumns = [
  { id: "text", header: "Text", type: "text" as const },
  {
    id: "notes",
    header: "Long text",
    type: "text" as const,
    // Long text opens a wide panel: the row keeps its height.
    inlineEdit: { enabled: true, editor: "textarea" as const },
  },
  { id: "string", header: "String", type: "string" as const },
  {
    id: "number",
    header: "Number",
    type: "number" as const,
    inlineEdit: {
      enabled: true,
      // Per-row right: the last row is locked.
      canEdit: (row: Record<string, unknown>) => row.locked !== true,
      validate: (value: unknown) =>
        typeof value === "number" && value > 1_000_000
          ? "Enter at most 1,000,000"
          : undefined,
    },
  },
  { id: "boolean", header: "Boolean", type: "boolean" as const },
  { id: "date", header: "Date", type: "date" as const },
  {
    id: "dateTime",
    header: "Date and time",
    type: "date" as const,
    withTime: true,
    timeZone: "Europe/Paris",
  },
  { id: "code", header: "Code", type: "code" as const },
  { id: "json", header: "JSON", type: "json" as const },
  { id: "url", header: "URL", type: "url" as const },
  { id: "image", header: "Image", type: "image" as const },
  ...(["select", "multiSelect", "tag"] as const).map((type) => ({
    id: `${type}Value`,
    header: type,
    type,
    ...(type === "select"
      ? { inlineEdit: { enabled: true, onCreateOption: createDataTypeOption } }
      : {}),
    ...(type === "multiSelect"
      ? { inlineEdit: { enabled: true, primary: true } }
      : {}),
    options: [
      { label: "Number one", value: 1 },
      { label: "String one", value: "1" },
      { label: "False", value: false },
      { label: "Unavailable", value: "locked", disabled: true },
    ],
  })),
  {
    id: "dynamic",
    header: "Dynamic value",
    type: "dynamicType" as const,
    typeKey: "kind",
  },
  { id: "custom", header: "Custom (read-only)", type: "custom" as const },
  { id: "actions", header: "Actions", type: "actions" as const },
];
export const dataTypeRow = {
  id: "types-1",
  text: "Standard text",
  notes:
    "A longer note that would not fit in the cell: it is edited in a wide panel.",
  string: "A string",
  number: -12.5,
  boolean: false,
  date: "2026-09-08",
  dateTime: "2026-09-08T07:30:00.000Z",
  code: "const active = false;",
  json: { active: false, labels: [1, "1"] },
  url: "https://example.com",
  image: "",
  selectValue: 1,
  multiSelectValue: [1, "1", false],
  tagValue: "1",
  kind: "number",
  dynamic: 0,
  custom: "Application-defined value",
};

/** Three rows, so paste and fill down have cells below; the last one is locked. */
export const dataTypeRows = [
  dataTypeRow,
  {
    ...dataTypeRow,
    id: "types-2",
    text: "Second row",
    string: "Another string",
    number: 42,
    boolean: true,
    selectValue: "1",
    multiSelectValue: [false],
  },
  {
    ...dataTypeRow,
    id: "types-3",
    text: "Locked number",
    number: 7,
    locked: true,
  },
];
