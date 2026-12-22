/**
 * The record form's experience, shared by both editions: layout (sections,
 * widths on a 6-column grid, section navigation, collapsing, density),
 * required markers, when errors show and how they are summarized, drafts,
 * the footer, save modes (explicit, automatic, immediate) and the locked
 * state of an uncertain save, steps, follow-up fields, computed values,
 * prefill after a choice, sub-objects saved apart, the choice controls
 * (select, combobox, segmented, cards), date shortcuts, option presets,
 * collections (totals, uniqueness, templates, primary item) and creation
 * from a search.
 *
 * Everything here is framework-agnostic: React (`FormBuilder`,
 * `CatalogueForm`, `RecordForm`) and Vue (`CatalogueForm.vue`,
 * `DynamicField.vue`, `RecordForm.vue`) render it; the shared suite
 * `tests/form-experience-suite.ts` runs against both copies.
 */

// Labels ---------------------------------------------------------------------

const FORM_UX_LABELS = {
  "formUx.other": { en: "Other", fr: "Autres" },
  "formUx.sections": { en: "Sections", fr: "Sections" },
  "formUx.sectionErrors": {
    en: "{count} error(s)",
    fr: "{count} erreur(s)",
  },
  "formUx.optional": { en: "optional", fr: "facultatif" },
  "formUx.requiredMark": { en: "required", fr: "obligatoire" },
  "formUx.errorSummary": {
    en: "Check {count} field(s) before saving",
    fr: "Vérifiez {count} champ(s) avant d’enregistrer",
  },
  "formUx.emptyForm": {
    en: "Fill in at least one field",
    fr: "Remplissez au moins un champ",
  },
  "formUx.discardTitle": {
    en: "Discard your changes?",
    fr: "Abandonner vos modifications ?",
  },
  "formUx.discardBody": {
    en: "What you typed will be lost.",
    fr: "Ce que vous avez saisi sera perdu.",
  },
  "formUx.discard": { en: "Discard", fr: "Abandonner" },
  "formUx.keepEditing": { en: "Keep editing", fr: "Continuer" },
  "formUx.draftRestored": {
    en: "Draft restored from {time}",
    fr: "Brouillon restauré ({time})",
  },
  "formUx.draftDiscard": {
    en: "Discard the draft",
    fr: "Supprimer le brouillon",
  },
  "formUx.statusNew": { en: "New record", fr: "Nouvelle fiche" },
  "formUx.statusUnchanged": { en: "No changes", fr: "Aucune modification" },
  "formUx.statusChanged": {
    en: "{count} change(s) not saved",
    fr: "{count} modification(s) non enregistrée(s)",
  },
  "formUx.statusSaving": { en: "Saving…", fr: "Enregistrement…" },
  "formUx.statusSaved": { en: "Saved", fr: "Enregistré" },
  "formUx.statusPending": {
    en: "Changes will be saved",
    fr: "Les modifications vont être enregistrées",
  },
  "formUx.statusError": {
    en: "Not saved",
    fr: "Non enregistré",
  },
  "formUx.uncertainTitle": {
    en: "We do not know whether this was saved",
    fr: "Nous ne savons pas si l’enregistrement a abouti",
  },
  "formUx.uncertainBody": {
    en: "The connection was lost before the answer. Check the record before sending it again.",
    fr: "La connexion a été perdue avant la réponse. Vérifiez la fiche avant de la renvoyer.",
  },
  "formUx.uncertainCheck": { en: "Check the record", fr: "Vérifier la fiche" },
  "formUx.uncertainUnlock": {
    en: "It was not saved: edit again",
    fr: "Ce n’est pas enregistré : reprendre",
  },
  "formUx.create": { en: "Create", fr: "Créer" },
  "formUx.save": { en: "Save", fr: "Enregistrer" },
  "formUx.close": { en: "Close", fr: "Fermer" },
  "formUx.cancel": { en: "Cancel", fr: "Annuler" },
  "formUx.createAnother": {
    en: "Continue with another record",
    fr: "Enchaîner une autre fiche",
  },
  "formUx.createAnotherHint": {
    en: "After saving, an empty record opens for the next one.",
    fr: "Après la création, une fiche vide s’ouvre pour saisir la suivante.",
  },
  "formUx.revert": { en: "Revert", fr: "Rétablir" },
  "formUx.revertField": {
    en: "Revert {label}",
    fr: "Rétablir {label}",
  },
  "formUx.changed": { en: "Changed", fr: "Modifié" },
  "formUx.next": { en: "Next", fr: "Suivant" },
  "formUx.previous": { en: "Previous", fr: "Précédent" },
  "formUx.stepOf": {
    en: "Step {current} of {total}",
    fr: "Étape {current} sur {total}",
  },
  "formUx.readOnly": { en: "Read only", fr: "Lecture seule" },
  "formUx.computed": { en: "Calculated", fr: "Calculé" },
  "formUx.prefilled": {
    en: "Filled from {label}",
    fr: "Rempli d’après {label}",
  },
  "formUx.searchHint": {
    en: "Type {count} characters to search",
    fr: "Tapez {count} caractères pour rechercher",
  },
  "formUx.today": { en: "Today", fr: "Aujourd’hui" },
  "formUx.plus7": { en: "+7 days", fr: "+7 j" },
  "formUx.endOfMonth": { en: "End of month", fr: "Fin de mois" },
  "formUx.createOption": {
    en: "+ Create “{label}”",
    fr: "+ Créer « {label} »",
  },
  "formUx.similar": {
    en: "Already exists?",
    fr: "Déjà existant ?",
  },
  "formUx.createDenied": {
    en: "You cannot create one: ask a manager",
    fr: "Vous ne pouvez pas en créer : demandez à un responsable",
  },
  "formUx.createTitle": { en: "New {label}", fr: "Nouveau : {label}" },
  "formUx.backTo": { en: "Back to {label}", fr: "Retour à {label}" },
  "formUx.allFields": { en: "All fields", fr: "Tous les champs" },
  "formUx.quickFields": { en: "Main fields", fr: "Champs principaux" },
  "formUx.created": {
    en: "“{label}” created",
    fr: "« {label} » créé",
  },
  "formUx.undo": { en: "Undo", fr: "Annuler" },
  "formUx.browse": { en: "Browse", fr: "Parcourir" },
  "formUx.linkedEmpty": { en: "No linked record", fr: "Aucune fiche liée" },
  "formUx.linkedCount": {
    en: "{count} linked record(s)",
    fr: "{count} fiche(s) liée(s)",
  },
  "formUx.remove": { en: "Remove {label}", fr: "Retirer {label}" },
  "formUx.done": { en: "Done", fr: "Terminé" },
  "formUx.total": { en: "Total", fr: "Total" },
  "formUx.duplicate": {
    en: "Already in the list",
    fr: "Déjà dans la liste",
  },
  "formUx.primary": { en: "Primary", fr: "Principal" },
  "formUx.makePrimary": {
    en: "Make {label} primary",
    fr: "Définir {label} comme principal",
  },
  "formUx.fromTemplate": {
    en: "Fill from a template",
    fr: "Remplir d’après un modèle",
  },
  "formUx.drag": { en: "Drag to reorder", fr: "Glisser pour réordonner" },
  "formUx.moveUp": { en: "Move up", fr: "Monter" },
  "formUx.moveDown": { en: "Move down", fr: "Descendre" },
  "formUx.addRow": { en: "Add a row", fr: "Ajouter une ligne" },
  "formUx.deleteRow": {
    en: "Delete row {index}",
    fr: "Supprimer la ligne {index}",
  },
  "formUx.emptyJson": { en: "Empty", fr: "Vide" },
} as const;

export type FormUxLabelKey = keyof typeof FORM_UX_LABELS;

type Translate = (key: string, fallback: string) => string;

const FORM_UX_PARAM = /\{(\w+)\}/g;

const french = (locale: string | undefined) =>
  (locale ?? "en").toLowerCase().startsWith("fr");

/**
 * A form label in the table's language (English or French), overridable by
 * the host's translation of the same key (`formUx.discard`…).
 */
export function formUxLabel(
  key: FormUxLabelKey,
  locale?: string,
  translate?: Translate,
  params: Record<string, number | string | undefined> = {}
): string {
  const entry = FORM_UX_LABELS[key];
  const fallback = french(locale) ? entry.fr : entry.en;
  const translated = translate?.(key, fallback);
  const template =
    typeof translated === "string" && translated && translated !== key
      ? translated
      : fallback;
  return template.replace(FORM_UX_PARAM, (match, name: string) =>
    params[name] === undefined ? match : String(params[name])
  );
}

// Layout ---------------------------------------------------------------------

/** Width of a field on the form's 6-column grid. */
export type FormFieldWidth = "sm" | "md" | "full";

/** Columns of the form grid; below `FORM_SINGLE_COLUMN_PX` it is one column. */
export const FORM_GRID_COLUMNS = 6;
export const FORM_SINGLE_COLUMN_PX = 520;

const FULL_WIDTH_TYPES = new Set([
  "textarea",
  "json",
  "collection",
  "tablePicker",
  "location",
  "multiSelect",
  "custom",
  "url",
  "radio",
]);
const SMALL_WIDTH_TYPES = new Set([
  "number",
  "date",
  "switch",
  "checkbox",
  "select",
]);

/** The default width of a field type: long editors full, short values small. */
export function defaultFieldWidth(type: string): FormFieldWidth {
  if (FULL_WIDTH_TYPES.has(type)) {
    return "full";
  }
  return SMALL_WIDTH_TYPES.has(type) ? "sm" : "md";
}

const SPANS: Record<FormFieldWidth, number> = { sm: 2, md: 3, full: 6 };

/** Grid columns a field spans (out of 6). */
export function fieldGridSpan(
  field: { type: string; width?: FormFieldWidth },
  sectionColumns?: number
): number {
  if (field.width) {
    return SPANS[field.width];
  }
  // A legacy `columns` section lays its fields out in equal columns.
  if (sectionColumns && sectionColumns > 1) {
    return FORM_GRID_COLUMNS / sectionColumns;
  }
  return SPANS[defaultFieldWidth(field.type)];
}

export type FormSectionNav = "auto" | "tabs" | false;

/** Navigation between sections: sticky anchors from 3 sections, tabs on request. */
export function resolveSectionNav(
  mode: FormSectionNav | undefined,
  sectionCount: number
): "anchors" | "none" | "tabs" {
  if (mode === false || sectionCount < 2) {
    return "none";
  }
  if (mode === "tabs") {
    return "tabs";
  }
  return sectionCount >= 3 ? "anchors" : "none";
}

export type FormDensity = "compact" | "default" | "comfortable";

/** The `--form-gap` token of a density. */
export function formDensityGap(density: FormDensity | undefined): string {
  if (density === "compact") {
    return "0.75rem";
  }
  return density === "comfortable" ? "1.5rem" : "1rem";
}

export interface FormSectionShape {
  id: string;
  title?: string;
  titleKey?: string;
  description?: string;
  descriptionKey?: string;
  fields: string[];
  columns?: 1 | 2 | 3;
  /** The section can be folded; its title becomes a button. */
  collapsible?: boolean;
  /** `"auto"`: open when it holds a required field or an error, or comes first. */
  defaultOpen?: boolean | "auto";
}

export const UNTITLED_SECTION_ID = "__ungrouped";

/**
 * Sections titled by default: declared sections first; without any, fields
 * are grouped by their `section` (deduced from the column's `group`), in the
 * order they first appear. Fields left over go to an "Other" section only
 * when other sections are titled.
 */
export function deriveFormSections(
  fields: readonly { name: string; section?: string }[],
  sections: readonly FormSectionShape[] | undefined,
  otherTitle: string
): FormSectionShape[] {
  if (sections?.length) {
    return sections.map((section) => ({ ...section }));
  }
  const groups = new Map<string, string[]>();
  const loose: string[] = [];
  for (const field of fields) {
    if (field.section) {
      const names = groups.get(field.section) ?? [];
      names.push(field.name);
      groups.set(field.section, names);
    } else {
      loose.push(field.name);
    }
  }
  if (!groups.size) {
    return [{ id: UNTITLED_SECTION_ID, fields: loose }];
  }
  const derived: FormSectionShape[] = [...groups].map(([title, names]) => ({
    id: `section-${slug(title)}`,
    title,
    fields: names,
  }));
  if (loose.length) {
    derived.push({ id: UNTITLED_SECTION_ID, title: otherTitle, fields: loose });
  }
  return derived;
}

const SLUG_SEPARATORS = /[^a-z0-9]+/g;
const SLUG_EDGES = /^-|-$/g;

function slug(text: string): string {
  return foldText(text).replace(SLUG_SEPARATORS, "-").replace(SLUG_EDGES, "");
}

/** Errors of a section (its fields and their nested paths). */
export function sectionErrorCount(
  section: { fields: readonly string[] },
  errors: Readonly<Record<string, string>>
): number {
  const names = new Set(section.fields);
  return Object.keys(errors).filter((path) => names.has(rootOf(path))).length;
}

/** Whether a section starts open. */
export function sectionStartsOpen(
  section: FormSectionShape,
  input: {
    index: number;
    errors: Readonly<Record<string, string>>;
    required: ReadonlySet<string>;
  }
): boolean {
  if (!section.collapsible) {
    return true;
  }
  if (typeof section.defaultOpen === "boolean") {
    return section.defaultOpen || sectionErrorCount(section, input.errors) > 0;
  }
  return (
    input.index === 0 ||
    sectionErrorCount(section, input.errors) > 0 ||
    section.fields.some((name) => input.required.has(name))
  );
}

// Required markers -------------------------------------------------------------

export type FormRequiredMarker = "auto" | "required" | "optional";

/**
 * Which fields carry a marker. `required` marks required fields (an asterisk),
 * `optional` marks the others ("optional"); `auto` marks the smaller group.
 * Required by a rule counts as soon as the rule matches.
 */
export function requiredMarkers(
  names: readonly string[],
  required: ReadonlySet<string>,
  mode: FormRequiredMarker = "auto"
): Record<string, "optional" | "required"> {
  const requiredCount = names.filter((name) => required.has(name)).length;
  const markOptional =
    mode === "optional" ||
    (mode === "auto" && requiredCount > names.length / 2);
  const markers: Record<string, "optional" | "required"> = {};
  for (const name of names) {
    if (markOptional && !required.has(name)) {
      markers[name] = "optional";
    } else if (!markOptional && required.has(name)) {
      markers[name] = "required";
    }
  }
  return markers;
}

/** Hints of matching rules (`rule.hint`), by the fields they act on. */
export function ruleHints(
  rules: readonly {
    id: string;
    hint?: string;
    then: { fieldIds?: readonly string[] };
  }[],
  matched: ReadonlySet<string>
): Record<string, string> {
  const hints: Record<string, string> = {};
  for (const rule of rules) {
    if (!(rule.hint && matched.has(rule.id))) {
      continue;
    }
    for (const field of rule.then.fieldIds ?? []) {
      hints[field] = hints[field]
        ? `${hints[field]} · ${rule.hint}`
        : rule.hint;
    }
  }
  return hints;
}

// Errors -----------------------------------------------------------------------

export type FormValidateOn = "touched" | "change" | "submit";

/** Whether a field's error shows: after it was left (`touched`), as soon as it changes, or after a save attempt. */
export function fieldErrorVisible(input: {
  validateOn?: FormValidateOn;
  touched?: boolean;
  dirty?: boolean;
  submitted?: boolean;
}): boolean {
  if (input.submitted) {
    return true;
  }
  switch (input.validateOn ?? "touched") {
    case "change":
      return Boolean(input.dirty || input.touched);
    case "submit":
      return false;
    default:
      return Boolean(input.touched);
  }
}

const rootOf = (path: string) => path.split(".")[0] ?? path;

export interface FormErrorSummaryItem {
  /** The error's path (`name`, `lines.0.quantity`). */
  path: string;
  /** The top field it belongs to. */
  name: string;
  label: string;
  message: string;
  /** The link's text: the message when it already names the field. */
  link: string;
  /** What follows the link (`: message`), empty when the link says it all. */
  rest: string;
}

/**
 * The errors to show, each once: one item per field path in the order of the
 * form, and a form-level message only when it says something the fields do
 * not (the joined field messages are dropped).
 */
export function formErrorSummary(
  errors: Readonly<Record<string, string>>,
  fields: readonly { name: string; label: string }[]
): { items: FormErrorSummaryItem[]; formError?: string } {
  const order = new Map(fields.map((field, index) => [field.name, index]));
  const labels = new Map(fields.map((field) => [field.name, field.label]));
  const items = Object.entries(errors)
    .filter(([path]) => path !== "form")
    .map(([path, message]) => {
      const label = labels.get(rootOf(path)) ?? rootOf(path);
      // "Name is required" already names the field: no "Name: Name is…".
      const named = Boolean(label) && message.startsWith(label);
      return {
        path,
        name: rootOf(path),
        label,
        message,
        link: named ? message : label,
        rest: named ? "" : `: ${message}`,
      };
    })
    .sort(
      (left, right) =>
        (order.get(left.name) ?? Number.MAX_SAFE_INTEGER) -
        (order.get(right.name) ?? Number.MAX_SAFE_INTEGER)
    );
  const form = errors.form;
  const joined = items.map((item) => item.message).join("; ");
  const repeats =
    !form ||
    form === joined ||
    items.some((item) => item.message === form) ||
    form
      .split("; ")
      .every((part) => items.some((item) => item.message === part));
  return { items, formError: repeats ? undefined : form };
}

const stringify = (value: unknown): string => {
  if (typeof value === "string") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map(stringify).filter(Boolean).join("; ");
  }
  if (value && typeof value === "object" && "message" in value) {
    return String((value as { message: unknown }).message);
  }
  return value === undefined || value === null ? "" : String(value);
};

function flattenErrors(
  value: unknown,
  path: string,
  output: Record<string, string>
): void {
  const isNested =
    value &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    !("message" in value);
  if (!isNested) {
    const text = stringify(value);
    if (text) {
      output[path] = text;
    }
    return;
  }
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    flattenErrors(item, path ? `${path}.${key}` : key, output);
  }
}

/**
 * The `fieldErrors` an action returns, as one message per dotted path:
 * strings, lists of strings, `{ message }` and nested objects are accepted.
 */
export function normalizeFieldErrors(input: unknown): Record<string, string> {
  const output: Record<string, string> = {};
  if (input && typeof input === "object") {
    flattenErrors(input, "", output);
  }
  return output;
}

/** The first field with an error, in form order, to focus and scroll to. */
export function firstErrorField(
  errors: Readonly<Record<string, string>>,
  order: readonly string[]
): string | undefined {
  const failing = new Set(Object.keys(errors).map(rootOf));
  return order.find((name) => failing.has(name));
}

// Changes, empty forms and drafts ---------------------------------------------

const sameValue = (left: unknown, right: unknown): boolean => {
  const empty = (value: unknown) =>
    value === undefined ||
    value === null ||
    value === "" ||
    (Array.isArray(value) && value.length === 0);
  if (empty(left) && empty(right)) {
    return true;
  }
  if (left instanceof Date || right instanceof Date) {
    return (
      left instanceof Date &&
      right instanceof Date &&
      left.getTime() === right.getTime()
    );
  }
  try {
    return JSON.stringify(left) === JSON.stringify(right);
  } catch {
    return Object.is(left, right);
  }
};

/** Fields whose value differs from the loaded one (empty values are equal). */
export function changedFieldNames(
  values: Readonly<Record<string, unknown>>,
  initial: Readonly<Record<string, unknown>>,
  names: readonly string[]
): string[] {
  return names.filter((name) => !sameValue(values[name], initial[name]));
}

/** Whether no field was filled in (`form.allowEmpty: false`). */
export function formIsEmpty(
  values: Readonly<Record<string, unknown>>,
  baseline: Readonly<Record<string, unknown>>,
  names: readonly string[]
): boolean {
  return changedFieldNames(values, baseline, names).length === 0;
}

/** Storage of local drafts (`sessionStorage` by default). */
export interface FormDraftStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const FORM_DRAFT_PREFIX = "yayaw-form-draft:";

export function formDraftKey(input: {
  tableId?: string;
  formType: string;
  mode: string;
  rowId?: string;
}): string {
  return `${FORM_DRAFT_PREFIX}${[
    input.tableId ?? "",
    input.formType,
    input.mode,
    input.rowId ?? "",
  ].join(":")}`;
}

const DATE_TAG = "__yayawDate";

/** The session storage of the browser, or nothing on the server. */
export function sessionDraftStorage(): FormDraftStorage | undefined {
  try {
    return typeof sessionStorage === "undefined" ? undefined : sessionStorage;
  } catch {
    return;
  }
}

const tagDates = (value: unknown): unknown => {
  if (value instanceof Date) {
    return { [DATE_TAG]: value.toISOString() };
  }
  if (Array.isArray(value)) {
    return value.map(tagDates);
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, tagDates(item)])
    );
  }
  return value;
};

export function saveFormDraft(
  storage: FormDraftStorage | undefined,
  key: string,
  values: Readonly<Record<string, unknown>>,
  now: number = Date.now()
): void {
  try {
    storage?.setItem(
      key,
      JSON.stringify({ savedAt: now, values: tagDates(values) })
    );
  } catch {
    // A full or blocked storage keeps no draft.
  }
}

/** Restore a draft: its values (dates revived) and when it was saved. */
export function loadFormDraft(
  storage: FormDraftStorage | undefined,
  key: string
): { values: Record<string, unknown>; savedAt: number } | undefined {
  try {
    const text = storage?.getItem(key);
    if (!text) {
      return;
    }
    const parsed = JSON.parse(text, (_name, value: unknown) =>
      value && typeof value === "object" && DATE_TAG in value
        ? new Date(String((value as Record<string, unknown>)[DATE_TAG]))
        : value
    ) as { savedAt?: unknown; values?: unknown };
    if (!parsed.values || typeof parsed.values !== "object") {
      return;
    }
    return {
      values: parsed.values as Record<string, unknown>,
      savedAt: Number(parsed.savedAt) || 0,
    };
  } catch {
    return;
  }
}

export function clearFormDraft(
  storage: FormDraftStorage | undefined,
  key: string
): void {
  try {
    storage?.removeItem(key);
  } catch {
    // Nothing to clear.
  }
}

/** Whether closing must ask first (`form.confirmDiscard`, on by default). */
export function shouldConfirmDiscard(input: {
  confirmDiscard?: boolean;
  dirty: boolean;
  submitting?: boolean;
}): boolean {
  return input.confirmDiscard !== false && input.dirty && !input.submitting;
}

// Footer and save modes --------------------------------------------------------

export type FormSaveMode = "explicit" | "auto" | "immediate";

export type FormSaveStatus =
  | "idle"
  | "pending"
  | "saving"
  | "saved"
  | "error"
  | "uncertain";

const MAC_PLATFORM = /mac|iphone|ipad|ipod/i;

export function isMacPlatform(platform?: string): boolean {
  return MAC_PLATFORM.test(platform ?? "");
}

export interface FormFooterState {
  /** Label of the main button. */
  primary: FormUxLabelKey;
  /** The state line (new, no change, N changes, saving…). */
  status: FormUxLabelKey;
  statusParams: Record<string, number>;
  /** The save shortcut to show next to the button. */
  shortcut: string;
  /** The same shortcut for `aria-keyshortcuts`. */
  shortcutAria: string;
  /** Explicit saving: inactive while saving or locked, and without a change when `requireChanges`. */
  primaryDisabled: boolean;
  /** Automatic and immediate saving have no save button, only Close. */
  showPrimary: boolean;
}

export function formFooterState(input: {
  mode: "create" | "edit";
  saveMode?: FormSaveMode;
  status?: FormSaveStatus;
  changes: number;
  platform?: string;
  /** Keep Save inactive until a value changes (edit mode). */
  requireChanges?: boolean;
}): FormFooterState {
  const saveMode = input.saveMode ?? "explicit";
  const status = input.status ?? "idle";
  const explicit = saveMode === "explicit" || input.mode === "create";
  return {
    primary: input.mode === "create" ? "formUx.create" : "formUx.save",
    status: footerStatus(input.mode, status, input.changes, explicit),
    statusParams: { count: input.changes },
    shortcut: isMacPlatform(input.platform) ? "⌘↵" : "Ctrl+↵",
    shortcutAria: isMacPlatform(input.platform)
      ? "Meta+Enter"
      : "Control+Enter",
    primaryDisabled:
      status === "saving" ||
      status === "uncertain" ||
      (input.requireChanges === true &&
        input.mode === "edit" &&
        input.changes === 0),
    showPrimary: explicit,
  };
}

function footerStatus(
  mode: "create" | "edit",
  status: FormSaveStatus,
  changes: number,
  explicit: boolean
): FormUxLabelKey {
  const byStatus: Partial<Record<FormSaveStatus, FormUxLabelKey>> = {
    saving: "formUx.statusSaving",
    saved: "formUx.statusSaved",
    pending: "formUx.statusPending",
    error: "formUx.statusError",
    uncertain: "formUx.uncertainTitle",
  };
  const fromStatus = byStatus[status];
  // Automatic saving counts changes from the opening: once saved, they are.
  const staleSaved = status === "saved" && changes > 0 && explicit;
  if (fromStatus && !staleSaved) {
    return fromStatus;
  }
  if (changes > 0) {
    return "formUx.statusChanged";
  }
  return mode === "create" ? "formUx.statusNew" : "formUx.statusUnchanged";
}

export type FormSaveOutcome =
  | { kind: "saved"; data?: unknown }
  | {
      kind: "rejected";
      error?: string;
      fieldErrors: Record<string, string>;
    }
  | { kind: "uncertain"; error: string };

const NETWORK_ERROR =
  /network|failed to fetch|load failed|timeout|timed out|econnreset|socket|offline/i;

/** Whether a thrown error leaves the outcome unknown (connection lost, timeout). */
export function isUncertainError(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }
  const record = error as {
    uncertain?: unknown;
    name?: unknown;
    message?: unknown;
    status?: unknown;
  };
  if (record.uncertain === true) {
    return true;
  }
  if (record.name === "TimeoutError" || record.name === "NetworkError") {
    return true;
  }
  if (
    typeof record.status === "number" &&
    [502, 503, 504].includes(record.status)
  ) {
    return true;
  }
  return (
    record.name === "TypeError" && NETWORK_ERROR.test(String(record.message))
  );
}

/**
 * What a save produced. A result `{ success: true }` is saved, `{ success:
 * false }` rejected with its field errors; `{ uncertain: true }` or a lost
 * connection is uncertain: the form locks instead of sending again.
 */
export function classifySaveOutcome(input: {
  result?: unknown;
  error?: unknown;
}): FormSaveOutcome {
  if (input.error !== undefined) {
    if (isUncertainError(input.error)) {
      return { kind: "uncertain", error: errorText(input.error) };
    }
    return {
      kind: "rejected",
      error: errorText(input.error),
      fieldErrors: normalizeFieldErrors(
        (input.error as { fieldErrors?: unknown } | null)?.fieldErrors
      ),
    };
  }
  const result = input.result as
    | {
        success?: unknown;
        uncertain?: unknown;
        error?: unknown;
        fieldErrors?: unknown;
        data?: unknown;
      }
    | undefined;
  if (result?.uncertain === true) {
    return { kind: "uncertain", error: errorText(result.error) };
  }
  if (result?.success === true) {
    return { kind: "saved", data: result.data };
  }
  return {
    kind: "rejected",
    error: result?.error === undefined ? undefined : errorText(result.error),
    fieldErrors: normalizeFieldErrors(result?.fieldErrors),
  };
}

function errorText(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return error === undefined || error === null ? "" : String(error);
}

export interface AutoSaveController {
  /** Queue changed values; they are saved after the delay (0: at once). */
  schedule(patch: Record<string, unknown>): void;
  /** Save what is queued now. */
  flush(): Promise<void>;
  cancel(): void;
  /** Leave the uncertain lock (the person checked that it was not saved). */
  unlock(): void;
  readonly status: FormSaveStatus;
}

/**
 * Automatic (debounced) and immediate saving: patches are merged, one save
 * runs at a time, a rejection keeps the patch for the next change, and an
 * uncertain outcome locks saving until `unlock()`.
 */
export function createAutoSave(options: {
  delay: number;
  save: (patch: Record<string, unknown>) => Promise<unknown>;
  onStatus?: (status: FormSaveStatus, outcome?: FormSaveOutcome) => void;
  schedule?: (run: () => void, delay: number) => unknown;
  clear?: (handle: unknown) => void;
}): AutoSaveController {
  const later =
    options.schedule ??
    ((run: () => void, delay: number) => setTimeout(run, delay));
  const clear =
    options.clear ??
    ((handle: unknown) =>
      clearTimeout(handle as ReturnType<typeof setTimeout>));
  let queued: Record<string, unknown> = {};
  let timer: unknown;
  let running: Promise<void> | undefined;
  let status: FormSaveStatus = "idle";
  const set = (next: FormSaveStatus, outcome?: FormSaveOutcome) => {
    status = next;
    options.onStatus?.(next, outcome);
  };
  const run = async (): Promise<void> => {
    timer = undefined;
    if (status === "uncertain" || !Object.keys(queued).length) {
      return;
    }
    if (running) {
      await running;
      return run();
    }
    const patch = queued;
    queued = {};
    set("saving");
    running = (async () => {
      let outcome: FormSaveOutcome;
      try {
        outcome = classifySaveOutcome({ result: await options.save(patch) });
      } catch (error) {
        outcome = classifySaveOutcome({ error });
      }
      if (outcome.kind === "rejected") {
        queued = { ...patch, ...queued };
      }
      const next = {
        saved: "saved",
        rejected: "error",
        uncertain: "uncertain",
      } as const;
      set(next[outcome.kind], outcome);
    })();
    await running;
    running = undefined;
  };
  return {
    schedule(patch) {
      if (status === "uncertain") {
        return;
      }
      queued = { ...queued, ...patch };
      if (timer !== undefined) {
        clear(timer);
      }
      set("pending");
      timer = later(() => {
        run().catch(() => undefined);
      }, options.delay);
    },
    async flush() {
      if (timer !== undefined) {
        clear(timer);
      }
      await run();
    },
    cancel() {
      if (timer !== undefined) {
        clear(timer);
      }
      timer = undefined;
      queued = {};
    },
    unlock() {
      if (status === "uncertain") {
        set("idle");
      }
    },
    get status() {
      return status;
    },
  };
}

// Steps --------------------------------------------------------------------------

export interface FormStepDefinition {
  id: string;
  title?: string;
  titleKey?: string;
  description?: string;
  /** Field names of the step. */
  fields?: string[];
  /** Or sections (ids or titles) whose fields the step shows. */
  sections?: string[];
}

export interface ResolvedFormStep {
  id: string;
  title?: string;
  description?: string;
  fields: string[];
}

/** The steps of a wizard (`form.steps`); fields no step names join the last one. */
export function resolveFormSteps(
  steps: readonly FormStepDefinition[] | undefined,
  names: readonly string[],
  sections: readonly {
    id: string;
    title?: string;
    fields: readonly string[];
  }[] = []
): ResolvedFormStep[] {
  if (!steps?.length) {
    return [];
  }
  const remaining = new Set(names);
  const resolved = steps.map((step) => {
    const fromSections = (step.sections ?? []).flatMap(
      // A section by its id, or by the title its fields name (`field.section`).
      (id) =>
        sections.find((section) => section.id === id || section.title === id)
          ?.fields ?? []
    );
    const fields = [...(step.fields ?? []), ...fromSections].filter((name) =>
      remaining.delete(name)
    );
    return {
      id: step.id,
      title: step.title,
      description: step.description,
      fields,
    };
  });
  const last = resolved.at(-1);
  if (last) {
    last.fields.push(...remaining);
  }
  return resolved;
}

/** Errors of one step's fields. */
export function stepErrorPaths(
  step: { fields: readonly string[] },
  errors: Readonly<Record<string, string>>
): string[] {
  const names = new Set(step.fields);
  return Object.keys(errors).filter((path) => names.has(rootOf(path)));
}

// Follow-ups, computed values, prefill and separate saves ------------------------

/** A value that asks for a precision: a refused status asks for its reason. */
export interface FieldFollowUp<TField> {
  /** The value(s) that open it, or a predicate. */
  when: unknown;
  /** The field shown under it while the value matches. */
  field: TField;
  /** The follow-up is required (default true). */
  required?: boolean;
}

/** Whether a follow-up applies to a value. */
export function followUpActive(
  followUp: { when: unknown },
  value: unknown,
  values: Readonly<Record<string, unknown>>
): boolean {
  const { when } = followUp;
  if (typeof when === "function") {
    return Boolean(
      (when as (value: unknown, values: unknown) => unknown)(value, values)
    );
  }
  const accepted = Array.isArray(when) ? when : [when];
  const picked = Array.isArray(value) ? value : [value];
  return picked.some((item) =>
    accepted.some((candidate) => Object.is(candidate, item))
  );
}

interface FollowUpCarrier<TField> {
  name: string;
  required?: boolean;
  followUp?: FieldFollowUp<TField>;
}

/**
 * The fields with their active follow-ups inserted right after them, each
 * marked required unless `required: false` and tagged with `followUpOf`.
 */
export function expandFollowUps<TField extends FollowUpCarrier<TField>>(
  fields: readonly TField[],
  values: Readonly<Record<string, unknown>>
): TField[] {
  return fields.flatMap((field) => {
    const followUp = field.followUp;
    if (!(followUp && followUpActive(followUp, values[field.name], values))) {
      return [field];
    }
    return [
      field,
      {
        ...followUp.field,
        required: followUp.required !== false || followUp.field.required,
        followUpOf: field.name,
      } as TField,
    ];
  });
}

/** Names of follow-ups whose condition no longer matches (their values are not sent). */
export function inactiveFollowUpNames<TField extends FollowUpCarrier<TField>>(
  fields: readonly TField[],
  values: Readonly<Record<string, unknown>>
): string[] {
  return fields.flatMap((field) =>
    field.followUp &&
    !followUpActive(field.followUp, values[field.name], values)
      ? [field.followUp.field.name]
      : []
  );
}

/** Values of computed fields (`field.compute(values, context)`), recomputed from the others. */
export function applyComputedValues<
  TContext,
  TField extends {
    name: string;
    compute?: (values: Record<string, unknown>, context: TContext) => unknown;
  },
>(
  fields: readonly TField[],
  values: Readonly<Record<string, unknown>>,
  context: TContext
): Record<string, unknown> {
  let output: Record<string, unknown> = { ...values };
  for (const field of fields) {
    if (field.compute) {
      try {
        output = { ...output, [field.name]: field.compute(output, context) };
      } catch {
        // A computation that fails keeps the previous value.
      }
    }
  }
  return output;
}

/** Whether the person cannot edit a field: read only or computed. */
export const fieldIsReadOnly = (field: {
  readOnly?: boolean;
  compute?: unknown;
}): boolean => Boolean(field.readOnly || field.compute);

/**
 * Values a prefill hook returned (`field.afterChange`) merged into the form:
 * fields the person already changed keep their value unless `overwrite`.
 */
export function applyPrefill(
  values: Readonly<Record<string, unknown>>,
  patch: Readonly<Record<string, unknown>> | undefined | null,
  input: { touched: ReadonlySet<string>; overwrite?: boolean }
): { values: Record<string, unknown>; filled: string[] } {
  const output = { ...values };
  const filled: string[] = [];
  for (const [name, value] of Object.entries(patch ?? {})) {
    if (input.overwrite || !input.touched.has(name)) {
      output[name] = value;
      filled.push(name);
    }
  }
  return { values: output, filled };
}

/**
 * What an edit in place saves: the field, the values its own control set
 * beside it, and those the choice prefills (`field.afterChange`).
 */
export async function inPlacePatch<TContext>(input: {
  field: Pick<FormFieldExperience<TContext, never>, "afterChange">;
  name: string;
  start: Readonly<Record<string, unknown>>;
  values: Readonly<Record<string, unknown>>;
  context: TContext;
}): Promise<Record<string, unknown>> {
  const { field, name, start, values } = input;
  const changed = Object.fromEntries(
    Object.entries(values).filter(
      ([key, value]) =>
        JSON.stringify(value ?? null) !== JSON.stringify(start[key] ?? null)
    )
  );
  if (!(field.afterChange && name in changed)) {
    return changed;
  }
  try {
    const prefilled = await field.afterChange(
      values[name],
      input.context,
      new AbortController().signal
    );
    return { ...prefilled, ...changed };
  } catch {
    // A failed prefill leaves the other fields as they are.
    return changed;
  }
}

/**
 * The payload split between the record and the sub-objects saved apart
 * (`field.saveSeparately`): those leave the main payload and are saved by
 * their own handler, only when they changed.
 */
export function splitSeparateSaves<
  TField extends { name: string; saveSeparately?: unknown },
>(
  payload: Readonly<Record<string, unknown>>,
  fields: readonly TField[],
  changed: ReadonlySet<string>
): {
  main: Record<string, unknown>;
  separate: { field: TField; value: unknown }[];
} {
  const apart = new Set(
    fields.filter((field) => field.saveSeparately).map((field) => field.name)
  );
  const main = Object.fromEntries(
    Object.entries(payload).filter(([name]) => !apart.has(name))
  );
  const separate: { field: TField; value: unknown }[] = [];
  for (const field of fields) {
    if (
      field.saveSeparately &&
      field.name in payload &&
      changed.has(field.name)
    ) {
      separate.push({ field, value: payload[field.name] });
    }
  }
  return { main, separate };
}

// Controls -----------------------------------------------------------------------

export type FormChoiceControl =
  | "auto"
  | "select"
  | "combobox"
  | "segmented"
  | "cards"
  | "pills"
  | "radio";

/** Up to 7 options a list; more, a search; up to 4 a segmented control on request. */
export const SELECT_MAX_OPTIONS = 7;
export const SEGMENTED_MAX_OPTIONS = 4;

/**
 * The control of a choice field. `multiSelect` is always a search with
 * chips. A select shows a list up to 7 options and a search above, or as
 * soon as options are searched remotely or can be created. `segmented`
 * falls back to a list beyond 4 options; `pills` wrap over several lines, so
 * they take any short list.
 */
export function resolveChoiceControl(input: {
  type: string;
  control?: FormChoiceControl;
  optionCount: number;
  remote?: boolean;
  creatable?: boolean;
  searchable?: boolean;
}): Exclude<FormChoiceControl, "auto"> {
  if (input.type === "multiSelect") {
    return "combobox";
  }
  if (input.type === "radio" && (!input.control || input.control === "auto")) {
    return "radio";
  }
  const searched = Boolean(input.remote || input.creatable || input.searchable);
  const control = input.control ?? "auto";
  if (control === "segmented") {
    return input.optionCount <= SEGMENTED_MAX_OPTIONS && !searched
      ? "segmented"
      : "select";
  }
  if (control === "cards" || control === "pills" || control === "radio") {
    return searched ? "combobox" : control;
  }
  if (control === "select" && !searched) {
    return "select";
  }
  return searched || input.optionCount > SELECT_MAX_OPTIONS
    ? "combobox"
    : "select";
}

/** "Type 3 characters to search", announced before a remote search starts. */
export function remoteSearchHint(
  minLength: number,
  locale?: string,
  translate?: Translate
): string {
  return formUxLabel("formUx.searchHint", locale, translate, {
    count: minLength,
  });
}

const DAY = /^(\d{4})-(\d{2})-(\d{2})/;

const dayText = (date: Date) =>
  `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;

/** Shortcuts of the shared date input: today, in 7 days, end of the month. */
export function dateShortcuts(today: string): {
  id: "today" | "plus7" | "endOfMonth";
  label: FormUxLabelKey;
  day: string;
}[] {
  const match = DAY.exec(today);
  if (!match) {
    return [];
  }
  const [year, month, day] = [
    Number(match[1]),
    Number(match[2]),
    Number(match[3]),
  ];
  return [
    { id: "today", label: "formUx.today", day: today.slice(0, 10) },
    {
      id: "plus7",
      label: "formUx.plus7",
      day: dayText(new Date(Date.UTC(year, month - 1, day + 7))),
    },
    {
      id: "endOfMonth",
      label: "formUx.endOfMonth",
      day: dayText(new Date(Date.UTC(year, month, 0))),
    },
  ];
}

export type FormInputMode =
  | "decimal"
  | "email"
  | "numeric"
  | "search"
  | "tel"
  | "text"
  | "url";

const AUTOCOMPLETE_BY_NAME: [RegExp, string, FormInputMode?][] = [
  [/^e-?mail|email$/i, "email", "email"],
  [/phone|tel(ephone)?$|mobile/i, "tel", "tel"],
  [/^(first|given)_?name$|^prenom$/i, "given-name"],
  [/^(last|family|sur)_?name$|^nom$/i, "family-name"],
  [/^(full_?)?name$/i, "name"],
  [/organi[sz]ation|company|societe/i, "organization"],
  [/^(postal|zip)_?code$|^cp$/i, "postal-code", "numeric"],
  [/^city$|^ville$/i, "address-level2"],
  [/^country$|^pays$/i, "country-name"],
  [/^(street|address)(_?line)?1?$|^adresse$/i, "street-address"],
  [/^(website|url|site)$/i, "url", "url"],
  [/^(username|login)$/i, "username"],
  [/^(new_?)?password$/i, "current-password"],
];

/**
 * The `autocomplete` and `inputMode` a field gets when it declares none,
 * from its type (`email`, `tel`, `url`, numbers) and its name.
 */
export function inferFieldInput(field: {
  name: string;
  type: string;
  inputType?: string;
  autocomplete?: string;
  inputMode?: FormInputMode;
}): { autocomplete?: string; inputMode?: FormInputMode } {
  const byType: Record<string, FormInputMode> = {
    email: "email",
    tel: "tel",
    url: "url",
  };
  const fromName = AUTOCOMPLETE_BY_NAME.find(([pattern]) =>
    pattern.test(field.name)
  );
  const textual = field.type === "text" || field.type === "url";
  return {
    autocomplete: field.autocomplete ?? (textual ? fromName?.[1] : undefined),
    inputMode:
      field.inputMode ??
      byType[field.inputType ?? ""] ??
      (field.type === "url" ? "url" : undefined) ??
      (textual ? fromName?.[2] : undefined),
  };
}

/** Defaults that can depend on the form's context (mode, row, table). */
export function resolveDefaultValues<TContext>(
  defaults:
    | Record<string, unknown>
    | ((context: TContext) => Record<string, unknown> | undefined)
    | undefined,
  context: TContext
): Record<string, unknown> {
  if (typeof defaults === "function") {
    return defaults(context) ?? {};
  }
  return defaults ?? {};
}

// Option presets ---------------------------------------------------------------

export type FormOptionsPreset = "countries" | "locales";

const COUNTRY_CODES =
  "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW".split(
    " "
  );

const LOCALE_CODES =
  "ar bg bn ca cs da de el en en-GB en-US es es-MX et fa fi fr fr-CA he hi hr hu id it ja ko lt lv ms nb nl pl pt pt-BR ro ru sk sl sr sv th tr uk vi zh zh-TW".split(
    " "
  );

/** Countries (ISO 3166) or languages (BCP 47) named in the table's language, sorted. */
export function presetOptions(
  preset: FormOptionsPreset,
  locale = "en"
): { value: string; label: string }[] {
  const type = preset === "countries" ? "region" : "language";
  let names: { of(code: string): string | undefined } | undefined;
  try {
    names = new Intl.DisplayNames([locale], { type });
  } catch {
    names = undefined;
  }
  const codes = preset === "countries" ? COUNTRY_CODES : LOCALE_CODES;
  const collator = new Intl.Collator(locale);
  return codes
    .map((code) => ({ value: code, label: names?.of(code) ?? code }))
    .sort((left, right) => collator.compare(left.label, right.label));
}

// Collections --------------------------------------------------------------------

export type CollectionTotal = "sum" | "count" | "avg" | "min" | "max";

/** Totals of item fields, for the collection's footer row. */
export function collectionTotals(
  items: readonly Record<string, unknown>[],
  totals: Readonly<Record<string, CollectionTotal>> | undefined
): Record<string, number> {
  const output: Record<string, number> = {};
  for (const [key, kind] of Object.entries(totals ?? {})) {
    const numbers = items
      .map((item) => item[key])
      .filter(
        (value): value is number =>
          typeof value === "number" && Number.isFinite(value)
      );
    output[key] = aggregate(kind, numbers, items.length);
  }
  return output;
}

function aggregate(
  kind: CollectionTotal,
  numbers: readonly number[],
  count: number
): number {
  const sum = numbers.reduce((total, value) => total + value, 0);
  switch (kind) {
    case "count":
      return count;
    case "avg":
      return numbers.length ? sum / numbers.length : 0;
    case "min":
      return numbers.length ? Math.min(...numbers) : 0;
    case "max":
      return numbers.length ? Math.max(...numbers) : 0;
    default:
      return sum;
  }
}

const uniqueKey = (item: Record<string, unknown>, keys: readonly string[]) =>
  JSON.stringify(
    keys.map((key) => {
      const value = item[key];
      return typeof value === "string" ? foldText(value.trim()) : value;
    })
  );

/** Indexes of items repeating another's `unique` keys (case and accents ignored). */
export function collectionDuplicates(
  items: readonly Record<string, unknown>[],
  unique: readonly string[] | boolean | undefined
): Set<number> {
  const duplicates = new Set<number>();
  const keys = Array.isArray(unique) ? unique : [];
  if (!keys.length) {
    return duplicates;
  }
  const seen = new Map<string, number>();
  for (const [index, item] of items.entries()) {
    const values = keys.map((key) => item[key]);
    if (
      values.every(
        (value) => value === undefined || value === null || value === ""
      )
    ) {
      continue;
    }
    const key = uniqueKey(item, keys);
    const first = seen.get(key);
    if (first === undefined) {
      seen.set(key, index);
    } else {
      duplicates.add(index);
    }
  }
  return duplicates;
}

/** Make one item the primary one (`field.primaryKey`): the others lose the flag. */
export function setPrimaryItem(
  items: readonly Record<string, unknown>[],
  index: number,
  key: string
): Record<string, unknown>[] {
  return items.map((item, position) => ({
    ...item,
    [key]: position === index,
  }));
}

/** Keep at most one primary item: the first flagged one, or the first item. */
export function ensureSinglePrimary(
  items: readonly Record<string, unknown>[],
  key: string
): Record<string, unknown>[] {
  if (!items.length) {
    return [];
  }
  const flagged = items.findIndex((item) => item[key] === true);
  return setPrimaryItem(items, Math.max(flagged, 0), key);
}

/** Move an item (drag and drop or the move buttons). */
export function moveCollectionItem<T>(
  items: readonly T[],
  from: number,
  to: number
): T[] {
  const output = [...items];
  if (from < 0 || from >= output.length || to < 0 || to >= output.length) {
    return output;
  }
  const [moved] = output.splice(from, 1);
  output.splice(to, 0, moved as T);
  return output;
}

export interface CollectionTemplate {
  id: string;
  label: string;
  items: Record<string, unknown>[];
  /** Replace the rows (default) or add the template's rows after them. */
  mode?: "append" | "replace";
}

export function applyCollectionTemplate(
  items: readonly Record<string, unknown>[],
  template: CollectionTemplate
): Record<string, unknown>[] {
  const copies = template.items.map((item) => ({ ...item }));
  return template.mode === "append" ? [...items, ...copies] : copies;
}

/** Validation messages of a collection's uniqueness and primary item. */
export function collectionIssues(
  items: readonly Record<string, unknown>[],
  input: {
    unique?: readonly string[] | boolean;
    primaryKey?: string;
    duplicateMessage: string;
  }
): Record<number, string> {
  const issues: Record<number, string> = {};
  for (const index of collectionDuplicates(items, input.unique)) {
    issues[index] = input.duplicateMessage;
  }
  return issues;
}

// Creation from a search ----------------------------------------------------------

const DIACRITICS = /\p{Diacritic}/gu;

/** Text compared without case or accents. */
export function foldText(text: string): string {
  return text.normalize("NFD").replace(DIACRITICS, "").toLowerCase();
}

export interface FieldCreateOption {
  label: string;
  value: boolean | number | string;
}

/**
 * Creation from a search (`field.create`), on selects, multi-selects, tags
 * and linked records, static options included. Never offered in filters or
 * bulk editing.
 */
export interface FieldCreateConfig<
  TContext = unknown,
  TOption extends FieldCreateOption = FieldCreateOption,
> {
  /** `inline` creates from the typed text; `form` opens a stacked form. */
  mode?: "inline" | "form";
  /** Create the record and return its option. */
  onCreate?: (
    input: { label: string; values: Record<string, unknown> },
    context: TContext,
    signal: AbortSignal
  ) => TOption | Promise<TOption>;
  /** Catalogue form shown by `mode: "form"` (its fields). */
  formType?: string;
  /** Values of the new record from the typed text (the title field by default). */
  prefill?: (label: string, context: TContext) => Record<string, unknown>;
  /** Field the typed text fills (default `name`). */
  titleField?: string;
  /** Fields of the quick creation; "All fields" shows the rest. */
  quickFields?: string[];
  /** Existing records that look like the text, proposed before creating. */
  findSimilar?: (
    label: string,
    context: TContext,
    signal: AbortSignal
  ) => TOption[] | Promise<TOption[]>;
  /** Whether the person may create (false shows "ask a manager"). */
  canCreate?: boolean | ((context: TContext) => boolean);
  /** Undo a creation from the toast. */
  onUndo?: (option: TOption, context: TContext) => void | Promise<void>;
  /** Singular label of a record ("organisation"), for the panel's title. */
  itemLabel?: string;
}

/** Whether creation is offered, refused (with "ask a manager") or absent. */
export function createPermission<TContext>(
  create: FieldCreateConfig<TContext> | undefined,
  context: TContext
): "allowed" | "denied" | "none" {
  if (!create) {
    return "none";
  }
  const allowed =
    typeof create.canCreate === "function"
      ? create.canCreate(context)
      : create.canCreate !== false;
  return allowed ? "allowed" : "denied";
}

/** Values a new record starts from: the host's prefill, or the text in its title field. */
export function createPrefill<TContext>(
  create: FieldCreateConfig<TContext>,
  label: string,
  context: TContext
): Record<string, unknown> {
  const text = label.trim();
  if (create.prefill) {
    return create.prefill(text, context);
  }
  return text ? { [create.titleField ?? "name"]: text } : {};
}

/** Options that look like the text (case and accents ignored), exact first. */
export function similarOptions<T extends { label: string }>(
  label: string,
  options: readonly T[],
  limit = 5
): T[] {
  const text = foldText(label.trim());
  if (!text) {
    return [];
  }
  const scored = options.flatMap((option) => {
    const candidate = foldText(option.label.trim());
    if (candidate === text) {
      return [{ option, score: 0 }];
    }
    if (candidate.includes(text) || text.includes(candidate)) {
      return [{ option, score: 1 }];
    }
    return [];
  });
  return scored
    .sort((left, right) => left.score - right.score)
    .slice(0, limit)
    .map((entry) => entry.option);
}

/** Whether an option already carries exactly this text (case and accents ignored). */
export function hasExactOption(
  label: string,
  options: readonly { label: string }[]
): boolean {
  const text = foldText(label.trim());
  return (
    Boolean(text) &&
    options.some((option) => foldText(option.label.trim()) === text)
  );
}

/** The keyboard path to create: Enter when nothing matches, Cmd/Ctrl+Enter always. */
export function createShortcut(input: {
  key: string;
  metaKey?: boolean;
  ctrlKey?: boolean;
  matches: number;
  text: string;
}): boolean {
  if (input.key !== "Enter" || !input.text.trim()) {
    return false;
  }
  return Boolean(input.metaKey || input.ctrlKey) || input.matches === 0;
}

// Mobile -----------------------------------------------------------------------

/** Height the on-screen keyboard covers, from the visual viewport. */
export function keyboardInset(
  viewport: { height: number; offsetTop: number } | undefined | null,
  windowHeight: number
): number {
  if (!viewport) {
    return 0;
  }
  return Math.max(
    0,
    Math.round(windowHeight - viewport.height - viewport.offsetTop)
  );
}

// Field and form options (types) ---------------------------------------------------

/** Experience options of a field, in both editions. */
export interface FormFieldExperience<TContext, TField> {
  /** Width on the 6-column grid (`sm` 2, `md` 3, `full` 6); a default per type. */
  width?: FormFieldWidth;
  /** Section title it belongs to when the form declares no sections. */
  section?: string;
  /** Browser autofill token; deduced from the type and name when missing. */
  autocomplete?: string;
  /** Virtual keyboard; deduced from the type and name when missing. */
  inputMode?: FormInputMode;
  /** Ready-made options: countries or languages, named in the table's language. */
  optionsPreset?: FormOptionsPreset;
  /** Control of a choice field (`auto`: list ≤ 7 options, search above). */
  control?: FormChoiceControl;
  /** Keep the label for assistive technology only (`segmented`, `cards` and `pills`). */
  hideLabel?: boolean;
  /** Shown, never edited, and not sent. */
  readOnly?: boolean;
  /** A value computed from the others, read only. */
  compute?: (values: Record<string, unknown>, context: TContext) => unknown;
  /** Prefill other fields after a choice (async), e.g. a company fills its address. */
  afterChange?: (
    value: unknown,
    context: TContext,
    signal: AbortSignal
  ) =>
    | Record<string, unknown>
    | undefined
    | Promise<Record<string, unknown> | undefined>;
  /** Overwrite fields the person already changed (default false). */
  afterChangeOverwrite?: boolean;
  /** A precision asked when the value matches (refused → reason). */
  followUp?: FieldFollowUp<TField>;
  /** A sub-object saved apart, by its own handler, not with the record. */
  saveSeparately?: (
    value: unknown,
    context: TContext,
    signal: AbortSignal
  ) => unknown;
  /** Create from the search (select, multiSelect, tags, linked records). */
  create?: FieldCreateConfig<TContext>;
  /** Today, +7 days and end of month under a date (default true). */
  dateShortcuts?: boolean;
  /** Collection: totals of item fields in a footer row. */
  totals?: Record<string, CollectionTotal>;
  /**
   * `true`: the value is unique per row (never bulk edited). On a
   * collection, the item fields that must not repeat.
   */
  unique?: boolean | string[];
  /** Collection: rows to fill from a template. */
  templates?: CollectionTemplate[];
  /** Collection: boolean item field marking the one primary item. */
  primaryKey?: string;
  /** Collection: drag rows to reorder (default true). */
  sortable?: boolean;
}

/** Experience options of a form, in both editions (`FormConfig` and `TableConfig.form`). */
export interface FormExperienceOptions {
  /** Sticky section anchors from 3 sections (`auto`), tabs, or none. */
  sectionNav?: FormSectionNav;
  /** Spacing of the form (`--form-gap`). */
  density?: FormDensity;
  /** Mark required fields, optional ones, or the smaller group (`auto`). */
  requiredMarker?: FormRequiredMarker;
  /** When field errors show (default after leaving the field). */
  validateOn?: FormValidateOn;
  /** `false` refuses to save a form where nothing was filled in. */
  allowEmpty?: boolean;
  /** Ask before closing with unsaved changes (default true). */
  confirmDiscard?: boolean;
  /** Keep a local draft in the session until it is saved. */
  draft?: "session" | false;
  /** Offer "Create another" in creation. */
  createAnother?: boolean;
  /** A wizard: the fields split in steps. */
  steps?: FormStepDefinition[];
  /** Save on demand (default), after a pause (`auto`) or on each change (`immediate`); edit mode only. */
  saveMode?: FormSaveMode;
  /** Pause before an automatic save, in ms (default 800). */
  autoSaveDelay?: number;
  /** Keep Save inactive until a value changes in edit mode (default false). */
  requireChanges?: boolean;
}

export const DEFAULT_AUTO_SAVE_DELAY = 800;

/** The form's options, the form's own over the table's. */
export function resolveFormExperience(
  form: FormExperienceOptions | undefined,
  table: FormExperienceOptions | undefined
): Required<
  Pick<
    FormExperienceOptions,
    | "sectionNav"
    | "density"
    | "requiredMarker"
    | "validateOn"
    | "allowEmpty"
    | "confirmDiscard"
    | "createAnother"
    | "saveMode"
    | "autoSaveDelay"
    | "requireChanges"
  >
> &
  Pick<FormExperienceOptions, "draft" | "steps"> {
  const pick = <K extends keyof FormExperienceOptions>(key: K) =>
    form?.[key] ?? table?.[key];
  return {
    sectionNav: pick("sectionNav") ?? "auto",
    density: pick("density") ?? "default",
    requiredMarker: pick("requiredMarker") ?? "auto",
    validateOn: pick("validateOn") ?? "touched",
    allowEmpty: pick("allowEmpty") ?? true,
    confirmDiscard: pick("confirmDiscard") ?? true,
    createAnother: pick("createAnother") ?? false,
    saveMode: pick("saveMode") ?? "explicit",
    autoSaveDelay: pick("autoSaveDelay") ?? DEFAULT_AUTO_SAVE_DELAY,
    requireChanges: pick("requireChanges") ?? false,
    draft: pick("draft"),
    steps: pick("steps"),
  };
}

// Prepared fields ------------------------------------------------------------------

interface PreparableField {
  name: string;
  type: string;
  inputType?: string;
  autocomplete?: string;
  inputMode?: FormInputMode;
  optionsPreset?: FormOptionsPreset;
  options?: unknown;
}

/**
 * The fields a form draws: active follow-ups after their field, inferred
 * `autocomplete` / `inputMode`, and preset option lists (countries, locales).
 */
export function prepareExperienceFields<
  TField extends PreparableField & FollowUpCarrier<TField>,
>(
  fields: readonly TField[],
  values: Readonly<Record<string, unknown>>,
  locale = "en"
): (TField & {
  autocomplete?: string;
  inputMode?: FormInputMode;
  options?: unknown;
})[] {
  return expandFollowUps(fields, values).map((field) => ({
    ...field,
    ...inferFieldInput({
      name: String(field.name),
      type: field.type,
      inputType: field.inputType,
      autocomplete: field.autocomplete,
      inputMode: field.inputMode,
    }),
    options:
      field.optionsPreset && !field.options
        ? presetOptions(field.optionsPreset, locale)
        : field.options,
  }));
}

const blankFormValue = (value: unknown) =>
  value === "" || value === undefined || value === null;

/** A field differs from its saved value; empty text, null and missing are the same. */
export function fieldValueChanged(value: unknown, saved: unknown): boolean {
  if (blankFormValue(value) && blankFormValue(saved)) {
    return false;
  }
  return JSON.stringify(value ?? null) !== JSON.stringify(saved ?? null);
}

/**
 * Sections of the visible fields: the declared ones (filtered to the fields
 * shown), or derived from `field.section`; follow-ups right after their field.
 */
export function layoutFormSections(
  fields: readonly { name: string; section?: string; followUpOf?: string }[],
  declared: readonly FormSectionShape[] | undefined,
  otherTitle: string
): FormSectionShape[] {
  const followUps = new Map<string, string>();
  for (const field of fields) {
    if (field.followUpOf) {
      followUps.set(field.followUpOf, field.name);
    }
  }
  const base = fields.filter((field) => !field.followUpOf);
  const names = new Set(base.map((field) => field.name));
  const shaped = declared?.length
    ? withRemainingFields(
        declared.map((section) => ({
          ...section,
          fields: section.fields.filter((name) => names.has(name)),
        })),
        base.map((field) => field.name),
        otherTitle
      )
    : deriveFormSections(base, undefined, otherTitle);
  return shaped
    .map((section) => ({
      ...section,
      fields: section.fields.flatMap((name) => {
        const followUp = followUps.get(name);
        return followUp ? [name, followUp] : [name];
      }),
    }))
    .filter((section) => section.fields.length > 0);
}

function withRemainingFields(
  sections: FormSectionShape[],
  names: readonly string[],
  otherTitle: string
): FormSectionShape[] {
  const placed = new Set(sections.flatMap((section) => section.fields));
  const rest = names.filter((name) => !placed.has(name));
  if (!rest.length) {
    return sections;
  }
  return [
    ...sections,
    { id: UNTITLED_SECTION_ID, title: otherTitle, fields: rest },
  ];
}

const INLINE_CELL_TYPES = new Set([
  "text",
  "number",
  "select",
  "checkbox",
  "switch",
  "email",
  "url",
  "tel",
]);

/**
 * A collection is edited in place in a table when it asks for it
 * (`collectionMode: "inline"`), or declares no summary columns and only
 * simple item fields; summary columns and custom item forms keep the dialog
 * editor, and richer item fields keep one form per item.
 */
export function collectionInlineTable(field: {
  collectionMode?: "inline" | "dialog";
  renderItemForm?: unknown;
  columns?: readonly unknown[];
  itemFields?: readonly { type: string }[];
}): boolean {
  if (field.collectionMode === "dialog" || field.renderItemForm) {
    return false;
  }
  const items = field.itemFields ?? [];
  if (!items.length) {
    return false;
  }
  if (field.collectionMode === "inline") {
    return true;
  }
  return (
    !field.columns?.length &&
    items.every((item) => INLINE_CELL_TYPES.has(item.type))
  );
}

const QUOTE_OR_BACKSLASH = /["\\]/g;

/** The selector of a field's cell (`[data-field-name="…"]`), safe for any name. */
export function fieldCellSelector(name: string): string {
  return `[data-field-name="${name.replace(QUOTE_OR_BACKSLASH, (char) => `\\${char}`)}"]`;
}
