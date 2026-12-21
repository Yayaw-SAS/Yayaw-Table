/**
 * Inline editing contract shared by the React and Vue editions: how a cell
 * edits (an anchored panel or in place), the spreadsheet keyboard, the
 * paste and fill plans with their preview, the undo stack, and the labels
 * (English and French, overridable by the host's translations). No React,
 * Vue or DOM dependency: the DOM side lives in `inline-grid.ts`.
 */

import {
  createPermission,
  createPrefill,
  type FieldCreateConfig,
  type FieldCreateOption,
} from "./form-experience";

/** Where a cell's editor opens: an anchored panel (default) or in the cell. */
export type InlineEditSurface = "popover" | "cell";
/** When editable cells show their outline: on hover and focus, or always. */
export type InlineEditHint = "hover" | "always";
/** When a change is sent: after a pause while typing, or only once confirmed. */
export type InlineEditSaveMode = "debounce" | "confirm";

/** The panel is never narrower than this, whatever the column width. */
export const INLINE_PANEL_MIN_WIDTH = 280;
/** A save still running after this long shows the "Sending…" indicator. */
export const INLINE_SLOW_SAVE_MS = 600;
/** How long a saved cell stays lit. */
export const INLINE_SAVED_FLASH_MS = 1600;
/** How long a change can be undone (toast action and Ctrl/⌘+Z). */
export const INLINE_UNDO_MS = 10_000;
/** Rows listed in a paste or fill preview; the rest are counted. */
export const INLINE_PREVIEW_ROWS = 5;

/** The table- and column-level options this contract reads. */
export interface InlineEditBehaviorInput {
  surface?: InlineEditSurface;
  hint?: InlineEditHint;
  saveMode?: InlineEditSaveMode;
  paste?: boolean;
  fill?: boolean;
  undo?: boolean;
}

export interface InlineEditBehavior {
  surface: InlineEditSurface;
  hint: InlineEditHint;
  saveMode: InlineEditSaveMode;
  paste: boolean;
  fill: boolean;
  undo: boolean;
}

/**
 * The behavior of a column's inline editor: the column's options win over
 * the table's. Defaults: an anchored panel, the outline on hover, a save
 * after the table's `debounceMs` pause (as before), paste, fill and undo on.
 */
export function resolveInlineEditBehavior(
  table?: InlineEditBehaviorInput | null,
  column?: InlineEditBehaviorInput | null
): InlineEditBehavior {
  return {
    surface: column?.surface ?? table?.surface ?? "popover",
    hint: column?.hint ?? table?.hint ?? "hover",
    saveMode: column?.saveMode ?? table?.saveMode ?? "debounce",
    paste: column?.paste ?? table?.paste ?? true,
    fill: column?.fill ?? table?.fill ?? true,
    undo: column?.undo ?? table?.undo ?? true,
  };
}

/** Editors that open no panel: a boolean flips in one click, places and tags keep their own floating editor. */
const CELL_ONLY_EDITORS = new Set(["boolean", "location", "tags"]);

/** Whether an editor opens in the anchored panel. */
export function inlineEditorUsesPanel(
  surface: InlineEditSurface,
  editor: string
): boolean {
  return surface === "popover" && !CELL_ONLY_EDITORS.has(editor);
}

/** Editors typed as text: a printable key starts them with that key, Backspace clears them. */
const TYPED_EDITORS = new Set([
  "text",
  "textarea",
  "number",
  "date",
  "datetime",
  "url",
  "json",
]);

/** Whether an editor is typed as text. */
export const inlineEditorIsTyped = (editor: string): boolean =>
  TYPED_EDITORS.has(editor);

/** Editors whose Enter adds a line: Ctrl/⌘+Enter saves them. */
export const inlineEditorIsMultiline = (editor: string): boolean =>
  editor === "textarea" || editor === "json";

/** The keys an inline handler reads from a keyboard event. */
export interface InlineKeyInput {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
  isComposing?: boolean;
}

/** What a key does on a focused cell that is not editing. */
export type InlineCellKeyAction =
  | "edit"
  | "type"
  | "clear"
  | "toggle"
  | "up"
  | "down"
  | "left"
  | "right"
  | "fill-extend"
  | "fill-shrink"
  | "fill-apply"
  | "fill-cancel"
  | null;

const hasModifier = (event: InlineKeyInput) =>
  Boolean(event.ctrlKey || event.metaKey);

const ARROW_ACTIONS: Record<string, InlineCellKeyAction> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
};

/** Shift+↓/↑ size a fill range; Ctrl/⌘+D applies it, Escape drops it. */
function fillKeyAction(
  event: InlineKeyInput,
  options: { fill?: boolean; filling?: boolean }
): InlineCellKeyAction {
  const { key } = event;
  if (options.fill && event.shiftKey && !hasModifier(event)) {
    if (key === "ArrowDown") {
      return "fill-extend";
    }
    if (key === "ArrowUp") {
      return "fill-shrink";
    }
  }
  if (!options.filling) {
    return null;
  }
  if (hasModifier(event) && key.toLowerCase() === "d") {
    return "fill-apply";
  }
  return key === "Escape" ? "fill-cancel" : null;
}

/** Keys that start an editor: Enter/F2, typing, clearing; Space flips a boolean. */
function startKeyAction(
  event: InlineKeyInput,
  editor: string
): InlineCellKeyAction {
  const { key } = event;
  if (editor === "boolean") {
    return key === "Enter" || key === " " || key === "F2" ? "toggle" : null;
  }
  if (key === "Enter" || key === "F2") {
    return "edit";
  }
  if (!inlineEditorIsTyped(editor) || hasModifier(event)) {
    return null;
  }
  if (key === "Backspace" || key === "Delete") {
    return "clear";
  }
  return key.length === 1 && !event.altKey ? "type" : null;
}

/**
 * The spreadsheet keyboard of a focused cell: arrows move, Enter or F2 edit,
 * typing starts the editor with that key, Backspace/Delete edit an empty
 * value, Space or Enter flip a boolean, Shift+↓/↑ size a fill range and
 * Ctrl/⌘+D fills it.
 */
export function inlineCellKeyAction(
  event: InlineKeyInput,
  editor: string,
  options: { fill?: boolean; filling?: boolean } = {}
): InlineCellKeyAction {
  if (event.isComposing) {
    return null;
  }
  const fill = fillKeyAction(event, options);
  if (fill) {
    return fill;
  }
  const plainKey = !(hasModifier(event) || event.shiftKey || event.altKey);
  const arrow = Object.hasOwn(ARROW_ACTIONS, event.key)
    ? ARROW_ACTIONS[event.key]
    : null;
  if (arrow && plainKey) {
    return arrow;
  }
  return startKeyAction(event, editor);
}

/** What a key does inside an open editor. */
export type InlineEditorKeyAction =
  | "commit"
  | "commit-next"
  | "commit-previous"
  | "cancel"
  | null;

/**
 * Keys of an open editor: Enter saves (Ctrl/⌘+Enter in multi-line text, where
 * Enter adds a line), Tab saves and moves to the next cell, Shift+Tab to the
 * previous one, Escape cancels.
 */
export function inlineEditorKeyAction(
  event: InlineKeyInput,
  editor: string
): InlineEditorKeyAction {
  if (event.isComposing) {
    return null;
  }
  if (event.key === "Escape") {
    return "cancel";
  }
  if (event.key === "Tab" && !hasModifier(event) && !event.altKey) {
    return event.shiftKey ? "commit-previous" : "commit-next";
  }
  if (event.key !== "Enter" || event.shiftKey) {
    return null;
  }
  if (inlineEditorIsMultiline(editor) && !hasModifier(event)) {
    return null;
  }
  return "commit";
}

/** Whether Ctrl/⌘+Z (without Shift) was pressed. */
export const isInlineUndoKey = (event: InlineKeyInput): boolean =>
  hasModifier(event) &&
  !event.shiftKey &&
  !event.altKey &&
  event.key.toLowerCase() === "z";

// Paste and fill ---------------------------------------------------------------

interface ClipboardState {
  values: string[];
  cell: string;
  quoted: boolean;
  column: number;
}

const endClipboardLine = (state: ClipboardState) => {
  state.values.push(state.cell);
  state.cell = "";
  state.column = 0;
};

/** The length of the line break at `index` (CRLF, LF or CR), 0 when none. */
const lineBreakLength = (text: string, index: number): number => {
  if (text[index] === "\r") {
    return text[index + 1] === "\n" ? 2 : 1;
  }
  return text[index] === "\n" ? 1 : 0;
};

/** Reads at `index` inside a quoted cell; returns the characters used. */
function readQuotedClipboard(
  state: ClipboardState,
  text: string,
  index: number
): number {
  const char = text[index] ?? "";
  if (char === '"' && text[index + 1] === '"') {
    if (state.column === 0) {
      state.cell += '"';
    }
    return 2;
  }
  if (char === '"') {
    state.quoted = false;
  } else if (state.column === 0) {
    state.cell += char;
  }
  return 1;
}

/** Reads at `index` outside quotes; returns the characters used. */
function readPlainClipboard(
  state: ClipboardState,
  text: string,
  index: number
): number {
  const char = text[index] ?? "";
  if (char === '"' && state.column === 0 && state.cell === "") {
    state.quoted = true;
    return 1;
  }
  if (char === "\t") {
    state.column += 1;
    return 1;
  }
  const lineBreak = lineBreakLength(text, index);
  if (lineBreak > 0) {
    endClipboardLine(state);
    return lineBreak;
  }
  if (state.column === 0) {
    state.cell += char;
  }
  return 1;
}

/**
 * The values of one spreadsheet column copied to the clipboard: one per
 * line, the first cell of each line (tab-separated), quotes of cells holding
 * line breaks or tabs removed. A trailing empty line is ignored.
 */
export function parseClipboardColumn(text: string): string[] {
  const state: ClipboardState = {
    values: [],
    cell: "",
    quoted: false,
    column: 0,
  };
  let index = 0;
  while (index < text.length) {
    index += state.quoted
      ? readQuotedClipboard(state, text, index)
      : readPlainClipboard(state, text, index);
  }
  if (state.cell !== "" || state.column > 0) {
    endClipboardLine(state);
  }
  return state.values.map((value) => value.trim());
}

/** One row of a paste or fill plan. */
export interface InlineBatchItem {
  /** Stable key of the target cell (row id and column). */
  key: string;
  /** The value shown before the change. */
  before: string;
  /** The value shown after it. */
  after: string;
  /** The value to save, read with the target cell's format. */
  value?: unknown;
  /** The previous value, saved again by an undo. */
  previous?: unknown;
  /** Why the target refuses the value (translated). */
  error?: string;
  /** Whether the saved value differs from the current one. */
  changed: boolean;
}

export interface InlineBatchSummary {
  /** Targets that will change. */
  changing: number;
  /** Targets that refuse their value. */
  rejected: number;
  /** Targets that already hold their value. */
  unchanged: number;
  /** Values left over because there are fewer rows below. */
  skipped: number;
}

/** Counts of a paste or fill plan, for its preview. */
export function summarizeInlineBatch(
  items: readonly InlineBatchItem[],
  valueCount = items.length
): InlineBatchSummary {
  let changing = 0;
  let rejected = 0;
  let unchanged = 0;
  for (const item of items) {
    if (item.error) {
      rejected += 1;
    } else if (item.changed) {
      changing += 1;
    } else {
      unchanged += 1;
    }
  }
  return {
    changing,
    rejected,
    unchanged,
    skipped: Math.max(0, valueCount - items.length),
  };
}

/** The items a plan saves: changed and accepted. */
export const inlineBatchChanges = (
  items: readonly InlineBatchItem[]
): InlineBatchItem[] => items.filter((item) => item.changed && !item.error);

const BOOLEAN_TEXT: Record<string, boolean> = {
  true: true,
  false: false,
  yes: true,
  no: false,
  oui: true,
  non: false,
  vrai: true,
  faux: false,
  "1": true,
  "0": false,
  x: true,
  "✓": true,
  "√": true,
};

/** Text read as a boolean ("oui", "TRUE", "1", "✓"); `undefined` when it is not one. */
export function parseBooleanText(text: string): boolean | undefined {
  const key = text.trim().toLowerCase();
  if (key === "") {
    return false;
  }
  return BOOLEAN_TEXT[key];
}

/** The option a pasted label or value names (case and accents ignored). */
export function matchOptionText<
  TOption extends { label: string; value: unknown; disabled?: boolean },
>(text: string, options: readonly TOption[]): TOption | undefined {
  const wanted = foldText(text);
  if (!wanted) {
    return;
  }
  return (
    options.find((option) => foldText(option.label) === wanted) ??
    options.find((option) => foldText(String(option.value)) === wanted)
  );
}

const DIACRITICS = /[̀-ͯ]/g;
const LIST_SEPARATOR = /[;,\n]/;

/** Text without case or accents, to compare labels. */
export const foldText = (text: string): string =>
  text.normalize("NFD").replace(DIACRITICS, "").trim().toLowerCase();

/** A pasted list ("A, B; C") split into its labels. */
export const splitListText = (text: string): string[] =>
  text
    .split(LIST_SEPARATOR)
    .map((part) => part.trim())
    .filter(Boolean);

/** The result of reading pasted text with a cell's editor. */
export type InlineTextParse =
  | { ok: true; value: unknown }
  | { ok: false; reason: "option" | "boolean" | "json" | "url" };

const HTTP_URL = /^https?:\/\/\S+$/i;

interface InlineOption {
  label: string;
  value: unknown;
  disabled?: boolean;
}

const parseSelectText = (
  text: string,
  options: readonly InlineOption[]
): InlineTextParse => {
  if (!text) {
    return { ok: true, value: null };
  }
  const option = matchOptionText(text, options);
  return option && !option.disabled
    ? { ok: true, value: option.value }
    : { ok: false, reason: "option" };
};

const parseListText = (
  text: string,
  options: readonly InlineOption[]
): InlineTextParse => {
  const values: unknown[] = [];
  for (const part of splitListText(text)) {
    const option = matchOptionText(part, options);
    if (!option || option.disabled) {
      return { ok: false, reason: "option" };
    }
    if (!values.some((value) => Object.is(value, option.value))) {
      values.push(option.value);
    }
  }
  return { ok: true, value: values };
};

const parseJsonText = (text: string): InlineTextParse => {
  if (!text) {
    return { ok: true, value: null };
  }
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false, reason: "json" };
  }
};

const parseBooleanCell = (text: string): InlineTextParse => {
  const value = parseBooleanText(text);
  return value === undefined
    ? { ok: false, reason: "boolean" }
    : { ok: true, value };
};

const parseUrlText = (text: string): InlineTextParse =>
  !text || HTTP_URL.test(text)
    ? { ok: true, value: text }
    : { ok: false, reason: "url" };

const TEXT_READERS: Record<
  string,
  (text: string, options: readonly InlineOption[]) => InlineTextParse
> = {
  boolean: parseBooleanCell,
  select: parseSelectText,
  multiSelect: parseListText,
  json: parseJsonText,
  url: parseUrlText,
};

/**
 * Pasted text read by an editor that is not typed in a format: options by
 * label or value, booleans, JSON, links. Typed numbers and dates are read
 * by the field kit of each edition.
 */
export function parseInlineText<TOption extends InlineOption>(
  text: string,
  editor: string,
  options: readonly TOption[] = []
): InlineTextParse {
  const trimmed = text.trim();
  const read = Object.hasOwn(TEXT_READERS, editor)
    ? TEXT_READERS[editor]
    : undefined;
  return read ? read(trimmed, options) : { ok: true, value: trimmed };
}

/** The label key of a pasted-text refusal. */
export const INLINE_TEXT_ERROR_LABEL = {
  option: "inline.unknown_option",
  boolean: "inline.invalid_boolean",
  json: "inline.invalid_json",
  url: "inline.invalid_url",
} as const satisfies Record<
  Extract<InlineTextParse, { ok: false }>["reason"],
  InlineLabelKey
>;

/** Whether two cell values are the same (arrays and objects by content). */
export function inlineValuesEqual(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) {
    return true;
  }
  const empty = (value: unknown) =>
    value === null || value === undefined || value === "";
  if (empty(left) && empty(right)) {
    return true;
  }
  try {
    return JSON.stringify(left) === JSON.stringify(right);
  } catch {
    return false;
  }
}

/** A list with `value` moved first: the first item of a list is its main one. */
export function withPrimaryFirst<T>(values: readonly T[], value: T): T[] {
  const index = values.findIndex((item) => Object.is(item, value));
  if (index <= 0) {
    return [...values];
  }
  return [value, ...values.filter((_, position) => position !== index)];
}

// Undo -------------------------------------------------------------------------

/** A change that can be undone. */
export interface InlineUndoEntry {
  /** Toast text ("Price updated"). */
  message: string;
  /** Saves the previous values again. */
  undo: () => Promise<unknown> | unknown;
  /** When the change was made (ms). */
  at: number;
}

export interface InlineUndoStack {
  push: (entry: Omit<InlineUndoEntry, "at">, now?: number) => InlineUndoEntry;
  /** The latest change still undoable, removed from the stack. */
  pop: (now?: number) => InlineUndoEntry | undefined;
  /** Forgets a change (undone from its toast). */
  remove: (entry: InlineUndoEntry) => void;
  size: () => number;
}

/** The changes of a page that Ctrl/⌘+Z can still undo, latest last. */
export function createInlineUndoStack(limit = 20): InlineUndoStack {
  const entries: InlineUndoEntry[] = [];
  return {
    push(entry, now = Date.now()) {
      const stored = { ...entry, at: now };
      entries.push(stored);
      if (entries.length > limit) {
        entries.shift();
      }
      return stored;
    },
    pop(now = Date.now()) {
      while (entries.length > 0) {
        const entry = entries.pop();
        if (entry && now - entry.at <= INLINE_UNDO_MS) {
          return entry;
        }
      }
      return;
    },
    remove(entry) {
      const index = entries.indexOf(entry);
      if (index >= 0) {
        entries.splice(index, 1);
      }
    },
    size: () => entries.length,
  };
}

// Labels -----------------------------------------------------------------------

const INLINE_LABELS = {
  "inline.panel_hint": {
    en: "Enter to save · Tab next · Esc to cancel",
    fr: "Entrée pour valider · Tab suivante · Échap pour annuler",
  },
  "inline.panel_hint_multiline": {
    en: "Ctrl/⌘+Enter to save · Esc to cancel",
    fr: "Ctrl/⌘+Entrée pour valider · Échap pour annuler",
  },
  "inline.read_only": { en: "Read-only", fr: "Lecture seule" },
  "inline.not_editable": {
    en: "This field cannot be edited inline.",
    fr: "Ce champ ne peut pas être modifié dans le tableau.",
  },
  "inline.edit_in_record": {
    en: "{label} is not edited in the table: open the record to change it.",
    fr: "{label} ne se modifie pas dans le tableau : ouvrez la fiche pour le changer.",
  },
  "inline.changed": { en: "{label} updated", fr: "{label} modifié" },
  "inline.changed_many": {
    en: "{count} values updated",
    fr: "{count} valeurs modifiées",
  },
  "inline.undo": { en: "Undo", fr: "Annuler" },
  "inline.undone": { en: "Change undone", fr: "Modification annulée" },
  "inline.sending": { en: "Sending…", fr: "Envoi…" },
  "inline.batch_one": {
    en: "1 value will change",
    fr: "1 valeur va changer",
  },
  "inline.batch_many": {
    en: "{count} values will change",
    fr: "{count} valeurs vont changer",
  },
  "inline.batch_none": {
    en: "No value will change",
    fr: "Aucune valeur ne change",
  },
  "inline.batch_rejected": {
    en: "{count} refused",
    fr: "{count} refusée(s)",
  },
  "inline.batch_skipped": {
    en: "{count} ignored: no more rows below",
    fr: "{count} ignorée(s) : plus de lignes en dessous",
  },
  "inline.batch_more": { en: "and {count} more", fr: "et {count} de plus" },
  "inline.batch_failed": {
    en: "{count} could not be saved",
    fr: "{count} n’ont pas pu être enregistrée(s)",
  },
  "inline.paste_title": { en: "Paste", fr: "Coller" },
  "inline.fill_title": { en: "Fill down", fr: "Recopier vers le bas" },
  "inline.fill_handle": {
    en: "Drag to fill down (Shift+↓ then Ctrl/⌘+D)",
    fr: "Faire glisser pour recopier (Maj+↓ puis Ctrl/⌘+D)",
  },
  "inline.apply": { en: "Apply", fr: "Appliquer" },
  "inline.cancel": { en: "Cancel", fr: "Annuler" },
  "inline.invalid_json": {
    en: "Invalid JSON: check the quotes, commas and braces",
    fr: "JSON invalide : vérifiez les guillemets, virgules et accolades",
  },
  "inline.invalid_url": {
    en: "Enter a web address starting with https://",
    fr: "Saisissez une adresse web commençant par https://",
  },
  "inline.invalid_boolean": {
    en: "Enter yes or no",
    fr: "Saisissez oui ou non",
  },
  "inline.unknown_option": {
    en: "Choose one of the listed values",
    fr: "Choisissez une des valeurs proposées",
  },
  "inline.invalid_location": {
    en: "Enter an address or coordinates",
    fr: "Saisissez une adresse ou des coordonnées",
  },
  "inline.primary": { en: "Main", fr: "Principal" },
  "inline.make_primary": {
    en: "Make {label} the main one",
    fr: "Faire de {label} l’élément principal",
  },
  "inline.edit_label": { en: "Edit {label}", fr: "Modifier {label}" },
} as const;

export type InlineLabelKey = keyof typeof INLINE_LABELS;

/** A host translation lookup: the translated text, or the fallback. */
export type InlineTranslate = (key: string, fallback: string) => string;

const TEMPLATE_PARAM = /\{(\w+)\}/g;

/**
 * An inline label in the table's language, overridable by the host's
 * translation of the same key, with `{label}`, `{count}` filled in.
 */
export function inlineLabel(
  key: InlineLabelKey,
  locale?: string,
  translate?: InlineTranslate,
  params: Record<string, number | string | undefined> = {}
): string {
  const label = INLINE_LABELS[key];
  const fallback = (locale ?? "en").toLowerCase().startsWith("fr")
    ? label.fr
    : label.en;
  const translated = translate?.(key, fallback);
  const template =
    typeof translated === "string" && translated && translated !== key
      ? translated
      : fallback;
  return template.replace(TEMPLATE_PARAM, (match, name: string) =>
    params[name] === undefined ? match : String(params[name])
  );
}

/** The preview headline of a plan ("3 values will change"). */
export function inlineBatchHeadline(
  summary: InlineBatchSummary,
  locale?: string,
  translate?: InlineTranslate
): string {
  if (summary.changing === 0) {
    return inlineLabel("inline.batch_none", locale, translate);
  }
  return summary.changing === 1
    ? inlineLabel("inline.batch_one", locale, translate)
    : inlineLabel("inline.batch_many", locale, translate, {
        count: summary.changing,
      });
}

/**
 * The cell's "Create “text”" entry from the same `create` config a form field
 * takes (`field.create`): its rights, prefill and `onCreate`, with the row
 * (`inlineEdit.create`) or the form context (`field.create`) as context. A
 * column's own `onCreateOption` wins; a refused or absent creation offers
 * nothing in the cell.
 */
export function inlineCreateOption<TContext>(
  create: FieldCreateConfig<TContext> | undefined,
  context: TContext
):
  | ((label: string, signal: AbortSignal) => Promise<FieldCreateOption>)
  | undefined {
  const onCreate = create?.onCreate;
  const allowed = createPermission(create, context) === "allowed";
  if (!(create && onCreate && allowed)) {
    return;
  }
  return async (label, signal) =>
    await onCreate(
      { label: label.trim(), values: createPrefill(create, label, context) },
      context,
      signal
    );
}
