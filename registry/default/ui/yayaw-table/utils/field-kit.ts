/**
 * The field kit: one editor contract per value type, shared by the record
 * form, inline editing, bulk editing and filters in both editions. A surface
 * asks `resolveFieldEditor(column, { surface, locale, row })` for the editor
 * of a column and gets everything it needs before the person types: the
 * editor kind, input mode, prefix and suffix, decimals, step, bounds, the
 * expected text shape, the time zone and the calendar's first day; then it
 * shows `toText(value)`, reads `parse(text)` back (tolerant, with a
 * translated message on error) and checks `validate(value)`.
 *
 * The labels the kit shows (required, invalid values, Choose…, Pick a date,
 * collection buttons, bulk feedback) live here in English and French and are
 * overridable per key by the host's translations.
 */

import {
  type ColumnValueFormat,
  type ResolvedValueFormat,
  resolveValueFormat,
  type ValueEditorKind,
  type ValueFormatDefaults,
  type ValueParseError,
} from "./value-format";

// Labels ---------------------------------------------------------------------

const FIELD_LABELS = {
  "form.required": { en: "{label} is required", fr: "{label} est obligatoire" },
  "form.invalid": { en: "Invalid {label}", fr: "{label} invalide" },
  "form.min": {
    en: "{label} must be at least {min}",
    fr: "{label} doit être supérieur ou égal à {min}",
  },
  "form.max": {
    en: "{label} must be at most {max}",
    fr: "{label} doit être inférieur ou égal à {max}",
  },
  "inline.invalid_value": { en: "Invalid value", fr: "Valeur invalide" },
  "inline.save_failed": {
    en: "The change could not be saved",
    fr: "La modification n’a pas pu être enregistrée",
  },
  "inline.validation_failed": {
    en: "Check this value",
    fr: "Vérifiez cette valeur",
  },
  "inline.expects_list": {
    en: "Choose one or more values",
    fr: "Choisissez une ou plusieurs valeurs",
  },
  "fields.number": {
    en: "Enter a number, e.g. {example}",
    fr: "Saisissez un nombre, par ex. {example}",
  },
  "fields.date": {
    en: "Enter a date as {placeholder}",
    fr: "Saisissez une date au format {placeholder}",
  },
  "fields.time": {
    en: "Enter a time as hh:mm",
    fr: "Saisissez une heure au format hh:mm",
  },
  "fields.duration": {
    en: "Enter a duration, e.g. 1 h 30 min",
    fr: "Saisissez une durée, par ex. 1 h 30 min",
  },
  "fields.invalid": { en: "Invalid value", fr: "Valeur invalide" },
  "fields.min": { en: "Enter {min} or more", fr: "Saisissez au moins {min}" },
  "fields.max": { en: "Enter {max} or less", fr: "Saisissez au plus {max}" },
  "fields.range": {
    en: "Between {min} and {max}",
    fr: "Entre {min} et {max}",
  },
  "fields.atLeast": { en: "{min} or more", fr: "{min} minimum" },
  "fields.atMost": { en: "{max} or less", fr: "{max} maximum" },
  "fields.timeZone": { en: "Time zone: {zone}", fr: "Fuseau : {zone}" },
  "fields.choose": { en: "Choose…", fr: "Choisir…" },
  "fields.pickDate": { en: "Pick a date", fr: "Choisir une date" },
  "fields.openCalendar": {
    en: "Open the calendar",
    fr: "Ouvrir le calendrier",
  },
  "fields.today": { en: "Today", fr: "Aujourd’hui" },
  "fields.clear": { en: "Clear", fr: "Effacer" },
  "fields.noMatch": { en: "No match", fr: "Aucun résultat" },
  "fields.search": { en: "Search…", fr: "Rechercher…" },
  "fields.on": { en: "On", fr: "Activé" },
  "fields.off": { en: "Off", fr: "Désactivé" },
  select_placeholder: { en: "Select…", fr: "Sélectionner…" },
  new_item_placeholder: { en: "New item", fr: "Nouvel élément" },
  "categories.add_new": { en: "Add new", fr: "Ajouter" },
  "value.string_placeholder": {
    en: "Enter a value",
    fr: "Saisissez une valeur",
  },
  "value.enabled": { en: "Enabled", fr: "Activé" },
  "value.disabled": { en: "Disabled", fr: "Désactivé" },
  "value.json_placeholder": { en: '{"key": "value"}', fr: '{"clé": "valeur"}' },
  "value.number_placeholder": {
    en: "Enter a number",
    fr: "Saisissez un nombre",
  },
  "value_types.boolean": { en: "Yes / No", fr: "Oui / Non" },
  "value_types.number": { en: "Number", fr: "Nombre" },
  "value_types.string": { en: "Text", fr: "Texte" },
  "value_types.json": { en: "JSON", fr: "JSON" },
  "value_types.select_placeholder": {
    en: "Select a type",
    fr: "Choisir un type",
  },
  "collection.actions": { en: "Actions", fr: "Actions" },
  "collection.add": { en: "Add", fr: "Ajouter" },
  "collection.addTitle": { en: "Add {item}", fr: "Ajouter : {item}" },
  "collection.editTitle": { en: "Edit {item}", fr: "Modifier : {item}" },
  "collection.addItem": { en: "Add item", fr: "Ajouter un élément" },
  "collection.cancel": { en: "Cancel", fr: "Annuler" },
  "collection.deleteItem": { en: "Delete", fr: "Supprimer" },
  "collection.editItem": { en: "Edit", fr: "Modifier" },
  "collection.empty": { en: "No items", fr: "Aucun élément" },
  "collection.emptyOf": {
    en: "No {item} yet.",
    fr: "Aucun élément pour l’instant.",
  },
  "collection.moveDown": { en: "Move down", fr: "Descendre" },
  "collection.moveUp": { en: "Move up", fr: "Monter" },
  "collection.save": { en: "Save", fr: "Enregistrer" },
  "bulk.noChanges": {
    en: "No changes to apply",
    fr: "Aucune modification à appliquer",
  },
  "bulk.updateFailed": {
    en: "Failed to update items",
    fr: "La mise à jour des éléments a échoué",
  },
  "bulk.updatedOne": {
    en: "Updated 1 item",
    fr: "1 élément mis à jour",
  },
  "bulk.updatedMany": {
    en: "Updated {count} items",
    fr: "{count} éléments mis à jour",
  },
  "bulk.noRows": { en: "No rows selected", fr: "Aucune ligne sélectionnée" },
  "bulk.noIds": {
    en: "No valid IDs found for update",
    fr: "Aucun identifiant valide à mettre à jour",
  },
  "bulk.keepPlaceholder": {
    en: "Leave empty to keep current value",
    fr: "Laisser vide pour garder la valeur actuelle",
  },
  "form.close": { en: "Close", fr: "Fermer" },
  "form.loading": { en: "Loading…", fr: "Chargement…" },
  "form.retry": { en: "Retry", fr: "Réessayer" },
  "form.saving": { en: "Saving…", fr: "Enregistrement…" },
  "form.save": { en: "Save", fr: "Enregistrer" },
  "form.cancel": { en: "Cancel", fr: "Annuler" },
  "form.create": { en: "Create", fr: "Créer" },
  "form.edit": { en: "Edit", fr: "Modifier" },
  "form.creating": { en: "Creating…", fr: "Création…" },
  "form.updating": { en: "Updating…", fr: "Mise à jour…" },
  "form.createError": { en: "Failed to create", fr: "La création a échoué" },
  "form.updateError": {
    en: "Failed to update",
    fr: "La mise à jour a échoué",
  },
} as const;

export type FieldLabelKey = keyof typeof FIELD_LABELS;

/** A host translation lookup: the translated text, or the fallback. */
export type FieldTranslate = (key: string, fallback: string) => string;

const TEMPLATE_PARAM = /\{(\w+)\}/g;

const isFrench = (locale: string | undefined) =>
  (locale ?? "en").toLowerCase().startsWith("fr");

/** The built-in English or French text of a kit label. */
export function defaultFieldLabel(key: FieldLabelKey, locale?: string): string {
  const label = FIELD_LABELS[key];
  return isFrench(locale) ? label.fr : label.en;
}

/**
 * A kit label in the table's language, overridable by the host's
 * translation of the same key (`form.required`, `fields.pickDate`…), with
 * `{label}`, `{min}`… filled in. Never shows a raw key.
 */
export function fieldLabel(
  key: FieldLabelKey,
  locale?: string,
  translate?: FieldTranslate,
  params: Record<string, number | string | undefined> = {}
): string {
  const fallback = defaultFieldLabel(key, locale);
  const translated = translate?.(key, fallback);
  const template =
    typeof translated === "string" && translated && translated !== key
      ? translated
      : fallback;
  return template.replace(TEMPLATE_PARAM, (match, name: string) =>
    params[name] === undefined ? match : String(params[name])
  );
}

/**
 * A translate function over a host translations object, flat
 * (`{ "form.required": … }`, the Vue shape) or nested
 * (`{ form: { required: … } }`, the React shape).
 */
export function translationLookup(
  translations: unknown
): FieldTranslate | undefined {
  if (!translations || typeof translations !== "object") {
    return;
  }
  const source = translations as Record<string, unknown>;
  return (key, fallback) => {
    const flat = source[key];
    if (typeof flat === "string") {
      return flat;
    }
    let node: unknown = source;
    for (const part of key.split(".")) {
      node =
        node && typeof node === "object"
          ? (node as Record<string, unknown>)[part]
          : undefined;
    }
    return typeof node === "string" ? node : fallback;
  };
}

// Editors --------------------------------------------------------------------

/** Where an editor is shown. */
export type FieldEditorSurface = "bulk" | "filter" | "form" | "inline";

/** The editor families of the kit. Formats give number, date and time kinds. */
export type FieldEditorKind =
  | ValueEditorKind
  | "boolean"
  | "json"
  | "location"
  | "multiSelect"
  | "select"
  | "url";

export type FieldParseResult =
  | { ok: true; value: unknown }
  | { ok: false; error: ValueParseError; message: string };

/** Everything an editor of one column needs, the same on every surface. */
export interface FieldEditorSpec {
  surface: FieldEditorSurface;
  kind: FieldEditorKind;
  locale: string;
  /** The column's resolved value format, for number and date kinds. */
  format?: ResolvedValueFormat;
  inputMode: "decimal" | "numeric" | "text";
  prefix?: string;
  suffix?: string;
  decimals?: number;
  step?: number;
  min?: number;
  max?: number;
  /** Expected text shape (`jj/mm/aaaa hh:mm`), as a placeholder. */
  placeholder?: string;
  timeZone?: string;
  /** First day of the calendar's week (0 = Sunday). */
  weekStartsOn: number;
  /** Bounds and zone, shown before typing ("Between 0 and 100"). */
  hint?: string;
  /** The text the editor starts from. */
  toText: (value: unknown) => string;
  /** Typed text read back into a value, with a translated message on error. */
  parse: (text: string) => FieldParseResult;
  /** Bounds check of a value; a translated message when it is out of range. */
  validate: (value: unknown) => string | undefined;
  /** The value as the column shows it. */
  display: (value: unknown) => string;
}

/** The parts of a column the kit reads, in either edition. */
export interface FieldKitColumn extends ColumnValueFormat {
  id?: string;
  header?: string;
}

export interface ResolveFieldEditorInput {
  surface: FieldEditorSurface;
  locale?: string;
  row?: Readonly<Record<string, unknown>>;
  defaults?: ValueFormatDefaults;
  translate?: FieldTranslate;
  /** Field bounds that win over the format's (a form field's `min`/`max`). */
  min?: number;
  max?: number;
  step?: number;
}

const KIND_BY_TYPE: Record<string, FieldEditorKind> = {
  boolean: "boolean",
  checkbox: "boolean",
  json: "json",
  location: "location",
  multiSelect: "multiSelect",
  select: "select",
  url: "url",
};

function boundsHint(
  locale: string,
  translate: FieldTranslate | undefined,
  min: string | undefined,
  max: string | undefined
): string | undefined {
  if (min !== undefined && max !== undefined) {
    return fieldLabel("fields.range", locale, translate, { min, max });
  }
  if (min !== undefined) {
    return fieldLabel("fields.atLeast", locale, translate, { min });
  }
  if (max !== undefined) {
    return fieldLabel("fields.atMost", locale, translate, { max });
  }
  return;
}

/**
 * The editor of a column on a surface. Number and date columns (and any
 * column with a `valueFormat`) get their format's tolerant parsing, text and
 * bounds; other types get a pass-through text editor of their kind.
 */
export function resolveFieldEditor(
  column: FieldKitColumn | undefined,
  input: ResolveFieldEditorInput
): FieldEditorSpec {
  const locale = input.defaults?.locale ?? input.locale ?? "en";
  const usage = input.surface === "filter" ? "filter" : "edit";
  const format = resolveValueFormat(column, {
    locale,
    row: input.row,
    usage,
    defaults: input.defaults,
  });
  const display = resolveValueFormat(column, {
    locale,
    row: input.row,
    usage: "display",
    defaults: input.defaults,
  });
  const translate = input.translate;
  if (!format) {
    const kind = KIND_BY_TYPE[column?.type ?? ""] ?? "text";
    return {
      surface: input.surface,
      kind,
      locale,
      inputMode: "text",
      weekStartsOn: 1,
      toText: (value) =>
        value === null || value === undefined ? "" : String(value),
      parse: (text) => ({ ok: true, value: text }),
      validate: () => undefined,
      display: (value) =>
        value === null || value === undefined || value === ""
          ? "—"
          : String(value),
    };
  }
  const editor = format.editor;
  const min = input.min ?? editor.min;
  const max = input.max ?? editor.max;
  const shownBound = (bound: number | undefined) =>
    bound === undefined ? undefined : (display ?? format).format(bound);
  const hints = [
    boundsHint(locale, translate, shownBound(min), shownBound(max)),
    editor.kind === "dateTime" && editor.timeZone
      ? fieldLabel("fields.timeZone", locale, translate, {
          zone: editor.timeZone,
        })
      : undefined,
  ].filter(Boolean);
  const validate = (value: unknown): string | undefined => {
    if (typeof value !== "number") {
      return;
    }
    if (min !== undefined && value < min) {
      return fieldLabel("fields.min", locale, translate, {
        min: shownBound(min),
      });
    }
    if (max !== undefined && value > max) {
      return fieldLabel("fields.max", locale, translate, {
        max: shownBound(max),
      });
    }
    return;
  };
  const example = format.editText(1234.5);
  return {
    surface: input.surface,
    kind: editor.kind,
    locale,
    format,
    inputMode: editor.inputMode,
    prefix: editor.prefix,
    suffix: editor.suffix,
    decimals: editor.decimals,
    step: input.step ?? editor.step,
    min,
    max,
    placeholder: editor.placeholder,
    timeZone: editor.timeZone,
    weekStartsOn: editor.weekStartsOn,
    hint: hints.length ? hints.join(" · ") : undefined,
    toText: (value) => format.editText(value),
    parse(text) {
      const result = format.parse(text);
      if (result.ok) {
        const outOfRange = validate(result.value);
        return outOfRange
          ? {
              ok: false,
              error:
                min !== undefined && Number(result.value) < min ? "min" : "max",
              message: outOfRange,
            }
          : result;
      }
      return {
        ok: false,
        error: result.error,
        message: fieldParseMessage(result.error, locale, translate, {
          example,
          placeholder: editor.placeholder,
        }),
      };
    },
    validate,
    display: (value) => (display ?? format).format(value),
  };
}

/** The translated message of a parse error. */
export function fieldParseMessage(
  error: ValueParseError,
  locale?: string,
  translate?: FieldTranslate,
  params: { example?: string; placeholder?: string } = {}
): string {
  switch (error) {
    case "number":
      return fieldLabel("fields.number", locale, translate, {
        example: params.example ?? "1234.5",
      });
    case "date":
      return fieldLabel("fields.date", locale, translate, {
        placeholder: params.placeholder ?? "dd/mm/yyyy",
      });
    case "time":
      return fieldLabel("fields.time", locale, translate);
    case "duration":
      return fieldLabel("fields.duration", locale, translate);
    default:
      return fieldLabel("fields.invalid", locale, translate);
  }
}

/** Whether a field kind is read through a value format (formatted text input). */
export const isFormattedFieldKind = (kind: FieldEditorKind): boolean =>
  kind === "number" ||
  kind === "date" ||
  kind === "dateTime" ||
  kind === "time" ||
  kind === "duration";

/** Calendar shortcuts offered by the shared date input. */
export function todayDay(now: Date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
