/**
 * Hook for using form configurations from the catalogue
 */
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { TableConfig } from "../../../config/helpers";
import {
  useFormConfig,
  useTableActions,
  useTableConfig,
  useTranslations,
} from "../../../providers/table-provider";
import {
  changedFieldNames,
  normalizeFieldErrors,
  splitSeparateSaves,
} from "../../../utils/form-experience";
import {
  formSubmissionValues,
  initialFormValues,
  validateForm,
  withFormRules,
} from "../form-runtime";
import { generateFormConfig } from "../generated-form-config";
import type { FieldValues, FormConfig, FormConfigContext } from "../types";
import { createFormConfigContext } from "./form-config-context";
import { useFormBuilder } from "./use-form-builder";

export interface UseFormCatalogueOptions<TFieldValues extends FieldValues> {
  /**
   * Type of form to use (corresponds to a key in the form catalogue)
   */
  formType: string;
  enabled?: boolean;

  /**
   * Initial data for the form (used for update operations)
   */
  initialData?: Partial<TFieldValues>;

  /**
   * Mode of the form (create or update)
   */
  mode?: "create" | "update";

  /**
   * Stable table instance id used for URL state, cache, selection, and invalidation
   */
  tableId?: string;

  /**
   * Table configuration type used to resolve columns/actions/configuration
   */
  tableType?: string;

  /**
   * Optional wrapper for submit (e.g. loading, toast). Receives validated values and the actual submit function.
   * The wrapper can use form from its closure (e.g. via a ref updated after useFormCatalogue returns).
   */
  onFormSubmit?: (
    values: TFieldValues,
    doSubmit: (values: TFieldValues) => Promise<unknown>
  ) => Promise<void>;
}

function areFieldValuesEqual(
  left: Partial<FieldValues> | undefined,
  right: Partial<FieldValues> | undefined
): boolean {
  if (left === right) {
    return true;
  }

  try {
    return JSON.stringify(left ?? {}) === JSON.stringify(right ?? {});
  } catch {
    return false;
  }
}

type SaveResult =
  | {
      success?: boolean;
      error?: string;
      data?: unknown;
      fieldErrors?: unknown;
      uncertain?: boolean;
    }
  | null
  | undefined;

/** A save that did not succeed throws: uncertain answers lock the form, field errors go to their fields. */
function ensureSaved<TResult extends SaveResult>(
  result: TResult,
  fallback: string,
  showFieldErrors: (fields: Record<string, string>) => void
): NonNullable<TResult> {
  if (result?.uncertain) {
    throw Object.assign(new Error(result.error ?? ""), { uncertain: true });
  }
  if (!result?.success) {
    if (result && "fieldErrors" in result) {
      showFieldErrors(normalizeFieldErrors(result.fieldErrors));
    }
    throw new Error(result?.error ?? fallback);
  }
  return result as NonNullable<TResult>;
}

/** The saved record: the edited row with what the server sent back. */
function savedRowOf(row: FieldValues | undefined, data: unknown): FieldValues {
  return {
    ...row,
    ...(data && typeof data === "object" ? data : {}),
  } as FieldValues;
}

/** Sub-objects saved apart (`field.saveSeparately`), one after the other. */
async function saveSeparateEntries(
  entries: { field: { saveSeparately?: unknown }; value: unknown }[],
  context: FormConfigContext
) {
  for (const entry of entries) {
    const save = entry.field.saveSeparately as
      | ((
          value: unknown,
          context: FormConfigContext,
          signal: AbortSignal
        ) => unknown)
      | undefined;
    await save?.(entry.value, context, new AbortController().signal);
  }
}

/**
 * Hook for using form configurations from the catalogue
 * @param options Hook options
 * @returns Form builder result
 */
export function useFormCatalogue<TFieldValues extends FieldValues>({
  formType,
  initialData,
  mode = "create",
  onFormSubmit,
  tableId,
  tableType,
  enabled = true,
}: UseFormCatalogueOptions<TFieldValues>) {
  const getFormConfig = useFormConfig();
  const { locale, translations } = useTranslations();
  const getTableActions = useTableActions();
  const getTableConfig = useTableConfig();
  const [currentValues, setCurrentValues] = useState<
    Partial<TFieldValues> | undefined
  >(initialData);
  const [loadedValues, setLoadedValues] = useState<
    Partial<TFieldValues> | undefined
  >(initialData);
  const [loadingInitial, setLoadingInitial] = useState(false);
  const [loadError, setLoadError] = useState<string>();
  const [retry, setRetry] = useState(0);
  const formConfigContext = useMemo(
    () =>
      createFormConfigContext<TFieldValues>({
        formType,
        initialData,
        locale,
        mode,
        tableId,
        tableType,
        translations,
        values: currentValues,
      }),
    [
      formType,
      initialData,
      locale,
      mode,
      tableId,
      tableType,
      translations,
      currentValues,
    ]
  );
  const tableConfig = getTableConfig?.(tableType || tableId || formType) as
    | TableConfig
    | undefined;
  const resolvedConfig =
    getFormConfig?.<TFieldValues>(formType, formConfigContext) ??
    (generateFormConfig(formType, tableConfig?.columns?.definitions ?? [], {
      ...initialData,
      ...currentValues,
    }) as FormConfig<TFieldValues>);
  const config: FormConfig<TFieldValues> = {
    ...resolvedConfig,
    blocks:
      resolvedConfig.blocks ??
      (tableConfig?.form?.blocks as FormConfig<TFieldValues>["blocks"]),
  };
  const latest = useRef({ config, formConfigContext });
  latest.current = { config, formConfigContext };
  // biome-ignore lint/correctness/useExhaustiveDependencies: Reopen, form identity, mode and retry invalidate the load; current values must not restart it.
  useEffect(() => {
    const request = new AbortController();
    setLoadError(undefined);
    setLoadingInitial(false);
    setLoadedValues(initialData);
    if (!enabled) {
      return () => request.abort();
    }
    const input = latest.current;
    const loader = input.config.loadInitialValues;
    if (!loader) {
      return () => request.abort();
    }
    const initialize = async () => {
      setLoadingInitial(true);
      try {
        const loaded = await loader(
          initialData,
          input.formConfigContext,
          request.signal
        );
        if (!request.signal.aborted) {
          setLoadedValues({
            ...initialData,
            ...loaded,
          } as Partial<TFieldValues>);
        }
      } catch (error) {
        if (!request.signal.aborted) {
          setLoadError(error instanceof Error ? error.message : String(error));
        }
      } finally {
        if (!request.signal.aborted) {
          setLoadingInitial(false);
        }
      }
    };
    initialize();
    return () => request.abort();
  }, [enabled, formType, tableId, tableType, mode, initialData, retry]);
  const actions =
    getTableActions?.(tableType || tableId || formType) ??
    getTableActions?.(formType) ??
    {};
  const builderRef = useRef<{ setErrorMap: (map: never) => void } | null>(null);
  const handleSubmit = async (values: TFieldValues) => {
    if (loadingInitial || loadError) {
      throw new Error(loadError ?? "The form is still loading");
    }
    const baseline = initialFormValues(config as FormConfig, loadedValues);
    const prepared = formSubmissionValues(
      config as FormConfig,
      values,
      baseline,
      formConfigContext
    );
    const payload = config.transform
      ? await config.transform(prepared, formConfigContext)
      : prepared;
    const row = initialData as FieldValues | undefined;
    const configuredId = row?.id ?? row?._id;
    if (mode === "update" && configuredId == null) {
      throw new Error(`ID not found for update operation on ${formType}`);
    }
    // Sub-objects saved apart leave the record's payload and are saved by their own handler.
    const changedNames = new Set(
      changedFieldNames(
        values as FieldValues,
        baseline,
        config.fields.map((field) => String(field.name))
      )
    );
    const split = splitSeparateSaves(payload, config.fields, changedNames);
    const updatePayload = { ...split.main };
    updatePayload.id = undefined;
    const result =
      mode === "update"
        ? await actions.update?.(String(configuredId), updatePayload, {
            row: { ...row },
          })
        : await actions.create?.(split.main);
    const saved = ensureSaved(
      result,
      `Failed to ${mode} ${formType}`,
      (fields) =>
        builderRef.current?.setErrorMap({ onServer: { fields } } as never)
    );
    await saveSeparateEntries(split.separate, {
      ...formConfigContext,
      row: savedRowOf(row, saved.data),
    });
    return saved.data;
  };
  /** Automatic and immediate saving: send changed fields of an edit form. */
  const savePatch = async (patch: Record<string, unknown>) => {
    const row = initialData as FieldValues | undefined;
    const configuredId = row?.id ?? row?._id;
    if (configuredId == null) {
      return { success: false, error: "ID not found" };
    }
    const split = splitSeparateSaves(
      patch,
      config.fields,
      new Set(Object.keys(patch))
    );
    await saveSeparateEntries(split.separate, { ...formConfigContext, row });
    if (!Object.keys(split.main).length) {
      return { success: true };
    }
    return await actions.update?.(String(configuredId), split.main, {
      row: { ...row },
    });
  };
  const validateValues = async (values: FieldValues) =>
    (
      await validateForm(
        config as FormConfig,
        values,
        withFormRules(config as FormConfig, {
          ...formConfigContext,
          values,
        })
      )
    ).errors;
  const builder = useFormBuilder<TFieldValues>({
    config,
    context: formConfigContext,
    initialData: loadedValues,
    onValuesChange: (values) =>
      setCurrentValues((previous) =>
        areFieldValuesEqual(previous, values) ? previous : values
      ),
    formOptions: {
      onSubmit: async (values) => {
        if (onFormSubmit) {
          await onFormSubmit(values, handleSubmit);
        } else {
          await handleSubmit(values);
        }
      },
    },
  });
  builderRef.current = builder.form;
  return {
    ...builder,
    config,
    handleSubmit,
    savePatch,
    validateValues,
    loadingInitial,
    loadError,
    retryInitial: () => setRetry((value) => value + 1),
  };
}
