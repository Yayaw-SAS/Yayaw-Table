import type { FormRule } from "../src/components/ui/yayaw-table/utils/form-conditions";
import { recordMediaSearch, recordTagSearch } from "./record-option-search";

/** Shared records and column contracts keep the two interactive examples comparable. */
export const presentationRows = [
  {
    id: "one",
    mediaKind: "video",
    mediaUrl:
      "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
    mimeType: "video/mp4",
    name: "Workspace Pro",
    category: "Software",
    status: "Active",
    price: 49,
    active: true,
    createdAt: "2026-09-01",
    description: "A shared workspace for product teams.",
    tags: ["featured"],
    media: 102,
    video:
      "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
  },
  {
    id: "two",
    mediaKind: "image",
    mediaUrl: "https://picsum.photos/seed/yayaw-gallery-two/900/600",
    mimeType: "image/jpeg",
    name: "Studio Display",
    category: "Hardware",
    status: "Draft",
    price: 399,
    active: false,
    createdAt: "2026-09-08",
    description: "A display for the design studio.",
  },
  {
    id: "three",
    mediaKind: "image",
    mediaUrl: "https://picsum.photos/seed/yayaw-gallery-three/600/900",
    mimeType: "image/jpeg",
    name: "Team Support",
    category: "Service",
    status: "Active",
    price: 99,
    active: true,
    createdAt: "2026-09-12",
    description: "Dedicated support for your team.",
  },
];
const softwareIcon =
  "data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20viewBox='0%200%2016%2016'%3E%3Cpath%20d='M6%204L2%208l4%204%201-1-3-3%203-3zm4%200L9%205l3%203-3%203%201%201%204-4z'/%3E%3C/svg%3E";

export const presentationColumns = [
  { id: "name", header: "Name", type: "text" as const },
  {
    id: "category",
    header: "Category",
    type: "select" as const,
    displayVariant: "tag" as const,
    inlineEdit: true,
    options: ["Software", "Hardware", "Service"].map((value) => ({
      value,
      label: value,
      iconUrl: value === "Software" ? softwareIcon : undefined,
    })),
  },
  {
    id: "status",
    header: "Status",
    type: "select" as const,
    displayVariant: "tag" as const,
    options: ["Active", "Draft", "Archived"].map((value) => ({
      value,
      label: value,
    })),
  },
  { id: "price", header: "Price", type: "number" as const },
  { id: "active", header: "Available", type: "boolean" as const },
  { id: "createdAt", header: "Created", type: "date" as const },
  { id: "description", header: "Description", type: "text" as const },
];

export const recordOptionColumns = presentationColumns.map((column) =>
  column.id === "name"
    ? {
        ...column,
        subtitleColumn: "status",
        subtitleTone: (row: Record<string, unknown>) =>
          row.status === "Draft" ? ("warning" as const) : undefined,
      }
    : column
);

export const recordOptionViews = [
  {
    id: "table-count",
    name: "Table counts",
    count: 0,
    config: { displayMode: "table" as const },
  },
  {
    id: "list-count",
    name: "List counts",
    count: () => Promise.resolve(3),
    config: { displayMode: "list" as const },
  },
  {
    id: "gallery-count",
    name: "Gallery counts",
    count: () => Promise.reject(new Error("Count unavailable")),
    config: { displayMode: "gallery" as const },
  },
].map((view) => ({
  ...view,
  createdById: "demo",
  tableId: "record-presentation",
}));

const rule = (id: string, when: FormRule["when"], then: FormRule["then"]) => ({
  id,
  when,
  then,
});

/**
 * One declarative condition, shared with the Form view's engine: hardware
 * products need a description. In a bulk edit of mixed categories the
 * condition is treated as not met, with a note.
 */
export const presentationRules: FormRule[] = [
  rule(
    "hardware-description",
    {
      join: "and",
      items: [{ fieldId: "category", operator: "is", value: "Hardware" }],
    },
    { action: "require", fieldIds: ["description"] }
  ),
];

const presentationCountries = [
  "Austria",
  "Belgium",
  "Canada",
  "Denmark",
  "France",
  "Germany",
  "Italy",
  "Japan",
  "Netherlands",
  "Spain",
  "Sweden",
  "Switzerland",
  "United Kingdom",
  "United States",
].map((label) => ({ label, value: label }));

/** Explicit catalogue contract also enables Vue's field-based bulk editor. */
export const presentationForm = {
  id: "record-presentation",
  submitMode: "patch" as const,
  rules: presentationRules,
  fields: [
    ...presentationColumns.map((column) => ({
      name: column.id,
      label: column.header,
      type: column.type === "boolean" ? ("switch" as const) : column.type,
      options: column.options,
      // A unique name never takes one value on several rows: bulk edit leaves it out.
      ...(column.id === "name" ? { unique: true } : {}),
      // Prices change by a set value or a percentage of each row's own price.
      ...(column.id === "price"
        ? {
            bulk: {
              ops: ["replace", "increaseBy", "increasePercent"] as const,
            },
          }
        : {}),
    })),
    // Long lists: a button opening a list that filters as you type.
    {
      name: "origin",
      label: "Origin",
      type: "select" as const,
      searchable: true,
      options: presentationCountries,
    },
    {
      name: "markets",
      label: "Markets",
      type: "multiSelect" as const,
      searchable: true,
      options: presentationCountries,
    },
    // More than 200 options: searched without `searchable`, its first 100 matches drawn.
    {
      name: "supplier",
      label: "Supplier",
      type: "select" as const,
      options: Array.from({ length: 500 }, (_, index) => {
        const label = `Supplier ${String(index + 1).padStart(3, "0")}`;
        return { label, value: label };
      }),
    },
    // Remote catalogues use the same list without needing `searchable`.
    {
      name: "tags",
      label: "Tag",
      type: "multiSelect" as const,
      ...recordTagSearch,
    },
    {
      name: "media",
      label: "Media",
      type: "select" as const,
      ...recordMediaSearch,
    },
  ],
};

/** The same read-only media field is rendered by both framework examples. */
export const presentationDetails = {
  title: (row: Record<string, unknown>) => String(row.name),
  description: () => "Product details",
  // Status is shown and edited under the title.
  keyFields: ["status"],
  updatedAt: (row: Record<string, unknown>) => String(row.createdAt),
  sections: [
    {
      id: "product",
      title: "Product",
      fields: [
        ...presentationColumns.map((column) => ({
          id: column.id,
          label: column.header,
          type: column.type,
          options: column.options,
        })),
        {
          id: "video",
          label: "Product video",
          type: "video" as const,
          hidden: (row: Record<string, unknown>) => !row.video,
        },
      ],
    },
  ],
};

/** Gallery and record consultation share the same media source. */
export const presentationGallery = {
  titleColumn: "name",
  cardColumnIds: ["category", "status", "price"],
  imageColumn: "mediaUrl",
  imageFit: "cover" as const,
  previewSize: "medium" as const,
  media: {
    enabled: true,
    urlColumn: "mediaUrl",
    typeColumn: "mediaKind",
    mimeTypeColumn: "mimeType",
    hoverPreview: true,
  },
};

/** The appearance demo uses the same labels and colors in React and Vue. */
export const presentationActionAppearance = {
  defaultDisplayMode: "table",
  deleteConfirmation: {
    type: "typed",
    match: "text",
    bulkMatch: "text",
    text: "ARCHIVE",
  },
  rowActionAppearance: {
    edit: { label: "Update product" },
    delete: {
      label: "Archive product",
      color: "#2563eb",
      confirmTitle: "Archive this product?",
      confirmLabel: "Confirm archive",
    },
  },
  bulkActionAppearance: {
    delete: {
      label: "Archive selection",
      color: "#7c3aed",
      confirmTitle: "Archive selected products?",
      confirmLabel: "Confirm bulk archive",
    },
  },
} as const;

/** Bulk edit settings: confirm above 50 rows, undo for 10 seconds. */
export const presentationBulkEdit = { confirmAbove: 50, undo: true };

type PresentationRow = Record<string, unknown>;

/**
 * A bulk action with parameters and a precheck: archived and draft products
 * are listed as blocked with their reason, the others receive the message.
 */
export const presentationReminder = {
  id: "remind",
  label: "Send a reminder",
  check: (row: PresentationRow) => {
    if (row.status === "Archived") {
      return "Archived product";
    }
    return row.status === "Draft" ? "Draft: not published yet" : undefined;
  },
  params: {
    title: "Send a reminder",
    description: "Each ready product's team receives this message.",
    fields: [
      {
        name: "message",
        label: "Message",
        type: "text" as const,
        required: true,
      },
    ],
    defaultValues: { message: "Your renewal is due." },
  },
};

/** Row actions: one asks for a confirmation, the other for a parameter. */
export const presentationRowActions = {
  draft: {
    label: "Move to draft",
    confirm: {
      title: "Move this product to draft?",
      description: "It leaves the catalogue until you publish it again.",
      confirmLabel: "Move to draft",
    },
  },
  price: {
    label: "Change price",
    params: {
      title: "Change the price",
      submitLabel: "Save price",
      fields: [
        {
          name: "price",
          label: "Price",
          type: "number" as const,
          required: true,
        },
      ],
      defaultValues: (row: PresentationRow) => ({ price: row.price }),
    },
  },
};
