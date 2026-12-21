"use client";

import { useStore } from "@tanstack/react-form";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/src/components/ui/button";
import { useTableConfig } from "../../hooks/use-table-config";
import {
  type TableActions,
  useFormConfig,
  useTableActions,
  useTranslations,
} from "../../providers/table-provider";
import {
  BULK_CONFIRM_ABOVE,
  type BulkEditPlan,
  type BulkFieldOperation,
  type BulkFindReplace,
  type BulkOperationField,
  type BulkOperationId,
  type BulkRowChange,
  type BulkRowResult,
  type BulkUpdateAdapter,
  bulkConfirmReasons,
  bulkEmptyValue,
  bulkFieldOperations,
  bulkFindReplaceOf,
  bulkItemCounts,
  bulkOperationFieldOf,
  bulkOperationIsAmount,
  bulkOperationMissingValue,
  bulkPlanChanges,
  bulkSummaryDetail,
  bulkSummaryText,
  bulkUndoChanges,
  bulkValueLabel,
  fillBulkWords,
  planBulkEdit,
  runBulkChanges,
  summarizeBulkValues,
} from "../../utils/bulk-operations";
import {
  BulkProgress,
  BulkResultList,
  revealBulkRow,
} from "../bulk-actions/bulk-result-list";
import { BulkEditPreview } from "./bulk-edit-preview";
import { type BulkDraftField, BulkEditorFields } from "./bulk-editor-fields";
import { BulkEditorSurface } from "./bulk-editor-surface";
import {
  bulkBlockedFields,
  bulkFieldEditable,
  bulkFormConfig,
  bulkMixedDependenciesOf,
  bulkRuleContext,
  commonBulkValues,
  validateBulkDraft,
} from "./bulk-form";
import { formValuesEqual, initialFormValues } from "./form-runtime";
import { generateFormConfig } from "./generated-form-config";
import { useFormBuilder } from "./hooks/use-form-builder";
import type {
  AnyFieldDefinition,
  FieldValues,
  FormConfig,
  FormConfigContext,
} from "./types";
import { type BulkWords, useBulkWords } from "./use-bulk-words";

export interface BulkEditTarget {
  id: string;
  selectionId?: string;
  row: FieldValues;
}

interface BulkEditorProps {
  targets: BulkEditTarget[];
  tableId: string;
  tableType: string;
  onClose: () => void;
  onCompleted: (ids: string[]) => Promise<void>;
}
export function CatalogueBulkEditor(
  props: Omit<BulkEditorProps, "targets"> & { targets: BulkEditTarget[] | null }
) {
  return props.targets ? (
    <BulkEditorForm {...props} targets={props.targets} />
  ) : null;
}

type BulkStep = "edit" | "preview" | "result" | "running";

const UNDO_DURATION_MS = 10_000;

/** Operations whose value is typed in the field's own editor. */
const usesEditor = (op: BulkOperationId) =>
  op === "replace" ||
  op === "add" ||
  op === "remove" ||
  op === "append" ||
  op === "swap";

interface ColumnLike {
  id?: string;
  accessorKey?: unknown;
  bulk?: AnyFieldDefinition["bulk"];
  unique?: boolean;
  options?: unknown;
}

/** Column-level `bulk` and `unique` reach generated or host fields of the same name. */
function withColumnBulk(
  config: FormConfig,
  columns: readonly ColumnLike[]
): FormConfig {
  const byName = new Map(
    columns.map((column) => [
      typeof column.accessorKey === "string" ? column.accessorKey : column.id,
      column,
    ])
  );
  return {
    ...config,
    fields: config.fields.map((field) => {
      const column = byName.get(field.name);
      return column
        ? {
            ...field,
            bulk: field.bulk ?? column.bulk,
            unique: field.unique ?? column.unique,
          }
        : field;
    }),
  };
}

/** The value an operation starts with in the field's editor. */
function startValue(
  op: BulkOperationId,
  name: string,
  config: FormConfig,
  initial: FieldValues
): unknown {
  if (op === "add" || op === "remove") {
    return [];
  }
  if (op === "swap") {
    return Array.isArray(initialFormValues(config, initial)[name]) ? [] : null;
  }
  if (op === "append") {
    return "";
  }
  return initialFormValues(config, initial)[name];
}

function showUndoToast({
  plan,
  succeeded,
  words,
  undo,
}: {
  plan: BulkEditPlan;
  succeeded: string[];
  words: BulkWords;
  undo?: () => Promise<void>;
}) {
  const message = fillBulkWords(words.updatedToast, {
    count: succeeded.length,
  });
  if (!undo) {
    toast.success(message);
    return;
  }
  toast.success(message, {
    duration: UNDO_DURATION_MS,
    action: {
      label: words.undo,
      onClick: () => {
        undo().catch(() => undefined);
      },
    },
    id: `bulk-undo-${plan.rows.map((row) => row.id).join("|")}`,
  });
}

/** The host's bulk update path: one request, shared patches, or row by row. */
function bulkAdapterOf(
  actions:
    | Pick<TableActions, "bulkUpdate" | "onBulkUpdate" | "update">
    | undefined
): BulkUpdateAdapter | undefined {
  if (!(actions?.onBulkUpdate || actions?.bulkUpdate || actions?.update)) {
    return;
  }
  return {
    onBulkUpdate: actions.onBulkUpdate,
    bulkUpdate: actions.bulkUpdate,
    update: actions.update,
  };
}

/** The form's `transform`, applied to each row's own patch. */
function transformBulkChanges(
  changes: BulkRowChange[],
  transform: FormConfig["transform"],
  context: FormConfigContext
): Promise<BulkRowChange[]> {
  if (!transform) {
    return Promise.resolve(changes);
  }
  return Promise.all(
    changes.map(async (change) => ({
      ...change,
      patch: await transform(change.patch, {
        ...context,
        row: change.row,
      } as FormConfigContext),
    }))
  );
}

/** A retry replaces the retried rows' results and keeps the others. */
function mergeBulkResults(
  previous: BulkRowResult[],
  outcome: BulkRowResult[],
  only?: readonly string[]
): BulkRowResult[] {
  return only
    ? [...previous.filter((result) => !only.includes(result.id)), ...outcome]
    : outcome;
}

function BulkEditorFooter({
  step,
  plan,
  count,
  ready,
  working,
  reasons,
  confirmed,
  directApply,
  words,
  onClose,
  onBack,
  onApply,
}: {
  step: BulkStep;
  plan?: BulkEditPlan;
  count: number;
  ready: boolean;
  working: boolean;
  reasons: string[];
  confirmed: boolean;
  directApply: boolean;
  words: BulkWords;
  onClose: () => void;
  onBack: () => void;
  onApply: (plan: BulkEditPlan) => void;
}) {
  const applyLabel = (count === 1 ? words.applyOne : words.applyMany).replace(
    "{count}",
    String(count)
  );
  return (
        <footer className="yayaw-record-footer">
          {step === "edit" ? (
            <>
              <Button
                disabled={working}
                onClick={onClose}
                type="button"
                variant="outline"
              >
                {words.cancel}
              </Button>
              <Button disabled={working || !ready} type="submit">
                {directApply ? applyLabel : words.preview}
              </Button>
            </>
          ) : null}
          {step === "preview" && plan ? (
            <>
              <Button
                onClick={onBack}
                type="button"
                variant="outline"
              >
                {words.back}
              </Button>
              <Button
                data-bulk-apply=""
                disabled={
                  !plan.changed || (reasons.length > 0 && !confirmed)
                }
                onClick={() => onApply(plan)}
                type="button"
                variant={reasons.includes("clear") ? "destructive" : "default"}
              >
                {plan.changed === 1
                  ? words.applyChangesOne
                  : fillBulkWords(words.applyChanges, { count: plan.changed })}
              </Button>
            </>
          ) : null}
          {step === "running" ? (
            <Button disabled type="button">
              {words.saving}
            </Button>
          ) : null}
          {step === "result" ? (
            <Button onClick={onClose} type="button">
              {words.done}
            </Button>
          ) : null}
        </footer>
  );
}

/** A bulk draft owns its targets. Changes to the live table selection never add targets. */
function BulkEditorForm({
  targets,
  tableId,
  tableType,
  onClose,
  onCompleted,
}: BulkEditorProps) {
  const { config: tableConfig } = useTableConfig(tableType);
  const getFormConfig = useFormConfig();
  const getActions = useTableActions();
  const { locale } = useTranslations();
  const words = useBulkWords();
  const bulkSettings = tableConfig.table.bulkEdit;
  const [remaining] = useState(targets);
  const [applied, setApplied] = useState<string[]>([]);
  const [ops, setOps] = useState<Record<string, BulkOperationId>>({});
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [finds, setFinds] = useState<Record<string, BulkFindReplace>>({});
  const [swapKeys, setSwapKeys] = useState<Record<string, string[]>>({});
  const initial = useMemo(
    () => commonBulkValues(targets.map((target) => target.row)),
    [targets]
  );
  const [values, setValues] = useState(initial);
  const [step, setStep] = useState<BulkStep>("edit");
  const [plan, setPlan] = useState<BulkEditPlan>();
  const [confirmed, setConfirmed] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [results, setResults] = useState<BulkRowResult[]>([]);
  const [error, setError] = useState<string>();
  const opOf = (name: string): BulkOperationId => ops[name] ?? "keep";
  const formTypes = [
    ...new Set(
      remaining.map(
        (target) =>
          tableConfig.form?.resolveEditFormType?.(target.row) ??
          tableConfig.form?.editFormType ??
          tableType
      )
    ),
  ];
  const formType = formTypes[0] ?? tableType;
  // Kept fields are not part of the draft: their rows' values still apply to rules.
  const activeNames = applied.filter((name) => opOf(name) !== "keep");
  const activeKey = activeNames.map((name) => `${name}:${opOf(name)}`).join();
  const context = useMemo<FormConfigContext>(() => {
    const active = activeKey
      ? activeKey.split(",").map((entry) => entry.split(":")[0] ?? "")
      : [];
    return {
      formType,
      tableType,
      tableId,
      mode: "edit",
      initialData: initial,
      values,
      bulkEdit: {
        ids: remaining.map((target) => target.id),
        rows: remaining.map((target) => target.row),
        fields: active,
      },
    };
  }, [formType, tableType, tableId, initial, values, remaining, activeKey]);
  const config = useMemo(
    () =>
      withColumnBulk(
        getFormConfig?.(formType, context) ??
          generateFormConfig(
            formType,
            tableConfig.columns.definitions,
            values,
            remaining.map((target) => target.row)
          ),
        tableConfig.columns.definitions as ColumnLike[]
      ),
    [
      getFormConfig,
      formType,
      context,
      tableConfig.columns.definitions,
      values,
      remaining,
    ]
  );
  const columnOptions = useMemo(
    () =>
      new Map(
        (tableConfig.columns.definitions as ColumnLike[]).map((column) => [
          typeof column.accessorKey === "string"
            ? column.accessorKey
            : column.id,
          column.options,
        ])
      ),
    [tableConfig.columns.definitions]
  );
  // Declared rules read the draft, or the value every row shares.
  const ruleContext = useMemo(
    () => bulkRuleContext(config, context),
    [config, context]
  );
  const fieldOf = (name: string) =>
    config.fields.find((field) => field.name === name);
  const editable = config.fields.filter((field) =>
    bulkFieldEditable(field, ruleContext)
  );
  const blocked = bulkBlockedFields(
    config.fields.filter((field) => !applied.includes(field.name)),
    ruleContext
  );
  const validationConfig = useMemo(() => {
    const base = bulkFormConfig(config, ruleContext);
    const editors = new Set(
      activeKey
        .split(",")
        .map((entry) => entry.split(":"))
        .filter(([, op]) => op && usesEditor(op as BulkOperationId))
        .map(([name]) => name)
    );
    return {
      ...base,
      fields: base.fields.filter((field) => editors.has(field.name)),
    };
  }, [config, ruleContext, activeKey]);
  const [draftValid, setDraftValid] = useState(true);
  useEffect(() => {
    let cancelled = false;
    if (!validationConfig.fields.length) {
      setDraftValid(true);
      return;
    }
    setDraftValid(false);
    validateBulkDraft(validationConfig, ruleContext)
      .then((next) => {
        if (!cancelled) {
          setDraftValid(next.valid);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setDraftValid(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [validationConfig, ruleContext]);
  const canSave = () =>
    tableConfig.table.allowBulkEdit !== false && formTypes.length === 1;
  // A field a rule now hides or locks on some row leaves the draft (and the patch).
  const shapes = new Map(
    applied.flatMap((name) => {
      const field = fieldOf(name);
      return field && bulkFieldEditable(field, ruleContext)
        ? [[name, bulkOperationFieldOf(field, columnOptions.get(name))]]
        : [];
    })
  );
  const label = (shape: BulkOperationField) => (value: unknown) =>
    bulkValueLabel(shape, value, words);
  const itemsOf = (shape: BulkOperationField) =>
    bulkItemCounts(
      shape,
      remaining.map((target) => target.row),
      label(shape)
    );
  const operationOf = (name: string): BulkFieldOperation => {
    const op = opOf(name);
    if (op === "findReplace") {
      return { op, value: bulkFindReplaceOf(finds[name]) };
    }
    if (op === "swap") {
      const shape = shapes.get(name);
      const keys = swapKeys[name] ?? [];
      const items = shape ? itemsOf(shape) : [];
      return {
        op,
        value: {
          from: items
            .filter((item) => keys.includes(item.key))
            .map((item) => item.value),
          to: values[name],
        },
      };
    }
    return {
      op,
      value: bulkOperationIsAmount(op) ? amounts[name] : values[name],
    };
  };
  /** What a field holds across the selection: short text and, when mixed, the values. */
  const heldSummary = (name: string) => {
    const shape = shapes.get(name);
    if (!shape) {
      return { summary: "", summaryDetail: "" };
    }
    const held = summarizeBulkValues(
      shape,
      remaining.map((target) => target.row),
      label(shape)
    );
    return {
      summary: bulkSummaryText(held, words),
      summaryDetail: bulkSummaryDetail(held, words),
    };
  };
  const drafts: BulkDraftField[] = applied.flatMap((name) => {
    const field = fieldOf(name);
    const shape = shapes.get(name);
    if (!(field && shape)) {
      return [];
    }
    const op = opOf(name);
    return [
      {
        field,
        shape,
        operations: bulkFieldOperations(shape),
        op,
        amount: amounts[name] ?? "",
        find: bulkFindReplaceOf(finds[name]),
        swapItems: op === "swap" ? itemsOf(shape) : undefined,
        swapKeys: swapKeys[name] ?? [],
        ...heldSummary(name),
        missing: bulkOperationMissingValue(operationOf(name), locale),
        mixed: bulkMixedDependenciesOf(field, ruleContext),
      },
    ];
  });
  const builder = useFormBuilder({
    config: validationConfig,
    context: ruleContext,
    initialData: initial,
    onValuesChange: (next) =>
      setValues((previous) =>
        formValuesEqual(previous, next) ? previous : { ...previous, ...next }
      ),
    formOptions: {
      onSubmit: () => {
        openPreview();
      },
    },
  });
  const submitting = useStore(
    builder.form.store,
    (state) => state.isSubmitting
  );
  const working = step === "running" || submitting;
  const ready =
    canSave() &&
    activeNames.length > 0 &&
    draftValid &&
    drafts.every((draft) => !draft.missing);

  const computePlan = () =>
    planBulkEdit({
      targets: remaining,
      fields: [...shapes.values()],
      operations: Object.fromEntries(
        applied.map((name) => [name, operationOf(name)])
      ),
      blockRow: (row) =>
        tableConfig.table.canEditRow?.(row) === false ? "" : undefined,
      blockedReason: words.blockedReadOnly,
      unknownValueReason: words.unknownValue,
      options: { locale },
    });

  const adapter = () => bulkAdapterOf(getActions?.(tableType));
  const transformed = (changes: BulkRowChange[]) =>
    transformBulkChanges(changes, config.transform, context);

  const undoFor = (target: BulkEditPlan, succeeded: string[]) => {
    const undoEnabled = bulkSettings?.undo !== false;
    const send = adapter();
    if (!(undoEnabled && send) || target.irreversible) {
      return;
    }
    return async () => {
      const outcome = await runBulkChanges(
        await transformed(bulkUndoChanges(target, succeeded)),
        send
      );
      const failed = outcome.filter((result) => !result.success).length;
      if (failed) {
        toast.error(fillBulkWords(words.undoFailed, { count: failed }));
      } else {
        toast.success(
          fillBulkWords(words.undone, { count: outcome.length })
        );
      }
      await onCompleted([]);
    };
  };

  const run = async (target: BulkEditPlan, only?: readonly string[]) => {
    const send = adapter();
    if (!send) {
      setError(words.notConfigured);
      return;
    }
    setError(undefined);
    const changes = bulkPlanChanges(target).filter(
      (change) => !only || only.includes(change.id)
    );
    setStep("running");
    setProgress({ done: 0, total: changes.length });
    try {
      const outcome = await runBulkChanges(
        await transformed(changes),
        send,
        (done, total) => setProgress({ done, total })
      );
      const merged = mergeBulkResults(results, outcome, only);
      setResults(merged);
      const succeeded = outcome
        .filter((result) => result.success)
        .map((result) => result.id);
      if (succeeded.length) {
        await onCompleted(succeeded);
      }
      const allSucceeded = merged
        .filter((result) => result.success)
        .map((result) => result.id);
      if (merged.every((result) => result.success)) {
        onClose();
        showUndoToast({
          plan: target,
          succeeded: allSucceeded,
          words,
          undo: undoFor(target, allSucceeded),
        });
        return;
      }
      setStep("result");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
      setStep("preview");
    }
  };

  function openPreview() {
    if (!ready) {
      return;
    }
    const next = computePlan();
    setPlan(next);
    setConfirmed(false);
    const reasons = bulkConfirmReasons(
      next,
      bulkSettings?.confirmAbove ?? BULK_CONFIRM_ABOVE
    );
    if (bulkSettings?.preview === false && !reasons.length && next.changed) {
      run(next).catch(() => undefined);
      return;
    }
    setStep("preview");
  }

  const reasons = plan
    ? bulkConfirmReasons(plan, bulkSettings?.confirmAbove ?? BULK_CONFIRM_ABOVE)
    : [];
  const labels = Object.fromEntries(
    (plan?.rows ?? []).map((row) => [row.id, row.label])
  );
  const formatPreview = (name: string, value: unknown) => {
    const shape = shapes.get(name);
    return shape ? bulkValueLabel(shape, value, words) : String(value ?? "");
  };
  const count = remaining.length;
  const failedIds = results
    .filter((result) => !result.success)
    .map((result) => result.id);
  return (
    <BulkEditorSurface
      busy={working}
      closeLabel={words.close}
      description={words.description}
      onClose={onClose}
      presentation={
        tableConfig.presentation ??
        config.presentation ??
        tableConfig.form?.presentation ??
        tableConfig.form?.layout?.mode
      }
      title={(count === 1 ? words.titleOne : words.titleMany).replace(
        "{count}",
        String(count)
      )}
      width={
        config.width ??
        tableConfig.form?.width ??
        tableConfig.form?.layout?.width
      }
    >
      <form
        className="yayaw-record-content"
        data-bulk-step={step}
        onSubmit={async (event) => {
          event.preventDefault();
          if (step === "edit" && !working && ready) {
            await builder.form.handleSubmit();
          }
        }}
      >
        <div className="yayaw-record-body space-y-4">
          {formTypes.length > 1 && <p role="alert">{words.mixedForms}</p>}
          {error && (
            <p className="text-destructive text-sm" role="alert">
              {error}
            </p>
          )}
          <div hidden={step !== "edit"}>
            <BulkEditorFields
              available={editable.filter(
                (field) => !applied.includes(field.name)
              )}
              blocked={blocked}
              builderFields={builder.fields}
              context={ruleContext}
              disabled={working || !canSave()}
              drafts={drafts}
              form={builder.form}
              heldSummary={heldSummary}
              onAdd={(name) =>
                setApplied((previous) =>
                  previous.includes(name) ? previous : [...previous, name]
                )
              }
              onAmountChange={(name, value) =>
                setAmounts((previous) => ({ ...previous, [name]: value }))
              }
              onFindChange={(name, value) =>
                setFinds((previous) => ({ ...previous, [name]: value }))
              }
              onSwapChange={(name, keys) =>
                setSwapKeys((previous) => ({ ...previous, [name]: keys }))
              }
              onOperationChange={(name, op) => {
                setOps((previous) => ({ ...previous, [name]: op }));
                if (usesEditor(op)) {
                  const value = startValue(op, name, config, initial);
                  builder.form.setFieldValue(name, value as never);
                  setValues((previous) => ({ ...previous, [name]: value }));
                } else if (op === "clear") {
                  const shape = shapes.get(name);
                  setValues((previous) => ({
                    ...previous,
                    [name]: shape ? bulkEmptyValue(shape) : null,
                  }));
                }
              }}
              onRemove={(name) => {
                setApplied((previous) =>
                  previous.filter((field) => field !== name)
                );
                setOps((previous) => ({ ...previous, [name]: "keep" }));
              }}
              words={words}
            />
          </div>
          {step === "preview" && plan ? (
            <BulkEditPreview
              confirmed={confirmed}
              format={formatPreview}
              onConfirmedChange={setConfirmed}
              plan={plan}
              reasons={reasons}
              words={words}
            />
          ) : null}
          {step === "running" ? (
            <BulkProgress
              done={progress.done}
              total={progress.total}
              words={words}
            />
          ) : null}
          {step === "result" ? (
            <BulkResultList
              labels={labels}
              onRetry={() => {
                if (plan) {
                  run(plan, failedIds).catch(() => undefined);
                }
              }}
              onShowRow={bulkSettings?.onShowRow ?? revealBulkRow}
              results={results}
              words={words}
            />
          ) : null}
        </div>
        <BulkEditorFooter
          count={count}
          directApply={bulkSettings?.preview === false}
          onApply={(target) => {
            run(target).catch(() => undefined);
          }}
          onBack={() => setStep("edit")}
          onClose={onClose}
          plan={plan}
          ready={ready}
          reasons={reasons}
          confirmed={confirmed}
          step={step}
          words={words}
          working={working}
        />
      </form>
    </BulkEditorSurface>
  );
}
