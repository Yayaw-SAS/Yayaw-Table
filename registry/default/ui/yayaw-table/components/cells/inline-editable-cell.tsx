"use client";

import {
  AlignLeft,
  Braces,
  Calendar,
  CalendarClock,
  ChevronDown,
  Hash,
  Link,
  ListChecks,
  LoaderCircle,
  type LucideIcon,
  MapPin,
  PencilLine,
  Star,
  Tag,
} from "lucide-react";
import type {
  ClipboardEvent,
  KeyboardEvent,
  MouseEvent,
  ReactNode,
  PointerEvent as ReactPointerEvent,
} from "react";
import {
  memo,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import { toast } from "sonner";
import {
  Combobox,
  ComboboxChip,
  ComboboxChips,
  ComboboxChipsInput,
  ComboboxEmpty,
  ComboboxItem,
  ComboboxList,
  useComboboxAnchor,
} from "@/components/ui/combobox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { InlineEditEditor, InlineEditOption } from "../../config/helpers";
import {
  type InlineEditColumnRuntimeConfig,
  type InlineEditCommitResult,
  type InlineEditValidationSchema,
  parseInlineEditValue,
  resolveInlineEditOptions,
  resolveInlineEditor,
  useInlineEditRuntime,
  validateInlineEditValue,
} from "../../hooks/use-inline-edit-runtime";
import {
  type RemoteOptionSearch as InlineOptionSearch,
  persistedOption,
  rememberOptions,
  useRemoteOptionSearch,
} from "../../hooks/use-remote-option-search";
import { useTranslations } from "../../providers/table-provider";
import { useTagCatalog } from "../../providers/tag-catalog-provider";
import type { Cell } from "../../tanstack";
import type { FieldKitColumn } from "../../utils/field-kit";
import { filterMenuText } from "../../utils/filter-menu";
import { formLabel } from "../../utils/form-view";
import {
  foldText,
  INLINE_SAVED_FLASH_MS,
  INLINE_SLOW_SAVE_MS,
  INLINE_TEXT_ERROR_LABEL,
  type InlineBatchItem,
  type InlineEditHint,
  type InlineEditSurface,
  type InlineLabelKey,
  inlineCellKeyAction,
  inlineCreateOption,
  inlineEditorIsMultiline,
  inlineEditorKeyAction,
  inlineEditorUsesPanel,
  inlineLabel,
  parseClipboardColumn,
  parseInlineText,
  resolveInlineEditBehavior,
  withPrimaryFirst,
} from "../../utils/inline-edit";
import {
  adjacentInlineCell,
  applyInlineBatch,
  focusInlineCell,
  type InlineCellHandle,
  inlineCellOf,
  inlineCellsBelow,
  inlineCellsDownTo,
  inlineHandlesOf,
  markInlineFillTargets,
  planInlineFill,
  planInlinePaste,
  registerInlineCell,
  revertInlineBatch,
} from "../../utils/inline-grid";
import type { LayerDismissReason } from "../../utils/layers";
import {
  type InlineEditorIcon,
  inlineEditorIcon,
  LONG_OPTION_LIST,
  OPTION_RENDER_LIMIT,
  optionControlKey,
  optionControlValue,
  resolveDataType,
} from "../../utils/table-contracts";
import { TableTooltip } from "../../utils/table-tooltip";
import { FormattedInput } from "../field-kit/formatted-input";
import {
  useFieldEditor,
  useFieldLabel,
  useFieldTranslate,
} from "../field-kit/use-field-editor";
import type { AnyFieldDefinition } from "../forms/types";
import { ComboboxContent, SelectContent } from "../layers/layered-content";
import { LocationEditor } from "../location/location-editor";
import { OptionIcon } from "../option-icon";
import { TagPicker } from "../tags/tag-picker";
import { ImageCellEditingContext } from "./image-cell";
import { InlineBatchPreview } from "./inline-batch-preview";
import { announceInlineChange } from "./inline-edit-feedback";
import { InlineEditPanel } from "./inline-edit-panel";

/** The open inline panel holding the focused editor, where its list anchors. */
const inlinePanelOf = (): Element | null =>
  typeof document === "undefined"
    ? null
    : (document.activeElement?.closest("[data-inline-panel]") ??
      document.querySelector("[data-inline-panel]"));

/** A single select with a long list opens the searchable list: a plain select draws every option. */
const selectOpensSearch = (
  editor: string,
  searchesOptions: boolean,
  optionCount: number
) => editor === "select" && (searchesOptions || optionCount > LONG_OPTION_LIST);
/** The list draws its first matches only; this many are reached by typing. */
const hiddenMatches = <T,>(
  options: readonly T[],
  matches: (option: T) => boolean
) => Math.max(0, options.filter(matches).length - OPTION_RENDER_LIMIT);

export type { RemoteOptionSearch as InlineOptionSearch } from "../../hooks/use-remote-option-search";

/** The list entry that creates an option from the search text. */
const CREATE_OPTION_ITEM = "__yayaw-create-option__";

interface InlineEditableCellProps<TData extends Record<string, unknown>> {
  /** The table cell; outside a table give `columnId`, `label` and `value`. */
  cell?: Cell<TData, unknown>;
  /** Column id (defaults to the cell's). */
  columnId?: string;
  /** Column label (defaults to the configuration's or the cell header). */
  label?: string;
  /** Current value (defaults to the cell's). */
  value?: unknown;
  /** Row id, unique on the page (defaults to the row's `id`). */
  rowKey?: string;
  inlineConfig: InlineEditColumnRuntimeConfig;
  displayValue: ReactNode;
  rowData: Record<string, unknown>;
  formFieldDefinition?: AnyFieldDefinition;
  schema?: InlineEditValidationSchema;
  optionSearch?: InlineOptionSearch;
  /** Creation from the form field's `create` config (catalogue cells). */
  fieldCreate?: InlineOptionSearch["create"];
  onCommit: (value: unknown) => Promise<InlineEditCommitResult>;
}

const INLINE_EDITOR_ICON_COMPONENTS: Record<InlineEditorIcon, LucideIcon> = {
  braces: Braces,
  calendar: Calendar,
  calendarClock: CalendarClock,
  chevron: ChevronDown,
  hash: Hash,
  link: Link,
  list: ListChecks,
  mapPin: MapPin,
  pencil: PencilLine,
  tag: Tag,
  text: AlignLeft,
};

/** A link shown in the cell keeps opening; the rest of the cell edits. */
const isLinkClick = (target: EventTarget): boolean =>
  target instanceof Element && target.closest("a[href]") !== null;

/** Floats over the cell's end (its start for right-aligned numbers), so it takes no column width or row height; cell actions, when present, end the cell instead. */
function InlineEditorIconChip({
  icon,
  placement,
}: {
  icon: InlineEditorIcon | null;
  placement: "start" | "end";
}) {
  if (!icon) {
    return null;
  }
  const Icon = INLINE_EDITOR_ICON_COMPONENTS[icon];
  return (
    <span
      aria-hidden
      className={cn(
        "pointer-events-none absolute top-1/2 flex -translate-y-1/2 items-center justify-center rounded-[5px] border bg-background p-[0.25em] text-muted-foreground opacity-0 shadow-sm group-hover/inline:opacity-100 group-focus-visible/inline:opacity-100 group-has-[[data-cell-actions]]/inline:hidden",
        placement === "start" ? "start-1" : "end-1"
      )}
      data-inline-icon={icon}
    >
      <Icon className="size-[0.85em]" />
    </span>
  );
}

interface NormalizedSelectOption {
  iconUrl?: string;
  disabled?: boolean;
  label: string;
  value: string;
}

function getEditorCurrentValues(
  editor: InlineEditColumnRuntimeConfig["editor"],
  editorValue: unknown
): string[] {
  if (editor === "multiSelect") {
    if (!Array.isArray(editorValue)) {
      return [];
    }
    return editorValue.map(optionControlKey);
  }

  return [optionControlKey(editorValue)];
}

function normalizeSelectOptions({
  editor,
  editorValue,
  options,
}: {
  editor: InlineEditColumnRuntimeConfig["editor"];
  editorValue: unknown;
  options: InlineEditColumnRuntimeConfig["options"];
}): NormalizedSelectOption[] {
  if (editor !== "select" && editor !== "multiSelect") {
    return [];
  }

  const normalizedOptions = new Map<string, NormalizedSelectOption>();

  for (const option of options) {
    const normalizedValue = optionControlKey(option.value);
    if (normalizedValue.length === 0) {
      continue;
    }

    normalizedOptions.set(normalizedValue, {
      label: option.label,
      value: normalizedValue,
      disabled: option.disabled,
      iconUrl: option.iconUrl,
    });
  }

  const currentValues = getEditorCurrentValues(editor, editorValue);
  for (const currentValue of currentValues) {
    if (currentValue.length === 0 || normalizedOptions.has(currentValue)) {
      continue;
    }

    normalizedOptions.set(currentValue, {
      label: String(optionControlValue(currentValue)),
      value: currentValue,
    });
  }

  return Array.from(normalizedOptions.values());
}

/**
 * Numbers and dates are typed in the column's format, in the table's
 * language ("12 500,5", "15/03/2027"), as in forms: the field kit's editor,
 * with the inline messages in the same language.
 */
function useInlineFieldEditor({
  columnId,
  editor,
  format,
  formFieldDefinition,
  rowData,
  timeZone,
}: {
  columnId: string;
  editor: string;
  format: InlineEditColumnRuntimeConfig["format"];
  formFieldDefinition?: AnyFieldDefinition;
  rowData: Record<string, unknown>;
  timeZone?: string;
}) {
  const label = useFieldLabel();
  const typesFormattedText = ["number", "date", "datetime"].includes(editor);
  const fieldColumn = useMemo<FieldKitColumn | undefined>(() => {
    if (!typesFormattedText) {
      return;
    }
    return {
      ...format,
      id: columnId,
      type: editor === "number" ? "number" : "date",
      withTime: editor === "datetime",
      timeZone,
    };
  }, [columnId, editor, format, timeZone, typesFormattedText]);
  const numberField =
    formFieldDefinition?.type === "number" ? formFieldDefinition : undefined;
  const fieldSpec = useFieldEditor(fieldColumn, {
    surface: "inline",
    row: rowData,
    min: numberField?.min,
    max: numberField?.max,
  });
  const toDraft = useMemo(() => {
    if (!typesFormattedText) {
      return;
    }
    return (value: unknown) => fieldSpec.toText(value);
  }, [fieldSpec, typesFormattedText]);
  const inlineMessages = useMemo(
    () => ({
      invalidNumber: label("inline.invalid_value"),
      invalidDate: label("inline.invalid_value"),
      expectsList: label("inline.expects_list"),
      validationFailed: label("inline.validation_failed"),
      saveFailed: label("inline.save_failed"),
    }),
    [label]
  );
  return { label, typesFormattedText, fieldSpec, toDraft, inlineMessages };
}

/** The text a typed value of an editor that is not formatted is shown as. */
function describePlainValue(
  value: unknown,
  editor: string,
  options: readonly InlineEditOption[],
  yes: string,
  no: string
): string {
  if (value === null || value === undefined || value === "") {
    return "";
  }
  const labelOf = (item: unknown) =>
    options.find((option) => Object.is(option.value, item))?.label ??
    String(item);
  if (editor === "boolean") {
    return value ? yes : no;
  }
  if (Array.isArray(value)) {
    return value.map(labelOf).join(", ");
  }
  if (editor === "select") {
    return labelOf(value);
  }
  if (typeof value === "object") {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  return String(value);
}

/** The label key of a value an editor cannot read. */
const parseErrorLabel = (editor: string): InlineLabelKey | undefined => {
  if (editor === "json") {
    return "inline.invalid_json";
  }
  if (editor === "url") {
    return "inline.invalid_url";
  }
  if (editor === "location") {
    return "inline.invalid_location";
  }
  if (editor === "select" || editor === "multiSelect") {
    return "inline.unknown_option";
  }
  return;
};

const HTTP_URL = /^https?:\/\/\S+$/i;

/** Where the focus goes once an editor closes. */
type FocusAfterClose = "self" | "next" | "previous" | null;

interface BatchState {
  title: string;
  items: InlineBatchItem[];
  handles: InlineCellHandle[];
  valueCount: number;
  busy: boolean;
}

type DraftRead = { ok: true; value: unknown } | { ok: false; message: string };

/** A draft read with the field kit's format (numbers, dates in the reader's language). */
function readTypedDraft(
  fieldSpec: {
    parse: (
      text: string
    ) => { ok: true; value: unknown } | { ok: false; message: string };
    validate: (value: unknown) => string | undefined;
  },
  draft: unknown
): DraftRead {
  const typed = fieldSpec.parse(draft == null ? "" : String(draft));
  if (!typed.ok) {
    return { ok: false, message: typed.message };
  }
  const outOfRange = fieldSpec.validate(typed.value);
  return outOfRange
    ? { ok: false, message: outOfRange }
    : { ok: true, value: typed.value };
}

/** Whether a link draft is not a web address. */
const isInvalidUrlDraft = (editor: string, draft: unknown): boolean =>
  editor === "url" &&
  typeof draft === "string" &&
  draft.trim() !== "" &&
  !HTTP_URL.test(draft.trim());

/** A draft read by its editor: as is (custom), in the field kit's format, or by the editor's parser. */
function readDraft(input: {
  custom: boolean;
  typed: boolean;
  fieldSpec: Parameters<typeof readTypedDraft>[0];
  editor: InlineEditEditor;
  draft: unknown;
  options: InlineEditOption[];
  timeZone?: string;
  invalidUrl: () => string;
  invalid: (key: InlineLabelKey | undefined) => string;
}): DraftRead {
  if (input.custom) {
    return { ok: true, value: input.draft };
  }
  if (input.typed) {
    return readTypedDraft(input.fieldSpec, input.draft);
  }
  if (isInvalidUrlDraft(input.editor, input.draft)) {
    return { ok: false, message: input.invalidUrl() };
  }
  const parsed = parseInlineEditValue({
    editor: input.editor,
    rawValue: input.draft,
    options: input.options,
    timeZone: input.timeZone,
  });
  return parsed.success
    ? { ok: true, value: parsed.value }
    : { ok: false, message: input.invalid(parseErrorLabel(input.editor)) };
}

/** Moves the focus to the next editable cell in a direction; whether it moved. */
function moveToAdjacentCell(
  cell: HTMLElement | null,
  direction: "up" | "down" | "left" | "right"
): boolean {
  const target = cell ? adjacentInlineCell(cell, direction) : null;
  return target ? focusInlineCell(target) : false;
}

/** The cells below a cell that a fill covers, one more or one less. */
function fillRange(
  cell: HTMLElement | null,
  current: number,
  action: "fill-extend" | "fill-shrink"
): HTMLElement[] {
  if (!cell) {
    return [];
  }
  const count = Math.max(0, current + (action === "fill-extend" ? 1 : -1));
  return inlineCellsBelow(cell, count);
}

/** Column, label, value and page-wide key of a cell, in a table or outside. */
function resolveCellIdentity<TData extends Record<string, unknown>>(input: {
  cell?: Cell<TData, unknown>;
  columnId?: string;
  label?: string;
  value?: unknown;
  rowKey?: string;
  rowData: Record<string, unknown>;
}) {
  const columnId = input.columnId ?? input.cell?.column.id ?? "";
  const header = input.cell?.column.columnDef.header;
  const headerLabel = typeof header === "string" ? header : columnId;
  const rowId = String(input.rowData.id ?? input.rowData._id ?? "");
  return {
    columnId,
    columnLabel: input.label ?? headerLabel,
    cellValue: input.cell ? input.cell.getValue() : input.value,
    rowKey: input.rowKey ?? `${rowId}:${columnId}`,
  };
}

/** Whether a date field has a time, and the zone it is shown in. */
function resolveFieldTime(
  inlineConfig: InlineEditColumnRuntimeConfig,
  field: AnyFieldDefinition | undefined
) {
  const dateField = field?.type === "date" ? field : undefined;
  return {
    fieldWithTime: dateField?.withTime === true,
    timeZone: inlineConfig.timeZone ?? dateField?.timeZone,
  };
}

/** Which editor a cell reports, and whether it opens in the anchored panel. */
function resolvePanelMode(input: {
  custom: boolean;
  surface: InlineEditSurface;
  tags: boolean;
  editor: string;
}) {
  if (input.custom) {
    return { editorKind: "custom", usesPanel: true };
  }
  return {
    editorKind: input.editor,
    usesPanel: inlineEditorUsesPanel(
      input.surface,
      input.tags ? "tags" : input.editor
    ),
  };
}

function InlineEditableCellBase<TData extends Record<string, unknown>>({
  cell,
  columnId: columnIdProp,
  label: labelProp,
  value: valueProp,
  rowKey: rowKeyProp,
  inlineConfig,
  displayValue,
  rowData,
  formFieldDefinition,
  schema,
  optionSearch,
  fieldCreate,
  onCommit,
}: InlineEditableCellProps<TData>) {
  const { t, locale } = useTranslations();
  const { translate } = useFieldTranslate();
  const tagCatalog = useTagCatalog();
  const { columnId, columnLabel, cellValue, rowKey } = resolveCellIdentity({
    cell,
    columnId: columnIdProp,
    label: labelProp ?? inlineConfig.label,
    value: valueProp,
    rowKey: rowKeyProp,
    rowData,
  });
  const tagColumn = tagCatalog?.column(columnId);
  const behavior = inlineConfig.behavior ?? resolveInlineEditBehavior();
  const customEditor = inlineConfig.component;
  const il = useCallback(
    (key: InlineLabelKey, params?: Record<string, number | string>) =>
      inlineLabel(key, locale, translate, params),
    [locale, translate]
  );

  const resolvedOptions = useMemo(
    () => resolveInlineEditOptions(inlineConfig.options, formFieldDefinition),
    [formFieldDefinition, inlineConfig.options]
  );

  const { fieldWithTime, timeZone } = resolveFieldTime(
    inlineConfig,
    formFieldDefinition
  );

  const resolvedEditor = useMemo(
    () =>
      resolveInlineEditor({
        explicitEditor: inlineConfig.editor,
        columnType: resolveDataType(
          inlineConfig.columnType,
          rowData,
          inlineConfig.typeKey
        ),
        formFieldType: formFieldDefinition?.type,
        hasOptions: resolvedOptions.length > 0,
        withTime: inlineConfig.withTime || fieldWithTime,
      }),
    [
      fieldWithTime,
      inlineConfig.withTime,
      formFieldDefinition?.type,
      inlineConfig.columnType,
      inlineConfig.typeKey,
      rowData,
      inlineConfig.editor,
      resolvedOptions.length,
    ]
  );
  const { editorKind, usesPanel } = resolvePanelMode({
    custom: Boolean(customEditor),
    surface: behavior.surface,
    tags: Boolean(tagColumn),
    editor: resolvedEditor,
  });

  const { label, typesFormattedText, fieldSpec, toDraft, inlineMessages } =
    useInlineFieldEditor({
      columnId,
      editor: resolvedEditor,
      format: inlineConfig.format,
      formFieldDefinition,
      rowData,
      timeZone,
    });
  const customDraft = useMemo(
    () => (customEditor ? (value: unknown) => value : undefined),
    [customEditor]
  );

  /** Reads an edited value: the format, the options, the editor's checks and the column's own. */
  const readCandidate = useCallback(
    (
      draftValue: unknown,
      options: InlineEditOption[]
    ): { ok: true; value: unknown } | { ok: false; message: string } => {
      const read = readDraft({
        custom: Boolean(customEditor),
        typed: typesFormattedText,
        fieldSpec,
        editor: resolvedEditor,
        draft: draftValue,
        options,
        timeZone,
        invalidUrl: () => il("inline.invalid_url"),
        invalid: (key) => (key ? il(key) : label("inline.invalid_value")),
      });
      if (!read.ok) {
        return read;
      }
      const candidateValue = read.value;
      const validationResult = validateInlineEditValue({
        editor: resolvedEditor,
        candidateValue,
        formField: inlineConfig.formField,
        rowData,
        schema,
        messages: inlineMessages,
      });
      if (!validationResult.success) {
        return {
          ok: false,
          message:
            validationResult.errorMessage ?? label("inline.invalid_value"),
        };
      }
      const own = inlineConfig.validate?.(candidateValue, rowData);
      if (own) {
        return { ok: false, message: own };
      }
      return { ok: true, value: candidateValue };
    },
    [
      customEditor,
      fieldSpec,
      il,
      inlineConfig,
      inlineMessages,
      label,
      resolvedEditor,
      rowData,
      schema,
      timeZone,
      typesFormattedText,
    ]
  );

  // Server results are read at commit time: the commit is created before the search runs.
  const searchedOptions = useRef<InlineEditOption[]>([]);
  // Whether the editing session saved a change, for the toast and the undo.
  const sessionSaved = useRef(false);
  const sessionStartValue = useRef<unknown>(cellValue);
  const runtimeCommit = useCallback(
    async (draftValue: unknown): Promise<InlineEditCommitResult> => {
      const read = readCandidate(draftValue, [
        ...resolvedOptions,
        ...searchedOptions.current,
      ]);
      if (!read.ok) {
        return { success: false, errorMessage: read.message };
      }
      const result = await onCommit(read.value);
      if (result.success) {
        sessionSaved.current = true;
      }
      return result;
    },
    [onCommit, readCandidate, resolvedOptions]
  );

  const {
    commitAndClose,
    delayProgress,
    draftValue,
    errorMessage,
    isDirty,
    isEditing,
    isSaving,
    scheduledAt,
    startEditing,
    cancelEditing,
    updateDraftValue,
  } = useInlineEditRuntime({
    initialValue: cellValue,
    editor: resolvedEditor,
    debounceMs: inlineConfig.debounceMs,
    onCommit: runtimeCommit,
    timeZone,
    toDraft: customDraft ?? toDraft,
    saveFailedMessage: inlineMessages.saveFailed,
    autoSave: behavior.saveMode !== "confirm",
  });

  const cellRef = useRef<HTMLDivElement | null>(null);
  const [cellElement, setCellElement] = useState<HTMLDivElement | null>(null);
  const attachCell = useCallback((node: HTMLDivElement | null) => {
    cellRef.current = node;
    setCellElement(node);
  }, []);
  const errorId = useId();
  const focusAfterClose = useRef<FocusAfterClose>(null);

  const beginEditing = useCallback(() => {
    sessionStartValue.current = cellValue;
    sessionSaved.current = false;
    startEditing();
  }, [cellValue, startEditing]);

  // Saved: the cell lights up, a toast offers to undo, Ctrl/⌘+Z too.
  const [savedAt, setSavedAt] = useState<number>();
  useEffect(() => {
    if (savedAt === undefined) {
      return;
    }
    const timer = setTimeout(
      () => setSavedAt(undefined),
      INLINE_SAVED_FLASH_MS
    );
    return () => clearTimeout(timer);
  }, [savedAt]);
  const announceSaved = useCallback(
    (previous: unknown) => {
      setSavedAt(Date.now());
      if (!behavior.undo) {
        return;
      }
      announceInlineChange({
        id: `yayaw-inline-${rowKey}`,
        message: il("inline.changed", { label: columnLabel }),
        undoLabel: il("inline.undo"),
        undo: async () => {
          const result = await onCommit(previous);
          if (result.success) {
            toast.success(il("inline.undone"));
          } else if (result.errorMessage) {
            toast.error(result.errorMessage);
          }
        },
      });
    },
    [behavior.undo, columnLabel, il, onCommit, rowKey]
  );
  const wasEditing = useRef(false);
  useEffect(() => {
    if (wasEditing.current && !isEditing) {
      if (sessionSaved.current) {
        sessionSaved.current = false;
        announceSaved(sessionStartValue.current);
      }
      const target = focusAfterClose.current;
      focusAfterClose.current = null;
      if (target === "self") {
        focusInlineCell(cellRef.current);
      } else if (target && cellRef.current) {
        focusInlineCell(
          adjacentInlineCell(cellRef.current, target) ?? cellRef.current
        );
      }
    }
    wasEditing.current = isEditing;
  }, [announceSaved, isEditing]);

  // A save running for a while says so in the cell.
  const [slowSave, setSlowSave] = useState(false);
  useEffect(() => {
    if (!isSaving) {
      setSlowSave(false);
      return;
    }
    const timer = setTimeout(() => setSlowSave(true), INLINE_SLOW_SAVE_MS);
    return () => clearTimeout(timer);
  }, [isSaving]);

  const closeWith = useCallback(
    (target: FocusAfterClose) => {
      focusAfterClose.current = target;
      commitAndClose()
        .then((closed) => {
          if (!closed) {
            focusAfterClose.current = null;
          }
        })
        .catch(() => undefined);
    },
    [commitAndClose]
  );
  const cancelWithFocus = useCallback(() => {
    focusAfterClose.current = "self";
    cancelEditing();
  }, [cancelEditing]);

  const handleEditorKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const action = inlineEditorKeyAction(
        {
          key: event.key,
          ctrlKey: event.ctrlKey,
          metaKey: event.metaKey,
          altKey: event.altKey,
          shiftKey: event.shiftKey,
          isComposing: event.nativeEvent.isComposing,
        },
        resolvedEditor
      );
      if (!action) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      if (action === "cancel") {
        cancelWithFocus();
        return;
      }
      closeWith(
        {
          commit: "self",
          "commit-next": "next",
          "commit-previous": "previous",
        }[action] as FocusAfterClose
      );
    },
    [cancelWithFocus, closeWith, resolvedEditor]
  );

  const focusEditor = useCallback((node: HTMLElement | null) => {
    node?.focus();
  }, []);

  /** Leaving the editor saves, unless the focus moves inside its panel. */
  const handleEditorBlur = useCallback(
    (event?: { relatedTarget: EventTarget | null }) => {
      const next = event?.relatedTarget;
      if (
        next instanceof Node &&
        next instanceof Element &&
        next.closest("[data-inline-panel]")
      ) {
        return;
      }
      commitAndClose().catch(() => undefined);
    },
    [commitAndClose]
  );

  const editorValue = draftValue;
  // The value the typed text reads as, so the field keeps it across renders.
  const draftParsedValue = useMemo(() => {
    if (!typesFormattedText) {
      return;
    }
    const typed = fieldSpec.parse(draftValue == null ? "" : String(draftValue));
    return typed.ok ? typed.value : undefined;
  }, [draftValue, fieldSpec, typesFormattedText]);

  // Creation from the cell: the column's `onCreateOption`, or the same
  // `create` config a form field takes (rights, prefill, `onCreate`).
  const onCreateOption = inlineConfig.onCreateOption;
  const createConfig = inlineConfig.create;
  const createFromCell = useMemo<InlineOptionSearch["create"]>(() => {
    if (!(resolvedEditor === "select" || resolvedEditor === "multiSelect")) {
      return;
    }
    if (onCreateOption) {
      return (text, signal) => onCreateOption(text, { row: rowData, signal });
    }
    return inlineCreateOption(createConfig, rowData) ?? fieldCreate;
  }, [createConfig, fieldCreate, onCreateOption, resolvedEditor, rowData]);
  // Without a server search, creation searches the column's own options.
  const localCreateSearch = useMemo<InlineOptionSearch | undefined>(() => {
    if (optionSearch || !createFromCell) {
      return;
    }
    return {
      search: (query) =>
        resolvedOptions.filter((option) =>
          foldText(option.label).includes(foldText(query))
        ),
      create: createFromCell,
      minLength: 1,
      debounceMs: 0,
    };
  }, [createFromCell, optionSearch, resolvedOptions]);
  const effectiveSearch = useMemo<InlineOptionSearch | undefined>(() => {
    if (optionSearch && createFromCell && !optionSearch.create) {
      return { ...optionSearch, create: createFromCell };
    }
    return optionSearch ?? localCreateSearch;
  }, [createFromCell, localCreateSearch, optionSearch]);

  const searchesOptions = isOptionEditor(resolvedEditor, effectiveSearch);
  const [searchQuery, setSearchQuery] = useState("");
  // Options created from the search, and the creation in progress.
  const [createdOptions, setCreatedOptions] = useState<InlineEditOption[]>([]);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string>();
  const createRequest = useRef<AbortController | undefined>(undefined);
  const searchInput = useRef<HTMLInputElement | null>(null);
  const focusSearchInput = useCallback((node: HTMLInputElement | null) => {
    searchInput.current = node;
    node?.focus();
  }, []);
  // biome-ignore lint/correctness/useExhaustiveDependencies: Each editing session starts with an empty search.
  useEffect(() => {
    setSearchQuery("");
    setCreatedOptions([]);
    setCreateError(undefined);
    createRequest.current?.abort();
    createRequest.current = undefined;
    setCreating(false);
  }, [isEditing]);
  useEffect(
    () => () => {
      createRequest.current?.abort();
      createRequest.current = undefined;
    },
    []
  );
  const openedValues = useMemo(
    () =>
      getEditorCurrentValues(resolvedEditor, cellValue)
        .filter((key) => key.length > 0)
        .map(optionControlValue),
    [cellValue, resolvedEditor]
  );
  const optionSearchState = useRemoteOptionSearch(
    searchesOptions ? effectiveSearch : undefined,
    isEditing,
    searchQuery,
    openedValues
  );
  searchedOptions.current = rememberOptions(
    optionSearchState.remembered,
    createdOptions
  );
  const editorOptions = useMemo(
    () =>
      rememberOptions(
        [...resolvedOptions, ...optionSearchState.remembered],
        createdOptions
      ),
    [createdOptions, optionSearchState.remembered, resolvedOptions]
  );

  const selectOptions = useMemo(() => {
    return normalizeSelectOptions({
      editor: resolvedEditor,
      editorValue,
      options: editorOptions,
    });
  }, [editorOptions, editorValue, resolvedEditor]);

  const selectSearches = selectOpensSearch(
    resolvedEditor,
    searchesOptions,
    selectOptions.length
  );
  const multiSelectAnchorRef = useComboboxAnchor();
  const selectedMultiValues = useMemo(() => {
    if (selectSearches) {
      const key = optionControlKey(editorValue);
      return key ? [key] : [];
    }
    if (resolvedEditor !== "multiSelect" || !Array.isArray(editorValue)) {
      return [];
    }

    return editorValue.map(optionControlKey);
  }, [editorValue, resolvedEditor, selectSearches]);

  // With a server search, the server decides what matches: its results show even when the label lacks the text.
  const { matched } = optionSearchState;
  const filterOption = useCallback(
    (value: string, query: string) =>
      matched?.has(value) === true ||
      (selectOptions.find((option) => option.value === value)?.label ?? value)
        .toLocaleLowerCase()
        .includes(query.trim().toLocaleLowerCase()),
    [matched, selectOptions]
  );
  const createText = searchQuery.trim();
  const createsOption = offersCreation({
    searches: searchesOptions,
    creates: Boolean(effectiveSearch?.create),
    text: createText,
    busy: optionSearchState.searching || Boolean(optionSearchState.error),
    options: selectOptions,
  });
  const addCreatedOption = useCallback(
    (created: InlineEditOption, confirm: boolean) => {
      // The commit parses against these options before the next render.
      searchedOptions.current = rememberOptions(searchedOptions.current, [
        created,
      ]);
      setCreatedOptions((previous) => rememberOptions(previous, [created]));
      setSearchQuery("");
      const single = resolvedEditor === "select";
      const current = Array.isArray(editorValue) ? editorValue : [];
      const nextValue = single
        ? created.value
        : [
            ...current.filter((value) => !Object.is(value, created.value)),
            created.value,
          ];
      updateDraftValue(nextValue, { disableAutoSave: single || confirm });
      if (single || confirm) {
        commitAndClose().catch(() => undefined);
        return;
      }
      // Back from the app's own form: the editor goes on with the new option chosen.
      searchInput.current?.focus();
    },
    [commitAndClose, editorValue, resolvedEditor, updateDraftValue]
  );
  const createOption = useCallback(
    async (confirm: boolean) => {
      const create = effectiveSearch?.create;
      if (!(create && createText) || createRequest.current) {
        return;
      }
      const request = new AbortController();
      createRequest.current = request;
      setCreating(true);
      setCreateError(undefined);
      try {
        const option = await create(createText, request.signal);
        if (request.signal.aborted) {
          return;
        }
        addCreatedOption(persistedOption(option), confirm);
      } catch (cause) {
        if (!request.signal.aborted) {
          setCreateError(
            cause instanceof Error ? cause.message : String(cause)
          );
        }
      } finally {
        if (createRequest.current === request) {
          createRequest.current = undefined;
          setCreating(false);
        }
      }
    },
    [addCreatedOption, createText, effectiveSearch?.create]
  );
  const hiddenOptions = hiddenMatches(selectOptions, (option) =>
    filterOption(option.value, searchQuery)
  );
  const searchStatus = (() => {
    if (optionSearchState.error) {
      return optionSearchState.error;
    }
    return optionSearchState.searching || optionSearchState.loading
      ? formLabel("loading", locale)
      : t("filters.noResults");
  })();

  const getOptionLabel = useCallback(
    (optionValue: string): string => {
      if (optionValue === CREATE_OPTION_ITEM) {
        return creating
          ? formLabel("loading", locale)
          : t("inline.create_option", { label: createText });
      }
      const matchingOption = selectOptions.find(
        (option) => option.value === optionValue
      );
      return matchingOption?.label ?? optionValue;
    },
    [createText, creating, locale, selectOptions, t]
  );

  const invalidProps = invalidAria(errorMessage, errorId);

  const renderTextareaEditor = () => (
    <Textarea
      {...invalidProps}
      aria-label={columnLabel}
      className={cn(
        "py-1 text-sm",
        usesPanel ? "min-h-32 resize-y" : "min-h-20",
        resolvedEditor === "json" && "font-mono text-xs"
      )}
      onBlur={handleEditorBlur}
      onChange={(event) => {
        updateDraftValue(event.target.value);
      }}
      onKeyDown={handleEditorKeyDown}
      ref={focusEditor}
      rows={resolvedEditor === "json" ? 8 : 5}
      value={String(editorValue)}
    />
  );

  const renderBooleanEditor = () => (
    <div className="flex min-h-8 items-center gap-2 px-1">
      <Switch
        checked={Boolean(editorValue)}
        onBlur={handleEditorBlur}
        onCheckedChange={(checked) => {
          updateDraftValue(Boolean(checked));
        }}
      />
      <span className="text-muted-foreground text-xs">
        {editorValue ? t("common.true") : t("common.false")}
      </span>
    </div>
  );

  const renderSelectEditor = () => {
    const value = optionControlKey(editorValue);
    const selected = selectOptions.find((option) => option.value === value);
    return (
      <Select
        items={selectOptions}
        onOpenChange={(open, details) => {
          if (details.reason === "escape-key") {
            cancelWithFocus();
            return;
          }
          if (!open) {
            closeWith(details.reason === "item-press" ? "self" : null);
          }
        }}
        onValueChange={(next) => {
          updateDraftValue(next == null ? "" : optionControlValue(next));
        }}
        open
        value={value}
      >
        <SelectTrigger
          {...invalidProps}
          aria-label={columnLabel}
          className="h-8 w-full"
        >
          <OptionIcon option={selected} />
          <SelectValue placeholder={t("inline.select_no_options")} />
        </SelectTrigger>
        {/* Under the whole panel: the list leaves the field and the keyboard hint visible. */}
        <SelectContent
          align="start"
          alignItemWithTrigger={false}
          anchor={inlinePanelOf}
        >
          {selectOptions.length === 0 ? (
            <SelectItem disabled value="__no-options__">
              {t("inline.select_no_options")}
            </SelectItem>
          ) : (
            selectOptions.map((option) => (
              <SelectItem
                disabled={option.disabled}
                key={option.value}
                value={option.value}
              >
                <OptionIcon option={option} />
                {option.label}
              </SelectItem>
            ))
          )}
        </SelectContent>
      </Select>
    );
  };

  /** The chips list's new selection, a searched single select committing its one choice. */
  const chooseValues = useCallback(
    (values: unknown, confirm: boolean) => {
      const nextValues = Array.isArray(values)
        ? values.map((value) => String(value))
        : [];
      if (resolvedEditor === "select") {
        const chosen = nextValues.find(
          (value) => !selectedMultiValues.includes(value)
        );
        updateDraftValue(
          chosen === undefined ? "" : optionControlValue(chosen),
          { disableAutoSave: true }
        );
        // A single choice is the whole edit, as with a select.
        closeWith("self");
        return;
      }
      if (confirm) {
        // A confirmed option stays selected even if the list proposed toggling it off.
        const keys = [...new Set([...selectedMultiValues, ...nextValues])];
        updateDraftValue(keys.map(optionControlValue), {
          disableAutoSave: true,
        });
        closeWith("self");
        return;
      }
      for (const selected of selectedMultiValues) {
        if (
          selectOptions.find((option) => option.value === selected)?.disabled &&
          !nextValues.includes(selected)
        ) {
          nextValues.push(selected);
        }
      }
      updateDraftValue(nextValues.map(optionControlValue));
    },
    [
      closeWith,
      resolvedEditor,
      selectOptions,
      selectedMultiValues,
      updateDraftValue,
    ]
  );

  const makePrimary = useCallback(
    (key: string) => {
      const values = Array.isArray(editorValue) ? editorValue : [];
      updateDraftValue(withPrimaryFirst(values, optionControlValue(key)));
    },
    [editorValue, updateDraftValue]
  );

  // Escape cancels, Tab saves and moves on, Enter saves unless it picks the highlighted option.
  const handleChipsKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.nativeEvent.isComposing) {
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        cancelWithFocus();
        return;
      }
      if (event.key === "Tab") {
        event.preventDefault();
        event.stopPropagation();
        closeWith(event.shiftKey ? "previous" : "next");
        return;
      }
      if (event.key !== "Enter") {
        return;
      }
      event.stopPropagation();
      if (event.currentTarget.getAttribute("aria-activedescendant")) {
        return;
      }
      event.preventDefault();
      if (!createRequest.current) {
        closeWith("self");
      }
    },
    [cancelWithFocus, closeWith]
  );

  const renderMultiSelectEditor = () => (
    <Combobox
      filter={(value: string, query: string) =>
        value === CREATE_OPTION_ITEM || filterOption(value, query)
      }
      inputValue={searchQuery}
      items={[
        ...selectOptions.map((option) => option.value),
        ...(createsOption ? [CREATE_OPTION_ITEM] : []),
      ]}
      itemToStringLabel={getOptionLabel}
      limit={OPTION_RENDER_LIMIT}
      multiple
      onInputValueChange={(value: string) => setSearchQuery(value)}
      onOpenChange={(open, details) => {
        // A pressed choice keeps the list open; the value change commits a single choice.
        if (details.reason === "item-press") {
          return;
        }
        if (details.reason === "escape-key") {
          cancelWithFocus();
          return;
        }
        // A creation in progress keeps the editor, so the app can show its own form over it.
        if (!(open || createRequest.current)) {
          commitAndClose().catch(() => undefined);
        }
      }}
      onValueChange={(values, details) => {
        const event = details.event;
        // Base UI forwards the original key event for a highlighted choice.
        const confirm =
          event?.type === "keydown" && "key" in event && event.key === "Enter";
        if (Array.isArray(values) && values.includes(CREATE_OPTION_ITEM)) {
          createOption(confirm).catch(() => undefined);
          return;
        }
        if (!(confirm && createRequest.current)) {
          chooseValues(values, confirm);
        }
      }}
      open
      value={selectedMultiValues}
    >
      <ComboboxChips
        className={cn(
          "h-[var(--yayaw-inline-control-height,2rem)] min-h-[var(--yayaw-inline-control-height,2rem)] w-full py-0",
          usesPanel ? "h-auto flex-wrap py-1" : "flex-nowrap overflow-hidden"
        )}
        ref={multiSelectAnchorRef}
      >
        <div
          className={cn(
            "flex min-w-0 items-center gap-1.5",
            usesPanel
              ? "flex-wrap"
              : "overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          )}
        >
          {selectedMultiValues.map((selectedValue, index) => {
            const option = selectOptions.find(
              (candidate) => candidate.value === selectedValue
            );
            const isPrimary = inlineConfig.primary === true && index === 0;
            return (
              <ComboboxChip
                className="shrink-0"
                data-inline-primary={isPrimary ? "" : undefined}
                key={selectedValue}
                showRemove={!option?.disabled}
              >
                {inlineConfig.primary && resolvedEditor === "multiSelect" ? (
                  <button
                    aria-label={il("inline.make_primary", {
                      label: getOptionLabel(selectedValue),
                    })}
                    aria-pressed={isPrimary}
                    className="-ms-0.5 rounded-sm text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                    data-inline-make-primary=""
                    onClick={() => makePrimary(selectedValue)}
                    onMouseDown={(event) => event.preventDefault()}
                    type="button"
                  >
                    <Star
                      aria-hidden
                      className={cn(
                        "size-3",
                        isPrimary && "fill-current text-primary"
                      )}
                    />
                  </button>
                ) : null}
                <OptionIcon option={option} />
                {getOptionLabel(selectedValue)}
              </ComboboxChip>
            );
          })}
        </div>
        <ComboboxChipsInput
          {...invalidProps}
          aria-label={columnLabel}
          className="h-6 min-w-16"
          onKeyDown={handleChipsKeyDown}
          placeholder={
            selectedMultiValues.length === 0
              ? t("inline.select_no_options")
              : undefined
          }
          ref={focusSearchInput}
        />
      </ComboboxChips>
      <ComboboxContent anchor={multiSelectAnchorRef}>
        {optionSearchState.error || createError ? (
          <div
            className="px-2 py-2 text-center text-destructive text-sm"
            role="alert"
          >
            {createError ?? optionSearchState.error}
          </div>
        ) : (
          <ComboboxEmpty>{searchStatus}</ComboboxEmpty>
        )}
        <ComboboxList>
          {(value: string) => (
            <ComboboxItem
              disabled={
                value === CREATE_OPTION_ITEM
                  ? creating
                  : selectOptions.find((option) => option.value === value)
                      ?.disabled
              }
              key={value}
              value={value}
            >
              <OptionIcon
                option={selectOptions.find((option) => option.value === value)}
              />
              {getOptionLabel(value)}
            </ComboboxItem>
          )}
        </ComboboxList>
        {hiddenOptions > 0 && (
          <output className="block px-2 py-1.5 text-muted-foreground text-xs">
            {filterMenuText("moreOptions", locale).replace(
              "{count}",
              String(hiddenOptions)
            )}
          </output>
        )}
      </ComboboxContent>
    </Combobox>
  );

  const renderInputEditor = () => {
    if (typesFormattedText) {
      // The draft is the typed text: it is read back when the edit commits.
      return (
        <FormattedInput
          {...invalidProps}
          aria-label={columnLabel}
          className="h-8 py-1 text-[length:inherit] md:text-[length:inherit]"
          data-inline-formatted=""
          onBlur={handleEditorBlur}
          onInvalidText={(text) => {
            updateDraftValue(text);
          }}
          onKeyDown={handleEditorKeyDown}
          onValueChange={(value) => {
            updateDraftValue(fieldSpec.toText(value));
          }}
          ref={focusEditor}
          spec={fieldSpec}
          title={fieldSpec.hint}
          value={draftParsedValue}
        />
      );
    }
    const inputType = resolvedEditor === "url" ? "url" : "text";

    return (
      <Input
        {...invalidProps}
        aria-label={columnLabel}
        // Cell editors keep the density text size of the cell they replace.
        className="h-8 py-1 text-[length:inherit] md:text-[length:inherit]"
        onBlur={handleEditorBlur}
        onChange={(event) => {
          updateDraftValue(event.target.value);
        }}
        onKeyDown={handleEditorKeyDown}
        ref={focusEditor}
        type={inputType}
        value={String(editorValue)}
      />
    );
  };

  const [locationAnchor, setLocationAnchor] = useState<HTMLDivElement | null>(
    null
  );
  const renderLocationEditor = () => (
    <div className="relative">
      <div className="min-h-8 px-0.5 py-1" ref={setLocationAnchor}>
        {displayValue}
      </div>
      {/* Mounted once its cell is known: it floats under that cell. */}
      {locationAnchor ? (
        <LocationEditor
          anchor={locationAnchor}
          autoFocus
          floating
          label={columnLabel}
          onCancel={cancelWithFocus}
          onChange={(value) =>
            updateDraftValue(value, { disableAutoSave: true })
          }
          onDone={() => {
            closeWith("self");
          }}
          onFocusLeave={() => {
            commitAndClose().catch(() => undefined);
          }}
          onInvalidDraft={(draft) =>
            updateDraftValue(draft, { disableAutoSave: true })
          }
          value={editorValue}
        />
      ) : null}
    </div>
  );

  const renderTagEditor = () => {
    if (!(tagCatalog && tagColumn)) {
      return null;
    }
    const tagColumnId = tagColumn.columnId;
    return (
      <TagPicker
        coloredTags={tagCatalog.coloredTags(tagColumnId)}
        label={columnLabel}
        labels={tagCatalog.labels}
        loadError={tagCatalog.status(tagColumnId) === "error"}
        mode="cell"
        multiple={tagColumn.multiple}
        onCancel={cancelWithFocus}
        onChange={(next) => updateDraftValue(next)}
        onCommit={() => {
          closeWith("self");
        }}
        onCreate={
          tagCatalog.canCreate(tagColumnId)
            ? (name) => tagCatalog.create(tagColumnId, name)
            : undefined
        }
        onRetry={() => {
          tagCatalog.reload(tagColumnId).catch(() => undefined);
        }}
        tags={tagCatalog.tags(tagColumnId)}
        value={editorValue}
      />
    );
  };

  const renderCustomEditor = () => {
    if (!customEditor) {
      return null;
    }
    const CustomEditor = customEditor;
    return (
      <CustomEditor
        error={errorMessage}
        errorId={errorMessage ? errorId : undefined}
        label={columnLabel}
        onCancel={cancelWithFocus}
        onChange={(next) => updateDraftValue(next)}
        onCommit={(next?: unknown) => {
          if (next !== undefined) {
            updateDraftValue(next);
          }
          closeWith("self");
        }}
        row={rowData}
        value={editorValue}
      />
    );
  };

  const renderEditor = () => {
    if (customEditor) {
      return renderCustomEditor();
    }
    if (tagColumn) {
      return renderTagEditor();
    }
    if (resolvedEditor === "location") {
      return renderLocationEditor();
    }
    if (resolvedEditor === "textarea" || resolvedEditor === "json") {
      return renderTextareaEditor();
    }

    if (resolvedEditor === "boolean") {
      return renderBooleanEditor();
    }

    if (resolvedEditor === "select") {
      return selectSearches ? renderMultiSelectEditor() : renderSelectEditor();
    }

    if (resolvedEditor === "multiSelect") {
      return renderMultiSelectEditor();
    }

    return renderInputEditor();
  };

  // Paste and fill ------------------------------------------------------------

  const describeValue = useCallback(
    (value: unknown) => {
      if (typesFormattedText) {
        return value === null || value === undefined || value === ""
          ? ""
          : fieldSpec.toText(value);
      }
      return describePlainValue(
        value,
        resolvedEditor,
        resolvedOptions,
        t("common.true"),
        t("common.false")
      );
    },
    [fieldSpec, resolvedEditor, resolvedOptions, t, typesFormattedText]
  );
  const handle = useMemo<InlineCellHandle>(
    () => ({
      key: rowKey,
      columnId,
      value: () => cellValue,
      fromText: (text) => {
        if (typesFormattedText || customEditor) {
          const read = readCandidate(text, resolvedOptions);
          return read.ok ? { value: read.value } : { error: read.message };
        }
        const parsed = parseInlineText(text, resolvedEditor, resolvedOptions);
        if (!parsed.ok) {
          return { error: il(INLINE_TEXT_ERROR_LABEL[parsed.reason]) };
        }
        const read = readCandidate(parsed.value, resolvedOptions);
        return read.ok ? { value: read.value } : { error: read.message };
      },
      check: (value) => {
        const read = readCandidate(
          typesFormattedText ? fieldSpec.toText(value) : value,
          resolvedOptions
        );
        return read.ok ? undefined : read.message;
      },
      describe: describeValue,
      apply: (value) => onCommit(value),
    }),
    [
      cellValue,
      columnId,
      customEditor,
      describeValue,
      fieldSpec,
      il,
      onCommit,
      readCandidate,
      resolvedEditor,
      resolvedOptions,
      rowKey,
      typesFormattedText,
    ]
  );
  useEffect(
    () => (cellElement ? registerInlineCell(cellElement, handle) : undefined),
    [cellElement, handle]
  );

  const [batch, setBatch] = useState<BatchState>();
  const [fillTargets, setFillTargets] = useState<HTMLElement[]>([]);
  const fillRoot = useCallback(
    () => cellRef.current?.closest("table") ?? cellRef.current?.ownerDocument,
    []
  );
  const showFillTargets = useCallback(
    (targets: HTMLElement[]) => {
      setFillTargets(targets);
      markInlineFillTargets(fillRoot(), targets);
    },
    [fillRoot]
  );
  const openFillPreview = useCallback(
    (targets: HTMLElement[]) => {
      const handles = inlineHandlesOf(targets);
      if (handles.length === 0) {
        showFillTargets([]);
        return;
      }
      setBatch({
        title: il("inline.fill_title"),
        items: planInlineFill(handles, cellValue),
        handles,
        valueCount: handles.length,
        busy: false,
      });
    },
    [cellValue, il, showFillTargets]
  );
  const closeBatch = useCallback(() => {
    setBatch(undefined);
    showFillTargets([]);
    focusInlineCell(cellRef.current);
  }, [showFillTargets]);
  const applyBatch = useCallback(async () => {
    if (!batch || batch.busy) {
      return;
    }
    setBatch({ ...batch, busy: true });
    const result = await applyInlineBatch(batch.handles, batch.items);
    closeBatch();
    if (result.failed.length > 0) {
      toast.error(
        result.failed[0]?.message ??
          il("inline.batch_failed", { count: result.failed.length })
      );
    }
    if (result.saved.length === 0) {
      return;
    }
    setSavedAt(Date.now());
    if (behavior.undo) {
      announceInlineChange({
        id: `yayaw-inline-batch-${rowKey}`,
        message: il("inline.changed_many", { count: result.saved.length }),
        undoLabel: il("inline.undo"),
        undo: async () => {
          await revertInlineBatch(batch.handles, result.saved);
          toast.success(il("inline.undone"));
        },
      });
    }
  }, [batch, behavior.undo, closeBatch, il, rowKey]);

  const handlePaste = useCallback(
    (event: ClipboardEvent<HTMLButtonElement>) => {
      if (!behavior.paste || isEditing) {
        return;
      }
      const text = event.clipboardData.getData("text/plain");
      const values = parseClipboardColumn(text);
      if (values.length === 0 || !cellRef.current) {
        return;
      }
      event.preventDefault();
      const targets = [
        cellRef.current,
        ...inlineCellsBelow(cellRef.current, values.length - 1),
      ];
      const handles = inlineHandlesOf(targets);
      setBatch({
        title: il("inline.paste_title"),
        items: planInlinePaste(handles, values),
        handles,
        valueCount: values.length,
        busy: false,
      });
    },
    [behavior.paste, il, isEditing]
  );

  // Dragging the fill handle over the cells below.
  const fillDrag = useRef<HTMLElement[]>([]);
  const handleFillPointerDown = (event: ReactPointerEvent<HTMLSpanElement>) => {
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    fillDrag.current = [];
  };
  const handleFillPointerMove = (event: ReactPointerEvent<HTMLSpanElement>) => {
    if (!(event.buttons && cellRef.current)) {
      return;
    }
    const over = inlineCellOf(
      document.elementFromPoint?.(event.clientX, event.clientY)
    );
    if (!over) {
      return;
    }
    fillDrag.current = inlineCellsDownTo(cellRef.current, over);
    showFillTargets(fillDrag.current);
  };
  const handleFillPointerUp = (event: ReactPointerEvent<HTMLSpanElement>) => {
    event.stopPropagation();
    event.currentTarget.releasePointerCapture?.(event.pointerId);
    const targets = fillDrag.current;
    fillDrag.current = [];
    if (targets.length > 0) {
      openFillPreview(targets);
    } else {
      showFillTargets([]);
    }
  };

  /** A boolean flips and saves at once: no editor opens. */
  const toggleBoolean = useCallback(() => {
    if (isSaving) {
      return;
    }
    beginEditing();
    updateDraftValue(!draftValue, { disableAutoSave: true });
    focusAfterClose.current = "self";
    commitAndClose().catch(() => undefined);
  }, [beginEditing, commitAndClose, draftValue, isSaving, updateDraftValue]);

  // The editor opens empty and takes the focus before the key is typed, so
  // the key lands in it, as in a spreadsheet.
  const startTyping = useCallback(() => {
    flushSync(() => {
      beginEditing();
      updateDraftValue("", { disableAutoSave: true });
    });
  }, [beginEditing, updateDraftValue]);

  const handleDisplayKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>) => {
      const action = inlineCellKeyAction(
        {
          key: event.key,
          ctrlKey: event.ctrlKey,
          metaKey: event.metaKey,
          altKey: event.altKey,
          shiftKey: event.shiftKey,
          isComposing: event.nativeEvent.isComposing,
        },
        editorKind === "custom" ? "custom" : resolvedEditor,
        { fill: behavior.fill, filling: fillTargets.length > 0 }
      );
      if (!action) {
        return;
      }
      event.stopPropagation();
      const cellNode = cellRef.current;
      switch (action) {
        case "up":
        case "down":
        case "left":
        case "right":
          if (moveToAdjacentCell(cellNode, action)) {
            event.preventDefault();
          }
          return;
        case "fill-extend":
        case "fill-shrink":
          event.preventDefault();
          showFillTargets(fillRange(cellNode, fillTargets.length, action));
          return;
        case "fill-apply":
          event.preventDefault();
          openFillPreview(fillTargets);
          return;
        case "fill-cancel":
          event.preventDefault();
          showFillTargets([]);
          return;
        case "toggle":
          event.preventDefault();
          toggleBoolean();
          return;
        case "clear":
          event.preventDefault();
          startTyping();
          return;
        case "type":
          startTyping();
          return;
        default:
          event.preventDefault();
          beginEditing();
      }
    },
    [
      beginEditing,
      behavior.fill,
      editorKind,
      fillTargets,
      openFillPreview,
      resolvedEditor,
      showFillTargets,
      startTyping,
      toggleBoolean,
    ]
  );

  const chrome = cellChrome({
    custom: Boolean(customEditor),
    editor: resolvedEditor,
    tags: Boolean(tagColumn),
    editing: isEditing,
    panel: usesPanel,
    fill: behavior.fill,
  });
  const errorText = <InlineErrorText id={errorId} message={errorMessage} />;
  const handleDisplayClick = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      event.stopPropagation();
      if (isEditing || isLinkClick(event.target)) {
        return;
      }
      // A boolean cell flips and saves on one click.
      if (resolvedEditor === "boolean" && !customEditor) {
        toggleBoolean();
        return;
      }
      beginEditing();
    },
    [beginEditing, customEditor, isEditing, resolvedEditor, toggleBoolean]
  );
  const dismissPanel = useCallback(
    (reason: LayerDismissReason) => {
      if (reason === "escape") {
        cancelWithFocus();
      } else {
        commitAndClose().catch(() => undefined);
      }
    },
    [cancelWithFocus, commitAndClose]
  );
  const showsDelay = showsSaveDelay(
    inlineConfig.showDelayIndicator,
    isSaving,
    isDirty && scheduledAt != null
  );

  return (
    <div
      {...cellFrameProps(savedAt !== undefined, slowSave)}
      data-inline-cell={columnId}
      ref={attachCell}
    >
      <InlineShow when={chrome.inCellEditor}>{renderEditor()}</InlineShow>
      <InlineShow when={chrome.display}>
        <InlineDisplayButton
          editing={isEditing}
          editor={resolvedEditor}
          editorIcon={chrome.icon}
          editorKind={editorKind}
          hint={behavior.hint}
          onClick={handleDisplayClick}
          onKeyDown={handleDisplayKeyDown}
          onPaste={handlePaste}
          panel={usesPanel}
          sendingLabel={slowSave ? il("inline.sending") : undefined}
          tooltip={t("inline.edit_hint")}
        >
          {displayValue}
        </InlineDisplayButton>
      </InlineShow>
      <InlineShow when={chrome.fillHandle}>
        <InlineFillHandle
          label={il("inline.fill_handle")}
          onPointerDown={handleFillPointerDown}
          onPointerMove={handleFillPointerMove}
          onPointerUp={handleFillPointerUp}
        />
      </InlineShow>
      <InlineShow when={chrome.panel}>
        <InlineEditPanel
          anchor={cellElement}
          hint={il(chrome.hintKey)}
          label={il("inline.edit_label", { label: columnLabel })}
          onDismiss={dismissPanel}
          wide={chrome.wide}
        >
          {renderEditor()}
          {errorText}
        </InlineEditPanel>
      </InlineShow>
      {batch ? (
        <InlineEditPanel
          anchor={cellElement}
          label={batch.title}
          onDismiss={closeBatch}
        >
          <InlineBatchPreview
            busy={batch.busy}
            items={batch.items}
            locale={locale}
            onApply={() => {
              applyBatch().catch(() => undefined);
            }}
            onCancel={closeBatch}
            title={batch.title}
            translate={translate}
            valueCount={batch.valueCount}
          />
        </InlineEditPanel>
      ) : null}
      <InlineSaveProgress
        delay={showsDelay}
        label={t(isSaving ? "inline.saving" : "inline.save_scheduled")}
        progress={delayProgress}
        saving={isSaving}
        savingLabel={t("inline.saving")}
      />
      <InlineShow when={!usesPanel}>{errorText}</InlineShow>
    </div>
  );
}

/** Renders its children only when `when` holds (keeps conditions out of the cell's body). */
function InlineShow({
  when,
  children,
}: {
  when: boolean;
  children: ReactNode;
}) {
  return when ? children : null;
}

/** What a cell shows around its value, from its editor and state. */
function cellChrome(input: {
  custom: boolean;
  editor: string;
  tags: boolean;
  editing: boolean;
  panel: boolean;
  fill: boolean;
}) {
  const display = !input.editing || input.panel;
  const multiline = inlineEditorIsMultiline(input.editor) && !input.custom;
  return {
    icon: inlineEditorIcon(input.custom ? "text" : input.editor, {
      tags: input.tags,
    }),
    hintKey: multiline
      ? ("inline.panel_hint_multiline" as const)
      : ("inline.panel_hint" as const),
    display,
    inCellEditor: input.editing && !input.panel,
    panel: input.editing && input.panel,
    fillHandle: input.fill && display && !input.editing,
    wide: isWideEditor(input.editor, input.custom),
  };
}

/** The wrapper's flash after a save, fill-target outline and slow-save marker. */
function cellFrameProps(saved: boolean, slow: boolean) {
  return {
    className: cn(
      "relative w-full rounded-sm transition-colors duration-500 motion-reduce:transition-none",
      saved && "bg-primary/10",
      "data-[inline-fill-target]:bg-primary/5 data-[inline-fill-target]:shadow-[inset_0_0_0_1px_var(--primary)]"
    ),
    "data-inline-saved": saved ? "" : undefined,
    "data-inline-slow": slow ? "" : undefined,
  };
}

const showsSaveDelay = (
  enabled: boolean | undefined,
  saving: boolean,
  scheduled: boolean
): boolean => Boolean(enabled && (saving || scheduled));

const invalidAria = (message: string | undefined, id: string) =>
  message ? { "aria-invalid": true as const, "aria-describedby": id } : {};

/** Whether a select or multi-select editor searches its options. */
const isOptionEditor = (editor: string, search: unknown): boolean =>
  Boolean(search) && (editor === "select" || editor === "multiSelect");

/** Whether the list offers "Create …" for the typed text. */
function offersCreation(input: {
  searches: boolean;
  creates: boolean;
  text: string;
  busy: boolean;
  options: readonly InlineEditOption[];
}): boolean {
  if (!(input.searches && input.creates && input.text) || input.busy) {
    return false;
  }
  const wanted = input.text.toLocaleLowerCase();
  return !input.options.some(
    (option) => option.label.trim().toLocaleLowerCase() === wanted
  );
}

/** Long text, JSON and custom editors open in the wide panel. */
const isWideEditor = (editor: string, custom: boolean): boolean =>
  custom || editor === "textarea" || editor === "json";

/** The message of the last refused value, linked to the editor by its id. */
function InlineErrorText({ id, message }: { id: string; message?: string }) {
  if (!message) {
    return null;
  }
  return (
    <p
      className="px-1 text-destructive text-xs"
      data-inline-error=""
      id={id}
      role="alert"
    >
      {message}
    </p>
  );
}

interface InlineDisplayButtonProps {
  children: ReactNode;
  editing: boolean;
  editor: string;
  editorIcon: InlineEditorIcon | null;
  editorKind: string;
  hint: InlineEditHint;
  panel: boolean;
  /** Shown instead of the icon while a save is slow. */
  sendingLabel?: string;
  tooltip: string;
  onClick: (event: MouseEvent<HTMLButtonElement>) => void;
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
  onPaste: (event: ClipboardEvent<HTMLButtonElement>) => void;
}

/** The cell's value as a button: one click or Enter edits it. */
function InlineDisplayButton({
  children,
  editing,
  editor,
  editorIcon,
  editorKind,
  hint,
  panel,
  sendingLabel,
  tooltip,
  onClick,
  onKeyDown,
  onPaste,
}: InlineDisplayButtonProps) {
  const endAligned = editor === "number";
  return (
    <TableTooltip label={tooltip}>
      <button
        aria-expanded={panel ? editing : undefined}
        aria-haspopup={panel ? "dialog" : undefined}
        className={cn(
          "group/inline relative flex min-h-8 w-full cursor-pointer items-center rounded-sm px-0.5 py-1 outline-none",
          endAligned ? "justify-end text-right" : "justify-start text-left",
          // The field outline tells which cells edit in place, on the row's hover tint too.
          "hover:bg-background hover:shadow-[inset_0_0_0_1px_var(--border)]",
          hint === "always" && "shadow-[inset_0_0_0_1px_var(--border)]",
          editing && "shadow-[inset_0_0_0_2px_var(--ring)]",
          "focus-visible:ring-2 focus-visible:ring-primary/30"
        )}
        data-density-control=""
        data-inline-editor={editorKind}
        data-inline-hint={hint}
        data-inline-trigger=""
        onClick={onClick}
        onKeyDown={onKeyDown}
        onPaste={onPaste}
        type="button"
      >
        <ImageCellEditingContext value={true}>
          {children}
        </ImageCellEditingContext>
        {sendingLabel ? (
          <InlineSendingBadge label={sendingLabel} />
        ) : (
          <InlineEditorIconChip
            icon={editing ? null : editorIcon}
            placement={endAligned ? "start" : "end"}
          />
        )}
      </button>
    </TableTooltip>
  );
}

/** A save slower than {@link INLINE_SLOW_SAVE_MS} says it is still sending. */
function InlineSendingBadge({ label }: { label: string }) {
  return (
    <span
      className="pointer-events-none absolute end-1 top-1/2 flex -translate-y-1/2 items-center gap-1 rounded-[5px] border bg-background px-1 text-[11px] text-muted-foreground shadow-sm"
      data-inline-sending=""
    >
      <LoaderCircle
        aria-hidden
        className="size-3 animate-spin motion-reduce:animate-none"
      />
      {label}
    </span>
  );
}

/** The corner a pointer drags down to fill the cells below. */
function InlineFillHandle({
  label,
  onPointerDown,
  onPointerMove,
  onPointerUp,
}: {
  label: string;
  onPointerDown: (event: ReactPointerEvent<HTMLSpanElement>) => void;
  onPointerMove: (event: ReactPointerEvent<HTMLSpanElement>) => void;
  onPointerUp: (event: ReactPointerEvent<HTMLSpanElement>) => void;
}) {
  return (
    <span
      aria-hidden
      className="absolute -end-0.5 -bottom-0.5 hidden size-2 cursor-crosshair rounded-[2px] border border-background bg-primary [div:focus-within>&]:block [div:hover>&]:block"
      data-inline-fill-handle=""
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      title={label}
    />
  );
}

/** The pending autosave bar and the polite "Saving" announcement. */
function InlineSaveProgress({
  delay,
  label,
  progress,
  saving,
  savingLabel,
}: {
  delay: boolean;
  label: string;
  progress: number;
  saving: boolean;
  savingLabel: string;
}) {
  return (
    <>
      {saving ? (
        <span aria-live="polite" className="sr-only">
          {savingLabel}
        </span>
      ) : null}
      {delay ? (
        <div
          className="absolute right-0 bottom-0 left-0 h-[2px] overflow-hidden rounded-full bg-muted"
          title={label}
        >
          <div
            className={cn(
              "h-full bg-primary transition-[width] duration-75 motion-reduce:transition-none",
              saving && "animate-pulse motion-reduce:animate-none"
            )}
            style={{ width: `${saving ? 100 : progress}%` }}
          />
        </div>
      ) : null}
    </>
  );
}

export const InlineEditableCell = memo(
  InlineEditableCellBase
) as typeof InlineEditableCellBase;
