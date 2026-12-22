"use client";

import { AlertDialog } from "@base-ui/react/alert-dialog";
import { Tabs } from "@base-ui/react/tabs";
import type { QueryClient } from "@tanstack/react-query";
import { Clock3, Ellipsis, History, Pencil, Plus, Trash2 } from "lucide-react";
import {
  isValidElement,
  type ReactNode,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { ColumnDefinition } from "../../config/helpers";
import type { DataTableTranslations } from "../../types/translations";
import {
  type DetailActivity,
  type DetailCustomSection,
  type DetailField,
  type DetailHeaderAction,
  type DetailLabels,
  type DetailRecord,
  type DetailRevertHandler,
  type DetailSection,
  deleteConfirmationMatches,
  deleteConfirmationValue,
  detailActivity,
  detailColumns,
  detailDate,
  detailDisplay,
  detailEmptyAction,
  detailInPage,
  detailKeyFields,
  detailLabels,
  detailLayout,
  detailOffersEditAll,
  type DetailLayoutSection,
  detailSections,
  detailSuggestion,
  detailTitle,
  detailValue,
  type RecordDetailsConfig,
} from "../../utils/record-details";
import { RecordSurface, RecordSurfaceHeader } from "../records/record-surface";
import { DetailValue } from "./detail-value";
import { RecordActivity } from "./record-activity";
import { RelatedRecords } from "./related-records";
import { TypedConfirmation } from "./typed-confirmation";
import "./record-details.css";
import { DropdownMenuContent } from "../layers/layered-content";
import {
  type RecordDetailsForm,
  type RecordSavePatch,
  StandaloneRecordEditing,
} from "./standalone-record-editing";

/** Ends a value edited in place; `saved` tells whether it was saved. */
export type DetailFieldEditorDone = (saved: boolean) => void;

export interface RecordDetailsProps {
  /**
   * Outside a table: the form that edits this record, its values in place and
   * all of them ("Edit all"). Needs `onSavePatch`; leave both out to only read.
   */
  form?: RecordDetailsForm;
  /** Saves the values edited with `form`; answers as table actions do. */
  onSavePatch?: RecordSavePatch;
  /** After a save with `form` (or its undo): give the record its new `row`. */
  onSaved?: (patch: Record<string, unknown>, row: DetailRecord) => unknown;
  /** The form's labels outside a table. */
  translations?: DataTableTranslations;
  /** The app's query client, for the form's lookups outside a table. */
  queryClient?: QueryClient;
  /**
   * Edits one value in place (a click on it, or Enter on its button); the
   * table connects it to its form and saves the field alone.
   */
  fieldEditor?: (field: DetailField, done: DetailFieldEditorDone) => ReactNode;
  /** Whether a value can be edited in place (with `fieldEditor`). */
  canEditField?: (field: DetailField) => boolean;
  /** Keeps the surrounding surface mounted while editing the current record. */
  editor?: ReactNode;
  editorBusy?: boolean;
  row: DetailRecord;
  config: RecordDetailsConfig;
  columns?: ColumnDefinition[];
  locale?: string;
  /**
   * With `config.header: "page"`: the element of the page that holds the
   * record's actions, instead of the line of its tabs (`null` until it exists).
   */
  actionsTarget?: HTMLElement | null;
  onClose: () => void;
  onPlanning?: (row: DetailRecord) => void;
  onEdit?: (row: DetailRecord) => void;
  onDelete?: (
    row: DetailRecord
  ) =>
    | Promise<{ success: boolean; error?: string }>
    | { success: boolean; error?: string };
  onDeleted?: (row: DetailRecord) => void;
  onRevertActivity?: DetailRevertHandler;
  onReverted?: (entry: DetailActivity) => void;
  /** Renders a field; return `undefined` for `config.renderField` or the standard renderer. */
  renderField?: (
    field: DetailField,
    value: unknown,
    row: DetailRecord
  ) => ReactNode;
  /** Renders a custom section; return `undefined` for `config.renderSection`. */
  renderSection?: (
    section: DetailCustomSection,
    row: DetailRecord
  ) => ReactNode;
}

/** A render hook's output when React can render it; `undefined` otherwise. */
function asReactNode(value: unknown): ReactNode | undefined {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean" ||
    isValidElement(value)
  ) {
    return value;
  }
  return Array.isArray(value) ? (value as ReactNode[]) : undefined;
}

const APPLE_PLATFORM = /Mac|iPhone|iPad/;

/** The ⋯ menu of a record: "Edit all" (with its shortcut), the host's actions, then "Delete…". */
function DetailHeaderMenu({
  actionPending,
  busy,
  deleteButton,
  hostActions,
  labels,
  onDelete,
  onEdit,
  runAction,
}: {
  actionPending: boolean;
  busy: boolean;
  deleteButton: RefObject<HTMLButtonElement | null>;
  hostActions: readonly DetailHeaderAction[];
  labels: DetailLabels;
  onDelete?: () => void;
  onEdit?: () => void;
  runAction: (action: DetailHeaderAction) => void;
}) {
  const shortcut =
    typeof navigator !== "undefined" && APPLE_PLATFORM.test(navigator.platform)
      ? "⌘E"
      : "Ctrl+E";
  if (!(hostActions.length || onEdit || onDelete)) {
    return null;
  }
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        render={
          <Button
            aria-label={labels.headerActions}
            data-record-edit={onEdit ? "" : undefined}
            disabled={busy}
            ref={onDelete ? deleteButton : undefined}
            size="icon-sm"
            type="button"
            variant="ghost"
          >
            <Ellipsis aria-hidden="true" size={16} />
          </Button>
        }
      />
      <DropdownMenuContent align="end">
        {onEdit ? (
          <DropdownMenuItem
            className="yayaw-detail-menu-item"
            data-record-edit-all=""
            onClick={onEdit}
          >
            <Pencil aria-hidden="true" size={15} />
            {labels.editAll}
            <kbd className="yayaw-detail-kbd">{shortcut}</kbd>
          </DropdownMenuItem>
        ) : null}
        {hostActions.map((action) => (
          <DropdownMenuItem
            disabled={actionPending}
            key={action.id}
            onClick={() => runAction(action)}
            variant={action.variant}
          >
            {asReactNode(action.icon)}
            {action.label}
          </DropdownMenuItem>
        ))}
        {onDelete ? (
          <DropdownMenuItem
            data-record-delete=""
            onClick={onDelete}
            variant="destructive"
          >
            <Trash2 aria-hidden="true" size={15} />
            {labels.deleteMenu}
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Found data to apply, above the fields; answered once, it hides until the record offers another. */
function DetailSuggestionBar({
  config,
  row,
}: {
  config: RecordDetailsConfig;
  row: DetailRecord;
}) {
  const [answeredSuggestion, setAnsweredSuggestion] = useState<string>();
  const [suggestionPending, setSuggestionPending] = useState(false);
  const offered = detailSuggestion(config, row);
  const suggestion =
    offered && answeredSuggestion !== (offered.id ?? offered.title)
      ? offered
      : undefined;
  const answerSuggestion = async (action: "apply" | "dismiss") => {
    if (!suggestion || suggestionPending) {
      return;
    }
    setSuggestionPending(true);
    try {
      await config.onSuggestion?.({ action, row, suggestion });
      setAnsweredSuggestion(suggestion.id ?? suggestion.title);
    } finally {
      setSuggestionPending(false);
    }
  };
  return suggestion ? (
  <div
    className="yayaw-detail-suggestion"
    data-detail-suggestion=""
  >
    <span className="yayaw-detail-suggestion-text">
      <strong>{suggestion.title}</strong>
      {suggestion.description ? (
        <span>{suggestion.description}</span>
      ) : null}
    </span>
    <span className="yayaw-detail-suggestion-actions">
      <Button
        disabled={suggestionPending}
        onClick={() => answerSuggestion("apply")}
        size="sm"
        type="button"
      >
        {suggestion.applyLabel}
      </Button>
      {suggestion.dismissLabel ? (
        <Button
          disabled={suggestionPending}
          onClick={() => answerSuggestion("dismiss")}
          size="sm"
          type="button"
          variant="ghost"
        >
          {suggestion.dismissLabel}
        </Button>
      ) : null}
    </span>
  </div>
) : null;
}

/** When the record changed, and by whom. */
function DetailMeta({
  config,
  labels,
  locale,
  row,
}: {
  config: RecordDetailsConfig;
  labels: DetailLabels;
  locale: string;
  row: DetailRecord;
}) {
  const updated = config.updatedAt?.(row);
  const updatedBy = config.updatedBy?.(row);
  return updated ? (
    <div className="yayaw-detail-meta">
      <Clock3 aria-hidden="true" size={14} />
      <span>
        {labels.updated}{" "}
        <time
          dateTime={updated instanceof Date ? updated.toISOString() : updated}
        >
          {detailDate(updated, locale, true)}
        </time>
        {updatedBy ? (
          <>
            {" "}
            · {labels.by} <strong>{updatedBy}</strong>
          </>
        ) : null}
      </span>
    </div>
  ) : null;
}

function DetailHeader({
  row,
  title,
  config,
  locale,
  labels,
  busy,
  onPlanning,
  onEdit,
  onDelete,
  onClose,
  deleteButton,
  editInMenu,
  keyFields,
  inPage,
  actionsTarget,
  tabs,
}: {
  row: DetailRecord;
  title: string;
  config: RecordDetailsConfig;
  locale: string;
  labels: DetailLabels;
  busy: boolean;
  onPlanning?: (row: DetailRecord) => void;
  onEdit?: (row: DetailRecord) => void;
  onDelete?: () => void;
  onClose: () => void;
  deleteButton: RefObject<HTMLButtonElement | null>;
  /** Values edit in place: "Edit all" and "Delete" sit in the actions menu. */
  editInMenu: boolean;
  keyFields?: ReactNode;
  /** The page shows the title: only the actions are drawn, beside the tabs. */
  inPage: boolean;
  actionsTarget?: HTMLElement | null;
  tabs: ReactNode;
}) {
  const hostActions = config.headerActions ?? [];
  const [actionPending, setActionPending] = useState(false);
  const [actionFailure, setActionFailure] = useState<{
    row: DetailRecord;
    message: string;
  }>();
  const runAction = async (action: DetailHeaderAction) => {
    setActionPending(true);
    setActionFailure(undefined);
    try {
      await action.handler(row);
    } catch (error) {
      setActionFailure({
        row,
        message:
          error instanceof Error ? error.message : labels.headerActionError,
      });
    } finally {
      setActionPending(false);
    }
  };
  const menu = (
    <DetailHeaderMenu
      actionPending={actionPending}
      busy={busy}
      deleteButton={deleteButton}
      hostActions={hostActions}
      labels={labels}
      onDelete={editInMenu ? onDelete : undefined}
      onEdit={editInMenu && onEdit ? () => onEdit(row) : undefined}
      runAction={runAction}
    />
  );
  const actions = (
    <div className="yayaw-detail-actions">
      {onPlanning && (
        <Button
          disabled={busy}
          onClick={() => onPlanning(row)}
          type="button"
          variant="outline"
        >
          {locale.startsWith("fr") ? "Planification" : "Planning"}
        </Button>
      )}
      {onEdit && !editInMenu ? (
        <Button
          data-record-edit=""
          disabled={busy}
          onClick={() => onEdit(row)}
          variant="outline"
        >
          <Pencil aria-hidden="true" size={15} />
          {labels.edit}
        </Button>
      ) : null}
      {onDelete && !editInMenu ? (
        <Button
          className="yayaw-detail-delete"
          disabled={busy}
          onClick={onDelete}
          ref={deleteButton}
          variant="outline"
        >
          <Trash2 aria-hidden="true" size={15} />
          {labels.delete}
        </Button>
      ) : null}
      {inPage ? menu : null}
    </div>
  );
  const failure =
    actionFailure?.row === row ? (
      <p className="yayaw-detail-action-error" role="alert">
        {actionFailure.message}
      </p>
    ) : null;
  const meta = <DetailMeta config={config} labels={labels} locale={locale} row={row} />;
  if (inPage) {
    return (
      <>
        {meta}
        <div className="yayaw-detail-bar">
          {tabs}
          {actionsTarget === undefined ? actions : null}
        </div>
        {actionsTarget ? createPortal(actions, actionsTarget) : null}
        {failure}
      </>
    );
  }
  return (
    <>
      <RecordSurfaceHeader
        busy={busy}
        closeLabel={labels.close}
        description={config.description?.(row)}
        onClose={onClose}
        title={title}
        trailing={menu}
      >
        {actions}
        {failure}
        {keyFields}
      </RecordSurfaceHeader>
      {meta}
      {tabs}
    </>
  );
}

/** Mount with a stable record key; the content works in a drawer, modal, or any page container. */
/** The record's key fields, in its header, or side by side above its sections in a page (none: nothing). */
function DetailKeys({
  children,
  inPage,
}: {
  children: ReactNode[];
  inPage: boolean;
}) {
  return children.length ? (
    <dl className={inPage ? "yayaw-detail-strip" : "yayaw-detail-keys"}>
      {children}
    </dl>
  ) : null;
}

/** One value of a record: read, or edited in place (a pencil opens the field's own control). */
function DetailFieldRow({
  busy,
  content,
  editable,
  editor,
  empty,
  field,
  labels,
  onEdit,
}: {
  busy: boolean;
  content: ReactNode;
  editable: boolean;
  editor: ReactNode;
  empty: boolean;
  field: DetailField;
  labels: DetailLabels;
  onEdit: () => void;
}) {
  const labelId = `yayaw-detail-label-${field.id}`;
  const editing = editable && editor !== undefined;
  let value = content;
  if (editing) {
    value = editor;
  } else if (editable) {
    value = (
      <>
        <span className="yayaw-detail-value">
          {empty ? (
            <span className="yayaw-detail-add">{labels.addValue}</span>
          ) : (
            content
          )}
        </span>
        <button
          aria-describedby={labelId}
          aria-label={labels.editField.replaceAll("{field}", field.label)}
          className="yayaw-detail-edit-trigger"
          data-edit-field={field.id}
          disabled={busy}
          onClick={onEdit}
          type="button"
        >
          <Pencil aria-hidden="true" size={14} />
        </button>
      </>
    );
  }
  return (
    <div
      className="yayaw-detail-field"
      data-editable={editable ? "" : undefined}
      data-editing={editing ? "" : undefined}
      data-label-hidden={field.hideLabel ? "" : undefined}
    >
      <dt id={labelId}>{field.label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

/** Values edited one at a time where they are shown, and ⌘E / Ctrl+E for "Edit all". */
function useInPlaceEditing({
  actionsTarget,
  canEditField,
  contentRef,
  editMode,
  editor,
  fieldEditor,
  inPage,
  onEdit,
  row,
}: {
  actionsTarget?: HTMLElement | null;
  canEditField?: (field: DetailField) => boolean;
  contentRef: RefObject<HTMLElement | null>;
  editMode?: "field" | "form";
  editor?: ReactNode;
  fieldEditor?: (field: DetailField, done: DetailFieldEditorDone) => ReactNode;
  inPage: boolean;
  onEdit?: (row: DetailRecord) => void;
  row: DetailRecord;
}) {
  const editInPlace = Boolean(fieldEditor && editMode !== "form");
  const [editingField, setEditingField] = useState<string>();
  const editable = (field: DetailField) =>
    editInPlace && (canEditField?.(field) ?? true);
  const finishField = (id: string) => () => {
    setEditingField(undefined);
    // The pencil of the field takes the focus back.
    requestAnimationFrame(() =>
      [
        ...(contentRef.current?.querySelectorAll<HTMLElement>(
          "[data-edit-field]"
        ) ?? []),
      ]
        .find((item) => item.dataset.editField === id)
        ?.focus()
    );
  };
  const editorFor = (field: DetailField) =>
    editingField === field.id
      ? fieldEditor?.(field, finishField(field.id))
      : undefined;
  useEditAllShortcut(
    contentRef,
    onEdit && !editor
      ? () => {
          setEditingField(undefined);
          onEdit(row);
        }
      : undefined,
    inPage ? (actionsTarget ?? null) : undefined
  );
  return { editInPlace, editingField, setEditingField, editable, editorFor };
}

/**
 * ⌘E / Ctrl+E while the focus is in the record's surface (the dialog around it,
 * once mounted). In a page (`page` defined), also from its actions or from nowhere.
 */
function useEditAllShortcut(
  contentRef: RefObject<HTMLElement | null>,
  editAll: (() => void) | undefined,
  page?: HTMLElement | null
) {
  const latest = useRef(editAll);
  latest.current = editAll;
  const enabled = Boolean(editAll);
  useEffect(() => {
    if (!enabled) {
      return;
    }
    const onKey = (event: KeyboardEvent) => {
      const content = contentRef.current;
      const root = content?.closest<HTMLElement>('[role="dialog"]') ?? content;
      const { target } = event;
      const inside =
        root &&
        target instanceof Node &&
        (root.contains(target) ||
          page?.contains(target) ||
          (page !== undefined && target === document.body));
      const shortcut =
        (event.metaKey || event.ctrlKey) &&
        !event.altKey &&
        event.key.toLowerCase() === "e";
      if (inside && shortcut) {
        event.preventDefault();
        latest.current?.();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [contentRef, enabled, page]);
}

/** Leaving "Edit all" gives the focus back to the button that opens it. */
function useFocusAfterEditing(
  contentRef: RefObject<HTMLElement | null>,
  actionsTarget: HTMLElement | null | undefined,
  editor: ReactNode
) {
  const wasEditing = useRef(false);
  useEffect(() => {
    if (wasEditing.current && !editor) {
      const trigger = "[data-record-edit]";
      const button =
        contentRef.current?.querySelector<HTMLElement>(trigger) ??
        actionsTarget?.querySelector<HTMLElement>(trigger);
      button?.focus();
    }
    wasEditing.current = Boolean(editor);
  }, [actionsTarget, contentRef, editor]);
}

/** The host's button under a section ("Add an address"). */
function SectionAction({
  config,
  row,
  section,
}: {
  config: RecordDetailsConfig;
  row: DetailRecord;
  section: DetailSection | DetailCustomSection;
}) {
  const { action } = section;
  const { onSectionAction } = config;
  return action && onSectionAction ? (
    <button
      className="yayaw-detail-related-button yayaw-detail-section-action"
      data-section-action={action.action}
      onClick={() => onSectionAction({ action: action.action, row, section })}
      type="button"
    >
      <Plus aria-hidden="true" size={14} />
      {action.label}
    </button>
  ) : null;
}

/** The record's sections, in one or two columns. */
function DetailSections({
  config,
  fieldRow,
  labels,
  layout,
  locale,
  renderSection,
  row,
}: {
  config: RecordDetailsConfig;
  fieldRow: (field: DetailField) => ReactNode;
  labels: DetailLabels;
  layout: readonly DetailLayoutSection[];
  locale: string;
  renderSection: RecordDetailsProps["renderSection"];
  row: DetailRecord;
}) {
  const sectionOf = (item: DetailLayoutSection) => {
              if (item.kind === "related") {
                return (
                  <RelatedRecords
                    key={item.section.id}
                    labels={labels}
                    loadRelated={config.loadRelated}
                    locale={locale}
                    onRelatedAction={config.onRelatedAction}
                    row={row}
                    section={item.section}
                  />
                );
              }
              if (item.kind === "custom") {
                const custom =
                  renderSection?.(item.section, row) ??
                  asReactNode(config.renderSection?.(item.section, row));
                return custom == null ? null : (
                  <section
                    className="yayaw-detail-section"
                    data-custom-section={item.section.id}
                    key={item.section.id}
                  >
                    <h3>{item.section.title}</h3>
                    {item.section.description ? (
                      <p className="yayaw-detail-description">
                        {item.section.description}
                      </p>
                    ) : null}
                    {custom}
                    <SectionAction config={config} row={row} section={item.section} />
                  </section>
                );
              }
              const section = item.section;
              return (
                <section className="yayaw-detail-section" key={section.id}>
                  <h3>{section.title}</h3>
                  {section.description ? (
                    <p className="yayaw-detail-description">
                      {section.description}
                    </p>
                  ) : null}
                  <dl>{section.fields.map(fieldRow)}</dl>
                  <SectionAction config={config} row={row} section={section} />
                </section>
              );
  };
  return (
    <div className="yayaw-detail-columns">
      {detailColumns(layout).map((column) => (
        <div
          className="yayaw-detail-column"
          data-column={column.id}
          key={column.id}
        >
          {column.items.map(sectionOf)}
        </div>
      ))}
    </div>
  );
}

export function RecordDetails(props: RecordDetailsProps) {
  const {
    form,
    onSavePatch,
    onSaved,
    translations,
    queryClient,
    ...details
  } = props;
  if (!(form && onSavePatch)) {
    return <RecordDetailsView {...details} />;
  }
  return (
    <StandaloneRecordEditing
      columns={details.columns ?? []}
      config={details.config}
      form={form}
      locale={details.locale ?? "en"}
      onSaved={onSaved}
      onSavePatch={onSavePatch}
      queryClient={queryClient}
      row={details.row}
      translations={translations}
    >
      {(editing) => <RecordDetailsView {...details} {...editing} />}
    </StandaloneRecordEditing>
  );
}

function DetailTabList({
  count,
  labels,
}: {
  count: number;
  labels: DetailLabels;
}) {
  return (
    <Tabs.List aria-label={labels.record} className="yayaw-detail-tablist">
      <Tabs.Tab value="details">{labels.details}</Tabs.Tab>
      <Tabs.Tab value="activity">
        <History aria-hidden="true" size={15} />
        {labels.activity}
        <span className="yayaw-detail-count">{count}</span>
      </Tabs.Tab>
    </Tabs.List>
  );
}

/** A tab's content; without tabs, the values alone. */
function DetailPanel({
  children,
  tabbed,
  value,
}: {
  children: ReactNode;
  tabbed: boolean;
  value: "activity" | "details";
}) {
  const className = "yayaw-detail-body yayaw-record-body";
  if (tabbed) {
    return (
      <Tabs.Panel
        className={className}
        keepMounted={value === "activity"}
        value={value}
      >
        {children}
      </Tabs.Panel>
    );
  }
  return value === "details" ? (
    <div className={className}>{children}</div>
  ) : null;
}

function RecordDetailsView({
  canEditField,
  fieldEditor,
  actionsTarget,
  editor,
  editorBusy,
  row,
  config,
  columns = [],
  locale = "en",
  onClose,
  onPlanning,
  onEdit: openForm,
  onDelete,
  onDeleted,
  onRevertActivity,
  onReverted,
  renderField,
  renderSection,
}: Omit<
  RecordDetailsProps,
  "form" | "onSavePatch" | "onSaved" | "queryClient" | "translations"
>) {
  const contentRef = useRef<HTMLElement>(null);
  useFocusAfterEditing(contentRef, actionsTarget, editor);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const deletionPending = useRef(false);
  const [error, setError] = useState("");
  const cancelButton = useRef<HTMLButtonElement>(null);
  const deleteButton = useRef<HTMLButtonElement>(null);
  const typedInput = useRef<HTMLInputElement>(null);
  const [typed, setTyped] = useState("");
  const labels = detailLabels(locale, config.labels);
  const title = detailTitle(config, row, labels.record);
  const sections = detailSections(config, columns, row, labels.details);
  const fullLayout = detailLayout(config, columns, row, labels.details);
  const { keyFields, layout } = detailKeyFields(config, fullLayout);
  const inPage = detailInPage(config);
  const tabbed = config.activityTab !== false;
  const onEdit = detailOffersEditAll(config) ? openForm : undefined;
  const { editInPlace, editingField, setEditingField, editable, editorFor } =
    useInPlaceEditing({
      actionsTarget,
      canEditField,
      contentRef,
      editMode: config.editMode,
      editor,
      fieldEditor,
      inPage,
      onEdit,
      row,
    });
  const fields = sections.flatMap((section) => section.fields);
  const expected = deleteConfirmationValue(
    config.deleteConfirmation,
    { row, title },
    labels
  );
  const confirmed = deleteConfirmationMatches(
    expected,
    typed,
    config.deleteConfirmation
  );
  const fieldContent = (field: DetailField) => {
    const value = detailValue(row, field);
    const emptyAction = detailEmptyAction(config, field, value);
    const custom =
      renderField?.(field, value, row) ??
      asReactNode(config.renderField?.(field, value, row));
    if (custom == null && emptyAction) {
      return (
        <button
          aria-label={`${emptyAction.label} : ${field.label}`}
          className="yayaw-detail-empty-action"
          onClick={() => emptyAction.onClick({ field, row })}
          type="button"
        >
          {emptyAction.label}
        </button>
      );
    }
    return (
      custom ?? (
        <DetailValue
          field={field}
          labels={labels}
          locale={locale}
          row={row}
          value={value}
        />
      )
    );
  };
  const fieldRow = (field: DetailField) => (
    <DetailFieldRow
      busy={Boolean(editingField) || confirming || deleting}
      content={fieldContent(field)}
      editable={editable(field)}
      editor={editorFor(field)}
      empty={
        detailDisplay(field, detailValue(row, field), row, locale, labels)
          .kind === "empty"
      }
      field={field}
      key={field.id}
      labels={labels}
      onEdit={() => setEditingField(field.id)}
    />
  );
  const keys = (
    <DetailKeys inPage={inPage}>{keyFields.map(fieldRow)}</DetailKeys>
  );
  const activity = detailActivity(config, row);
  const [undoPending, setUndoPending] = useState(false);
  const confirmDelete = async () => {
    if (!onDelete || deletionPending.current || undoPending || !confirmed) {
      return;
    }
    deletionPending.current = true;
    setDeleting(true);
    setError("");
    try {
      const result = await onDelete(row);
      if (!result.success) {
        throw new Error(result.error ?? labels.deleteError);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : labels.deleteError);
      return;
    } finally {
      deletionPending.current = false;
      setDeleting(false);
    }
    // Refresh callbacks run outside mutation error handling, so a completed delete cannot be repeated.
    setConfirming(false);
    onClose();
    onDeleted?.(row);
  };
  const content = (
    <>
      <article
        aria-busy={deleting || undoPending}
        aria-label={title}
        className="yayaw-detail yayaw-record-content"
        data-in-page={inPage ? "" : undefined}
        data-tabs={tabbed ? undefined : "none"}
        ref={contentRef}
      >
        <Tabs.Root
          className="yayaw-detail-tabs yayaw-record-content"
          defaultValue="details"
        >
          <DetailHeader
            actionsTarget={actionsTarget}
            busy={confirming || deleting || undoPending}
            config={config}
            deleteButton={deleteButton}
            editInMenu={editInPlace}
            inPage={inPage}
            keyFields={keys}
            labels={labels}
            locale={locale}
            onClose={onClose}
            onDelete={
              onDelete
                ? () => {
                    setError("");
                    setTyped("");
                    setConfirming(true);
                  }
                : undefined
            }
            onEdit={onEdit}
            onPlanning={onPlanning}
            row={row}
            tabs={
              tabbed ? (
                <DetailTabList count={activity.length} labels={labels} />
              ) : null
            }
            title={title}
          />
          <DetailPanel tabbed={tabbed} value="details">
            {inPage ? keys : null}
            <DetailSuggestionBar config={config} row={row} />
            <DetailSections
              config={config}
              fieldRow={fieldRow}
              labels={labels}
              layout={layout}
              locale={locale}
              renderSection={renderSection}
              row={row}
            />
            {layout.length === 0 ? (
              <p className="yayaw-detail-empty">{labels.empty}</p>
            ) : null}
          </DetailPanel>
          {/* Kept mounted: a pending or completed undo survives switching tabs. */}
          <DetailPanel tabbed={tabbed} value="activity">
            <RecordActivity
              activity={activity}
              config={config}
              disabled={deleting || confirming}
              fields={fields}
              labels={labels}
              locale={locale}
              onPendingChange={setUndoPending}
              onRevertActivity={onRevertActivity}
              onReverted={onReverted}
              row={row}
            />
          </DetailPanel>
        </Tabs.Root>
      </article>
      <AlertDialog.Root
        onOpenChange={(open) => {
          if (!deleting) {
            setConfirming(open);
          }
        }}
        open={confirming}
      >
        <AlertDialog.Portal>
          <AlertDialog.Backdrop className="yayaw-detail-overlay yayaw-detail-overlay-confirm" />
          <AlertDialog.Popup
            className="yayaw-detail-surface yayaw-detail-confirm-surface"
            finalFocus={deleteButton}
            initialFocus={expected === undefined ? cancelButton : typedInput}
          >
            <AlertDialog.Title>{labels.confirmDelete}</AlertDialog.Title>
            <AlertDialog.Description>
              {labels.deleteDescription}
            </AlertDialog.Description>
            <strong>{title}</strong>
            {expected === undefined ? null : (
              <TypedConfirmation
                confirmation={config.deleteConfirmation}
                disabled={deleting}
                expected={expected}
                inputRef={typedInput}
                labels={labels}
                onChange={setTyped}
                onSubmit={confirmDelete}
                value={typed}
              />
            )}
            {error ? <p role="alert">{error}</p> : null}
            <div className="yayaw-detail-actions">
              <Button
                disabled={deleting}
                onClick={() => setConfirming(false)}
                ref={cancelButton}
                variant="outline"
              >
                {labels.cancel}
              </Button>
              <Button
                disabled={deleting || !onDelete || !confirmed}
                onClick={confirmDelete}
                variant="destructive"
              >
                {deleting ? labels.deleting : labels.delete}
              </Button>
            </div>
          </AlertDialog.Popup>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </>
  );
  return (
    <RecordSurface
      busy={deleting || confirming || undoPending || editorBusy}
      onClose={onClose}
      presentation={config.presentation}
      title={title}
      width={config.width}
    >
      {editor ?? content}
    </RecordSurface>
  );
}
