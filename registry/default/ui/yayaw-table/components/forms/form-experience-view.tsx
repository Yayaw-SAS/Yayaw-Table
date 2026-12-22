"use client";

/**
 * React rendering of the shared form experience (`utils/form-experience`):
 * field frames on the 6-column grid, sections with anchors and folding, the
 * error summary, segmented and card choices, date shortcuts, read-only and
 * computed values, linked records with Browse, and inline collections.
 */

import { ChevronDown, GripVertical, Star, Trash2, X } from "lucide-react";
import {
  type CSSProperties,
  type DragEvent,
  type ReactNode,
  useCallback,
  useContext,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslations } from "../../providers/table-provider";
import { todayDay, translationLookup } from "../../utils/field-kit";
import {
  applyCollectionTemplate,
  collectionDuplicates,
  collectionTotals,
  dateShortcuts,
  ensureSinglePrimary,
  type FormSectionShape,
  type FormUxLabelKey,
  formErrorSummary,
  formUxLabel,
  moveCollectionItem,
  setPrimaryItem,
} from "../../utils/form-experience";
import { optionControlKey } from "../../utils/table-contracts";
import { OptionIcon } from "../option-icon";
import { RecordSurface, RecordSurfaceHeader } from "../records/record-surface";
import { CreatePanelContext } from "./fields/field-create";
import { TablePickerField } from "./fields/table-picker-field";
import type {
  AnyFieldDefinition,
  CollectionFieldDefinition,
  FieldValues,
  FormConfigContext,
  FormFieldApi,
  FormSelectOption,
  TablePickerFieldDefinition,
} from "./types";
import "../../utils/form-experience.css";

/** A form label in the table's language (host translations first). */
export function useFormUx() {
  const { locale, translations } = useTranslations();
  const translate = useMemo(
    () => translationLookup(translations),
    [translations]
  );
  return useCallback(
    (key: FormUxLabelKey, params?: Record<string, number | string>) =>
      formUxLabel(key, locale, translate, params),
    [locale, translate]
  );
}

export function FormFieldFrame({
  field,
  span,
  marker,
  changed,
  hint,
  hintId,
  note,
  onRevert,
  children,
}: {
  field: AnyFieldDefinition;
  span: number;
  marker?: "optional" | "required";
  changed?: boolean;
  hint?: string;
  hintId: string;
  note?: string;
  onRevert?: () => void;
  children: ReactNode;
}) {
  const ux = useFormUx();
  const showMeta = Boolean(hint || note || changed);
  return (
    <div
      className="yayaw-fx-cell"
      data-field-name={String(field.name)}
      style={{ "--fx-span": span } as CSSProperties}
    >
      <div
        className="yayaw-fx-field"
        data-changed={changed ? "" : undefined}
        data-required-marker={marker}
        style={
          marker === "optional"
            ? ({
                "--fx-optional-label": JSON.stringify(ux("formUx.optional")),
              } as CSSProperties)
            : undefined
        }
      >
        {children}
        {showMeta ? (
          <div className="yayaw-fx-field-meta">
            {hint ? (
              <p className="yayaw-fx-hint" id={hintId}>
                {hint}
              </p>
            ) : null}
            {note ? <span>{note}</span> : null}
            {changed && onRevert ? (
              <>
                <span>{ux("formUx.changed")}</span>
                <button
                  aria-label={ux("formUx.revertField", { label: field.label })}
                  className="yayaw-fx-revert"
                  onClick={onRevert}
                  type="button"
                >
                  {ux("formUx.revert")}
                </button>
              </>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** The field's label and value, shown but never edited (read only or computed). */
export function ReadOnlyFieldView({
  field,
  value,
  computed,
}: {
  field: AnyFieldDefinition;
  value: unknown;
  computed: boolean;
}) {
  const ux = useFormUx();
  const { locale } = useTranslations();
  const id = useId();
  return (
    <>
      <span className="font-medium text-sm" id={id}>
        {field.label}
      </span>
      <output aria-labelledby={id} className="yayaw-fx-readonly">
        {displayValue(field, value, locale)}
      </output>
      <span className="yayaw-fx-hint">
        {ux(computed ? "formUx.computed" : "formUx.readOnly")}
      </span>
    </>
  );
}

function displayValue(
  field: AnyFieldDefinition,
  value: unknown,
  locale = "en"
): string {
  const options = Array.isArray(field.options) ? field.options : [];
  const label = (item: unknown) =>
    options.find((option) => Object.is(option.value, item))?.label ??
    formatScalar(item, locale);
  if (Array.isArray(value)) {
    return value.map(label).join(", ") || "—";
  }
  return value === null || value === undefined || value === ""
    ? "—"
    : label(value);
}

function formatScalar(value: unknown, locale: string): string {
  if (typeof value === "number") {
    return new Intl.NumberFormat(locale).format(value);
  }
  if (typeof value === "boolean") {
    return value ? "✓" : "✗";
  }
  if (value instanceof Date) {
    return new Intl.DateTimeFormat(locale).format(value);
  }
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}

function SectionErrorBadge({ count }: { count: number }) {
  const ux = useFormUx();
  return (
    <>
      <span aria-hidden="true" className="yayaw-fx-badge">
        {count}
      </span>
      <span className="sr-only">{ux("formUx.sectionErrors", { count })}</span>
    </>
  );
}

export function FormSectionNav({
  sections,
  errors,
  mode,
  active,
  onSelect,
}: {
  sections: (FormSectionShape & { domId: string })[];
  errors: Record<string, number>;
  mode: "anchors" | "tabs";
  active?: string;
  onSelect: (id: string) => void;
}) {
  const ux = useFormUx();
  if (mode === "tabs") {
    return (
      <div
        aria-label={ux("formUx.sections")}
        className="yayaw-fx-nav"
        role="tablist"
      >
        {sections.map((section) => (
          <button
            aria-controls={section.domId}
            aria-selected={active === section.id}
            key={section.id}
            onClick={() => onSelect(section.id)}
            role="tab"
            type="button"
          >
            {section.title ?? ux("formUx.other")}
            {errors[section.id] ? (
              <SectionErrorBadge count={errors[section.id] ?? 0} />
            ) : null}
          </button>
        ))}
      </div>
    );
  }
  return (
    <nav aria-label={ux("formUx.sections")} className="yayaw-fx-nav">
      {sections.map((section) => (
        <a
          aria-current={active === section.id ? "true" : undefined}
          href={`#${section.domId}`}
          key={section.id}
          onClick={(event) => {
            event.preventDefault();
            onSelect(section.id);
          }}
        >
          {section.title ?? ux("formUx.other")}
          {errors[section.id] ? (
            <SectionErrorBadge count={errors[section.id] ?? 0} />
          ) : null}
        </a>
      ))}
    </nav>
  );
}

export function FormSectionView({
  section,
  domId,
  title,
  description,
  open,
  onToggle,
  errorCount,
  hidden,
  children,
}: {
  section: FormSectionShape;
  domId: string;
  title?: string;
  description?: string;
  open: boolean;
  onToggle: () => void;
  errorCount: number;
  hidden?: boolean;
  children: ReactNode;
}) {
  const contentId = `${domId}-content`;
  const heading = title ? (
    <h3 className="yayaw-fx-section-title" id={`${domId}-title`}>
      {section.collapsible ? (
        <button
          aria-controls={contentId}
          aria-expanded={open}
          className="yayaw-fx-section-toggle"
          onClick={onToggle}
          type="button"
        >
          <ChevronDown aria-hidden="true" size={16} />
          {title}
          {errorCount ? <SectionErrorBadge count={errorCount ?? 0} /> : null}
        </button>
      ) : (
        title
      )}
    </h3>
  ) : null;
  return (
    <section
      aria-labelledby={title ? `${domId}-title` : undefined}
      className="yayaw-fx-section"
      hidden={hidden}
      id={domId}
    >
      {heading || description ? (
        <header>
          {heading}
          {description ? (
            <p className="yayaw-fx-section-description">{description}</p>
          ) : null}
        </header>
      ) : null}
      <div className="yayaw-fx-grid" hidden={!open} id={contentId}>
        {children}
      </div>
    </section>
  );
}

export function FormErrorSummary({
  errors,
  fields,
  onSelect,
  summaryRef,
}: {
  errors: Record<string, string>;
  fields: { name: string; label: string }[];
  onSelect: (name: string) => void;
  summaryRef?: React.Ref<HTMLDivElement>;
}) {
  const ux = useFormUx();
  const { items, formError } = formErrorSummary(errors, fields);
  if (!(items.length || formError)) {
    return null;
  }
  return (
    <div
      className="yayaw-fx-summary"
      data-form-error-summary=""
      ref={summaryRef}
      role="alert"
      tabIndex={-1}
    >
      {formError ? <p>{formError}</p> : null}
      {items.length ? (
        <>
          <p>{ux("formUx.errorSummary", { count: items.length })}</p>
          <ul>
            {items.map((item) => (
              <li key={item.path}>
                <a
                  href={`#field-${item.name}`}
                  onClick={(event) => {
                    event.preventDefault();
                    onSelect(item.name);
                  }}
                >
                  {item.link}
                </a>
                {item.rest}
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}

function ChoiceLegend({ field }: { field: AnyFieldDefinition }) {
  return (
    <legend
      className={
        field.hideLabel ? "yayaw-fx-hidden-label" : "mb-2 font-medium text-sm"
      }
    >
      {field.label}
    </legend>
  );
}

/**
 * A short list as one row of segments (`control: "segmented"`) or as rounded
 * choices with their icons (`control: "pills"`): native radios, so arrow keys
 * move the choice.
 */
export function SegmentedField({
  control = "segmented",
  field,
  fieldApi,
}: {
  control?: "segmented" | "pills";
  field: AnyFieldDefinition;
  fieldApi: FormFieldApi<unknown>;
}) {
  const name = useId();
  const options = Array.isArray(field.options) ? field.options : [];
  const errors = fieldApi.state.meta.errors;
  const helpId = `${name}-help`;
  const errorId = `${name}-error`;
  const describedBy =
    [field.description ? helpId : "", errors.length ? errorId : ""]
      .filter(Boolean)
      .join(" ") || undefined;
  return (
    <fieldset
      aria-describedby={describedBy}
      className="min-w-0"
      data-pills-field={control === "pills" ? "" : undefined}
      data-segmented-field={control === "segmented" ? "" : undefined}
      disabled={field.disabled === true}
    >
      <ChoiceLegend field={field} />
      <div className={`yayaw-fx-${control}`}>
        {options.map((option) => (
          <label key={optionControlKey(option.value)}>
            <input
              aria-invalid={errors.length > 0 || undefined}
              checked={Object.is(option.value, fieldApi.state.value)}
              disabled={option.disabled}
              name={name}
              onBlur={fieldApi.handleBlur}
              onChange={() => fieldApi.handleChange(option.value)}
              required={field.required}
              type="radio"
            />
            <OptionIcon option={option} />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
      {field.description ? (
        <p className="yayaw-fx-hint" id={helpId}>
          {field.description}
        </p>
      ) : null}
      {errors.length ? (
        <p className="yayaw-fx-error" id={errorId}>
          {errors.join("; ")}
        </p>
      ) : null}
    </fieldset>
  );
}

/** Options as cards with an optional detail (`control: "cards"`). */
export function ChoiceCardsField({
  field,
  fieldApi,
}: {
  field: AnyFieldDefinition;
  fieldApi: FormFieldApi<unknown>;
}) {
  const name = useId();
  const options = Array.isArray(field.options) ? field.options : [];
  const errors = fieldApi.state.meta.errors;
  return (
    <fieldset
      aria-invalid={errors.length > 0 || undefined}
      className="min-w-0"
      disabled={field.disabled === true}
    >
      <ChoiceLegend field={field} />
      <div className="yayaw-fx-cards">
        {options.map((option) => (
          <label className="yayaw-fx-card" key={optionControlKey(option.value)}>
            <input
              checked={Object.is(option.value, fieldApi.state.value)}
              disabled={option.disabled}
              name={name}
              onBlur={fieldApi.handleBlur}
              onChange={() => fieldApi.handleChange(option.value)}
              required={field.required}
              type="radio"
            />
            <span>
              {option.label}
              {(option as FormSelectOption & { description?: string })
                .description ? (
                <small>
                  {
                    (option as FormSelectOption & { description?: string })
                      .description
                  }
                </small>
              ) : null}
            </span>
          </label>
        ))}
      </div>
      {field.description ? (
        <p className="yayaw-fx-hint">{field.description}</p>
      ) : null}
      {errors.length ? (
        <p className="yayaw-fx-error">{errors.join("; ")}</p>
      ) : null}
    </fieldset>
  );
}

/** Today, +7 days, end of month: one click under a date field. */
export function DateShortcuts({
  withTime,
  onPick,
  disabled,
}: {
  withTime?: boolean;
  onPick: (value: string) => void;
  disabled?: boolean;
}) {
  const ux = useFormUx();
  return (
    <div className="yayaw-fx-shortcuts" data-date-shortcuts="">
      {dateShortcuts(todayDay()).map((shortcut) => (
        <button
          disabled={disabled}
          key={shortcut.id}
          onClick={() =>
            onPick(
              withTime
                ? new Date(`${shortcut.day}T00:00:00`).toISOString()
                : shortcut.day
            )
          }
          type="button"
        >
          {ux(shortcut.label)}
        </button>
      ))}
    </div>
  );
}

const rowLabel = (row: Record<string, unknown>, id: string): string => {
  for (const key of ["name", "title", "label"]) {
    if (typeof row[key] === "string" && row[key]) {
      return row[key] as string;
    }
  }
  return id;
};

/**
 * A `tablePicker` as linked records: the chosen records as chips, Browse
 * opening the table in a stacked panel, Done returning to the form.
 */
export function LinkedRecordsField<TFieldValues extends FieldValues>({
  context,
  field,
  fieldApi,
}: {
  context: FormConfigContext<TFieldValues>;
  field: TablePickerFieldDefinition<TFieldValues>;
  fieldApi: FormFieldApi<unknown>;
}) {
  const ux = useFormUx();
  const labelId = useId();
  const browseRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const picker = field.tablePicker;
  const multiple = picker.multiple !== false;
  const localRows =
    typeof picker.data === "function" ? picker.data(context) : picker.data;
  const [labels, setLabels] = useState<Record<string, string>>(() => {
    const known: Record<string, string> = {};
    for (const row of localRows ?? []) {
      const id = String(picker.getRowId?.(row) ?? row.id ?? row._id ?? "");
      known[id] = picker.getLabel?.(row) ?? rowLabel(row, id);
    }
    return known;
  });
  const remember = useCallback(
    (rows: Record<string, unknown>[]) => {
      setLabels((previous) => {
        const next = { ...previous };
        for (const row of rows) {
          const id = String(picker.getRowId?.(row) ?? row.id ?? row._id ?? "");
          next[id] = picker.getLabel?.(row) ?? rowLabel(row, id);
        }
        return next;
      });
    },
    [picker]
  );
  const current = fieldApi.state.value;
  const listed = Array.isArray(current) ? current : [];
  const selected = (multiple ? listed : [current]).filter(
    (value) => value !== null && value !== undefined && value !== ""
  );
  const remove = (value: unknown) =>
    fieldApi.handleChange(
      multiple ? selected.filter((item) => !Object.is(item, value)) : null
    );
  const close = () => {
    setOpen(false);
    fieldApi.handleBlur();
    requestAnimationFrame(() => browseRef.current?.focus());
  };
  return (
    <div className="yayaw-fx-field" data-linked-records="">
      <span className="font-medium text-sm" id={labelId}>
        {field.label}
      </span>
      {field.description ? (
        <p className="yayaw-fx-hint">{field.description}</p>
      ) : null}
      <fieldset aria-labelledby={labelId} className="yayaw-fx-linked">
        {selected.length ? (
          <ul>
            {selected.map((value) => {
              const label = labels[String(value)] ?? String(value);
              return (
                <li className="yayaw-fx-chip" key={String(value)}>
                  {label}
                  <button
                    aria-label={ux("formUx.remove", { label })}
                    disabled={field.disabled === true}
                    onClick={() => remove(value)}
                    type="button"
                  >
                    <X aria-hidden="true" size={12} />
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <span className="yayaw-fx-linked-empty">
            {ux("formUx.linkedEmpty")}
          </span>
        )}
        <button
          className="yayaw-fx-button"
          disabled={field.disabled === true}
          onClick={() => setOpen(true)}
          ref={browseRef}
          type="button"
        >
          {ux("formUx.browse")}
        </button>
      </fieldset>
      {fieldApi.state.meta.errors.length ? (
        <p className="yayaw-fx-error">
          {fieldApi.state.meta.errors.join("; ")}
        </p>
      ) : null}
      {open ? (
        <RecordSurface
          onClose={close}
          presentation="drawer"
          title={field.label}
          width="56rem"
        >
          <div className="yayaw-record-content" data-linked-browser="">
            <RecordSurfaceHeader
              closeLabel={ux("formUx.close")}
              description={ux("formUx.linkedCount", { count: selected.length })}
              onClose={close}
              title={field.label}
            />
            <div className="yayaw-record-body">
              <TablePickerField
                context={context}
                field={{
                  ...field,
                  tablePicker: { ...picker, display: "table" },
                }}
                fieldApi={fieldApi}
                hideLegend
                onRowsSeen={remember}
              />
            </div>
            <footer className="yayaw-record-footer">
              <button
                className="yayaw-fx-button"
                data-variant="primary"
                onClick={close}
                type="button"
              >
                {ux("formUx.done")}
              </button>
            </footer>
          </div>
        </RecordSurface>
      ) : null}
    </div>
  );
}

type Item = Record<string, unknown>;

/**
 * A collection as an inline table: rows edited in place, dragged or moved
 * to reorder, totals in the footer, repeated values flagged, filled from a
 * template, and one primary row.
 */
export function InlineCollectionField({
  field,
  fieldApi,
}: {
  field: CollectionFieldDefinition;
  fieldApi: FormFieldApi<unknown>;
}) {
  const ux = useFormUx();
  const { locale } = useTranslations();
  const labelId = useId();
  const [dragging, setDragging] = useState<number>();
  const items = (
    Array.isArray(fieldApi.state.value) ? fieldApi.state.value : []
  ) as Item[];
  const columns = (field.itemFields ?? []).filter(
    (item) => item.name !== field.primaryKey
  );
  const duplicates = collectionDuplicates(items, field.unique);
  const totals = collectionTotals(items, field.totals);
  const disabled = field.disabled === true;
  const sortable = field.sortable !== false;
  const commit = (next: Item[]) =>
    fieldApi.handleChange(
      field.primaryKey ? ensureSinglePrimary(next, field.primaryKey) : next
    );
  const update = (index: number, name: string, value: unknown) =>
    fieldApi.handleChange(
      items.map((item, position) =>
        position === index ? { ...item, [name]: value } : item
      )
    );
  const add = () => {
    const created =
      field.createItem?.(items) ??
      Object.fromEntries(
        columns.map((column) => [column.name, column.defaultValue ?? ""])
      );
    commit([...items, created]);
  };
  const keyOf = (item: Item, index: number) =>
    field.getItemKey?.(item, index) ?? String(item.id ?? `row-${index}`);
  const onDrop = (event: DragEvent, index: number) => {
    event.preventDefault();
    if (dragging !== undefined && dragging !== index) {
      fieldApi.handleChange(moveCollectionItem(items, dragging, index));
    }
    setDragging(undefined);
  };
  const totalText = (name: string) =>
    totals[name] === undefined
      ? ""
      : new Intl.NumberFormat(locale).format(totals[name] ?? 0);
  return (
    <div className="yayaw-fx-field" data-collection-inline="">
      <span className="font-medium text-sm" id={labelId}>
        {field.label}
      </span>
      {field.description ? (
        <p className="yayaw-fx-hint">{field.description}</p>
      ) : null}
      {field.templates?.length ? (
        <div className="yayaw-fx-actions">
          <span className="yayaw-fx-hint">{ux("formUx.fromTemplate")}</span>
          {field.templates.map((template) => (
            <button
              className="yayaw-fx-button"
              disabled={disabled}
              key={template.id}
              onClick={() => commit(applyCollectionTemplate(items, template))}
              type="button"
            >
              {template.label}
            </button>
          ))}
        </div>
      ) : null}
      <div className="yayaw-fx-collection-wrap">
        <table aria-labelledby={labelId} className="yayaw-fx-collection">
          <thead>
            <tr>
              {sortable ? (
                <th>
                  <span className="sr-only">{ux("formUx.drag")}</span>
                </th>
              ) : null}
              {field.primaryKey ? <th>{ux("formUx.primary")}</th> : null}
              {columns.map((column) => (
                <th key={column.name} scope="col">
                  {column.label}
                </th>
              ))}
              <th>
                <span className="sr-only">
                  {ux("formUx.deleteRow", { index: "" })}
                </span>
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, index) => (
              <tr
                data-dragging={dragging === index ? "" : undefined}
                data-duplicate={duplicates.has(index) ? "" : undefined}
                key={keyOf(item, index)}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => onDrop(event, index)}
              >
                {sortable ? (
                  <td>
                    <button
                      aria-label={`${ux("formUx.drag")} ${index + 1}`}
                      className="yayaw-fx-handle yayaw-fx-icon-button"
                      disabled={disabled}
                      draggable={!disabled}
                      onDragEnd={() => setDragging(undefined)}
                      onDragStart={() => setDragging(index)}
                      tabIndex={-1}
                      type="button"
                    >
                      <GripVertical aria-hidden="true" size={14} />
                    </button>
                    <button
                      aria-label={`${ux("formUx.moveUp")} ${index + 1}`}
                      className="yayaw-fx-icon-button"
                      disabled={disabled || index === 0}
                      onClick={() =>
                        fieldApi.handleChange(
                          moveCollectionItem(items, index, index - 1)
                        )
                      }
                      type="button"
                    >
                      ↑
                    </button>
                    <button
                      aria-label={`${ux("formUx.moveDown")} ${index + 1}`}
                      className="yayaw-fx-icon-button"
                      disabled={disabled || index === items.length - 1}
                      onClick={() =>
                        fieldApi.handleChange(
                          moveCollectionItem(items, index, index + 1)
                        )
                      }
                      type="button"
                    >
                      ↓
                    </button>
                  </td>
                ) : null}
                {field.primaryKey ? (
                  <td>
                    <button
                      aria-label={ux("formUx.makePrimary", {
                        label: String(index + 1),
                      })}
                      aria-pressed={item[field.primaryKey] === true}
                      className="yayaw-fx-icon-button"
                      disabled={disabled}
                      onClick={() =>
                        fieldApi.handleChange(
                          setPrimaryItem(items, index, field.primaryKey ?? "")
                        )
                      }
                      type="button"
                    >
                      <Star
                        aria-hidden="true"
                        fill={
                          item[field.primaryKey] === true
                            ? "currentColor"
                            : "none"
                        }
                        size={14}
                      />
                    </button>
                  </td>
                ) : null}
                {columns.map((column) => (
                  <td key={column.name}>
                    <CollectionCellInput
                      column={column}
                      disabled={disabled}
                      label={`${column.label} ${index + 1}`}
                      onChange={(value) => update(index, column.name, value)}
                      value={item[column.name]}
                    />
                    {duplicates.has(index) &&
                    Array.isArray(field.unique) &&
                    field.unique.includes(column.name) ? (
                      <p className="yayaw-fx-error">{ux("formUx.duplicate")}</p>
                    ) : null}
                  </td>
                ))}
                <td>
                  <button
                    aria-label={ux("formUx.deleteRow", { index: index + 1 })}
                    className="yayaw-fx-icon-button"
                    disabled={disabled}
                    onClick={() =>
                      commit(
                        items.filter((_item, position) => position !== index)
                      )
                    }
                    type="button"
                  >
                    <Trash2 aria-hidden="true" size={14} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
          {field.totals && items.length ? (
            <tfoot>
              <tr>
                {sortable ? <td>{ux("formUx.total")}</td> : null}
                {field.primaryKey ? <td /> : null}
                {columns.map((column, position) => (
                  <td data-total={column.name} key={column.name}>
                    {totalText(column.name) ||
                      (!sortable && position === 0 ? ux("formUx.total") : "")}
                  </td>
                ))}
                <td />
              </tr>
            </tfoot>
          ) : null}
        </table>
      </div>
      <div>
        <button
          className="yayaw-fx-button"
          disabled={disabled}
          onClick={add}
          type="button"
        >
          {field.addLabel ?? ux("formUx.addRow")}
        </button>
      </div>
      {fieldApi.state.meta.errors.length ? (
        <p className="yayaw-fx-error">
          {fieldApi.state.meta.errors.join("; ")}
        </p>
      ) : null}
    </div>
  );
}

function CollectionCellInput({
  column,
  value,
  label,
  disabled,
  onChange,
}: {
  column: AnyFieldDefinition;
  value: unknown;
  label: string;
  disabled: boolean;
  onChange: (value: unknown) => void;
}) {
  if (column.type === "checkbox" || column.type === "switch") {
    return (
      <input
        aria-label={label}
        checked={value === true}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        type="checkbox"
      />
    );
  }
  if (column.type === "select" && Array.isArray(column.options)) {
    return (
      <select
        aria-label={label}
        className="yayaw-fx-button"
        disabled={disabled}
        onChange={(event) =>
          onChange(
            column.options && Array.isArray(column.options)
              ? (column.options.find(
                  (option) =>
                    optionControlKey(option.value) === event.target.value
                )?.value ?? null)
              : event.target.value
          )
        }
        value={
          value === null || value === undefined ? "" : optionControlKey(value)
        }
      >
        <option value="" />
        {column.options.map((option) => (
          <option
            key={optionControlKey(option.value)}
            value={optionControlKey(option.value)}
          >
            {option.label}
          </option>
        ))}
      </select>
    );
  }
  const numeric = column.type === "number";
  return (
    <input
      aria-label={label}
      disabled={disabled}
      inputMode={numeric ? "decimal" : undefined}
      onChange={(event) => {
        const text = event.target.value;
        if (!numeric) {
          onChange(text);
          return;
        }
        const parsed = Number(text.replace(",", ".").replace(/\s/g, ""));
        if (text === "") {
          onChange(null);
          return;
        }
        onChange(Number.isFinite(parsed) ? parsed : text);
      }}
      type="text"
      value={value === null || value === undefined ? "" : String(value)}
    />
  );
}

/** The stacked creation panel a `field.create` with `mode: "form"` opens. */
export function useCreatePanel() {
  return useContext(CreatePanelContext);
}
