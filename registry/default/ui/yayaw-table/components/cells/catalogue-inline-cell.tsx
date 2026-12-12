"use client";

import type { ReactNode } from "react";
import type {
  InlineEditColumnRuntimeConfig,
  InlineEditCommitResult,
} from "../../hooks/use-inline-edit-runtime";
import type { Cell } from "../../tanstack";
import { fieldKitEditor } from "../../utils/field-types/registry";
import { inlineCreateOption } from "../../utils/inline-edit";
import type { RichChoice } from "../field-kit/types/choice-editors";
import { FieldTypeInlineCell } from "../field-kit/types/field-type-inline-cell";
import {
  canEditInlineFormField,
  validateInlineFormValue,
} from "../forms/inline-form";
import type { FormConfig, FormConfigContext } from "../forms/types";
import {
  InlineEditableCell,
  type InlineOptionSearch,
} from "./inline-editable-cell";

export function CatalogueInlineCell<TData extends Record<string, unknown>>({
  cell,
  context,
  config,
  inlineConfig,
  displayValue,
  onCommit,
}: {
  cell: Cell<TData, unknown>;
  context: FormConfigContext;
  config?: FormConfig;
  inlineConfig: InlineEditColumnRuntimeConfig;
  displayValue: ReactNode;
  onCommit: (value: unknown) => Promise<InlineEditCommitResult>;
}) {
  const field = config?.fields.find(
    (candidate) => candidate.name === inlineConfig.formField
  );
  const formOptions = { columnEditor: Boolean(inlineConfig.component) };
  if (!canEditInlineFormField(config, field, context, formOptions)) {
    return displayValue;
  }
  // Field types (money, ranges, files…) and rich choices edit in the kit's panel;
  // images keep their link editor.
  const explicit =
    inlineConfig.editor !== "auto" ? inlineConfig.editor : undefined;
  const kitOptions = Array.isArray(field?.options)
    ? field.options
    : inlineConfig.options;
  const kitEditor = fieldKitEditor({
    type: explicit ?? field?.type ?? inlineConfig.columnType,
    typeOptions: field?.typeOptions ?? inlineConfig.typeOptions,
    options: kitOptions,
  });
  if (kitEditor && kitEditor !== "image" && !field?.searchOptions) {
    return (
      <FieldTypeInlineCell
        choices={kitOptions as RichChoice[]}
        columnId={cell.column.id}
        displayValue={displayValue}
        editor={kitEditor}
        label={
          field?.label ?? String(cell.column.columnDef.header ?? cell.column.id)
        }
        multiple={(field?.type ?? inlineConfig.columnType) === "multiSelect"}
        onCommit={async (value) => {
          const result = await validateInlineFormValue(
            config,
            inlineConfig.formField,
            value,
            context
          );
          return result.success
            ? await onCommit(result.committedValue)
            : result;
        }}
        options={field?.typeOptions ?? inlineConfig.typeOptions}
        row={cell.row.original}
        value={cell.getValue()}
      />
    );
  }
  const { searchOptions, resolveOptions, createOption } = field ?? {};
  const optionSearch: InlineOptionSearch | undefined =
    field && searchOptions
      ? {
          search: (query, signal) => searchOptions(query, context, signal),
          resolve: resolveOptions
            ? (values, signal) => resolveOptions(values, context, signal)
            : undefined,
          create: createOption
            ? (label, signal) => createOption(label, context, signal)
            : undefined,
          minLength: field.searchMinLength ?? 3,
          debounceMs: field.searchDebounceMs ?? 300,
        }
      : undefined;
  return (
    <InlineEditableCell
      cell={cell}
      displayValue={displayValue}
      fieldCreate={inlineCreateOption(field?.create, context)}
      formFieldDefinition={field}
      inlineConfig={inlineConfig}
      onCommit={async (value) => {
        const result = await validateInlineFormValue(
          config,
          inlineConfig.formField,
          value,
          context,
          formOptions
        );
        return result.success ? await onCommit(result.committedValue) : result;
      }}
      optionSearch={optionSearch}
      rowData={cell.row.original}
    />
  );
}
