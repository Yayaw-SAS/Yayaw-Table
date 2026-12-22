import type { RecordDetailsConfig } from "../src/components/ui/yayaw-table/utils/record-details";

/** The record page example (`?example=record-page`), shared by React and Vue. */
export const recordPageRow = {
  id: "contact-1",
  name: "Ada Lovelace",
  company: "Analytical Engines",
  companyUrl: "#analytical-engines",
  city: "London",
  country: "United Kingdom",
  notes: "",
  code: "C-001",
};

export const recordPageDetails: RecordDetailsConfig = {
  presentation: "inline",
  title: (row) => String(row.name),
  sections: [
    {
      id: "identity",
      title: "Identity",
      fields: [
        { id: "name", label: "Name" },
        { id: "company", label: "Company" },
        { id: "code", label: "Code" },
      ],
    },
    {
      id: "place",
      title: "Place",
      fields: [
        { id: "city", label: "City" },
        { id: "country", label: "Country" },
        { id: "notes", label: "Notes", type: "textarea" },
      ],
    },
  ],
};

/** The same record in a page that has its title and its ⋯ menu (`?example=record-page-header`), its sections in two columns. */
export const recordInPageDetails: RecordDetailsConfig = {
  ...recordPageDetails,
  header: "page",
  keyFields: ["company", "code"],
  sections: recordPageDetails.sections?.map((section) =>
    section.id === "place" ? { ...section, column: "aside" } : section
  ),
};

const COUNTRIES: Record<string, string> = {
  London: "United Kingdom",
  Paris: "France",
};

export const recordPageForm = {
  id: "contacts",
  fields: [
    { name: "name", label: "Name", type: "text" as const, required: true },
    { name: "company", label: "Company", type: "text" as const },
    { name: "code", label: "Code", type: "text" as const, readOnly: true },
    {
      name: "city",
      label: "City",
      type: "text" as const,
      afterChange: (value: unknown) =>
        COUNTRIES[String(value)]
          ? { country: COUNTRIES[String(value)] }
          : undefined,
    },
    { name: "country", label: "Country", type: "text" as const },
    { name: "notes", label: "Notes", type: "textarea" as const },
  ],
  sections: [
    { id: "identity", title: "Identity", fields: ["name", "company", "code"] },
    {
      id: "place",
      title: "Place",
      description: "A known city fills its country.",
      collapsible: true,
      defaultOpen: false,
      fields: ["city", "country", "notes"],
    },
  ],
};

/** The host refuses one name, to show an error where the value is edited. */
export const saveRecordPage = (
  patch: Record<string, unknown>
): { success: boolean; error?: string } =>
  patch.name === "Refused"
    ? { success: false, error: "This name is not accepted." }
    : { success: true };
