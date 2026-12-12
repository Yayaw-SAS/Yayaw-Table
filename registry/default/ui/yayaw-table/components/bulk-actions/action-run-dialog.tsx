"use client";

import { CircleAlert, CircleCheck } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  type BulkPrecheck,
  type BulkRowResult,
  fillBulkWords,
} from "../../utils/bulk-operations";
import type { ActionParamsConfig } from "../columns/actions-column";
import { FormBuilder } from "../forms/form-builder";
import { useFormBuilder } from "../forms/hooks/use-form-builder";
import type { FormConfig } from "../forms/types";
import { type BulkWords, useBulkWords } from "../forms/use-bulk-words";
import { DialogContent } from "../layers/layered-surfaces";
import { BulkResultList, revealBulkRow } from "./bulk-result-list";

/** What a run answers: per-row results to list, an error to show, or nothing (done). */
export interface ActionRunOutcome {
  results?: BulkRowResult[];
  error?: string;
}

export interface ActionRunDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  /** Parameters asked before running, with the form engine. */
  params?: Pick<
    ActionParamsConfig<unknown>,
    "description" | "fields" | "submitLabel"
  > & { defaultValues?: Record<string, unknown> };
  /** Ready and blocked rows (bulk actions with `check`). */
  precheck?: BulkPrecheck;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  /** Runs the action; `only` holds the refused row ids on "Retry". */
  onRun: (
    params: Record<string, unknown> | undefined,
    only?: string[]
  ) => Promise<ActionRunOutcome | undefined>;
  onShowRow?: (id: string) => void;
}

function PrecheckList({
  precheck,
  words,
}: {
  precheck: BulkPrecheck;
  words: BulkWords;
}) {
  return (
    <div className="space-y-2" data-action-precheck="">
      <p
        className="flex items-center gap-2 text-sm"
        data-action-precheck-ready={precheck.ready.length}
      >
        <CircleCheck aria-hidden="true" className="size-4 text-primary" />
        {fillBulkWords(words.precheckReady, { count: precheck.ready.length })}
      </p>
      {precheck.blocked.length > 0 ? (
        <div className="space-y-1">
          <p
            className="flex items-center gap-2 text-sm"
            data-action-precheck-blocked={precheck.blocked.length}
          >
            <CircleAlert
              aria-hidden="true"
              className="size-4 text-destructive"
            />
            {fillBulkWords(words.precheckBlocked, {
              count: precheck.blocked.length,
            })}
          </p>
          <ul className="max-h-40 space-y-1 overflow-auto ps-6 text-muted-foreground text-sm">
            {precheck.blocked.map((row) => (
              <li data-action-blocked-row={row.id} key={row.id}>
                <span className="font-medium text-foreground">{row.label}</span>
                {row.reason ? ` — ${row.reason}` : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {precheck.ready.length === 0 ? (
        <p className="text-destructive text-sm" role="alert">
          {words.precheckNone}
        </p>
      ) : null}
    </div>
  );
}

function ParamsFields({
  formId,
  params,
  disabled,
  onSubmit,
}: {
  formId: string;
  params: NonNullable<ActionRunDialogProps["params"]>;
  disabled: boolean;
  onSubmit: (values: Record<string, unknown>) => Promise<void>;
}) {
  const config = useMemo(
    () =>
      ({
        id: "action-params",
        fields: params.fields,
        defaultValues: params.defaultValues,
      }) as FormConfig,
    [params.fields, params.defaultValues]
  );
  const builder = useFormBuilder({
    config,
    initialData: params.defaultValues,
    formOptions: {
      onSubmit: async (values) => {
        await onSubmit(values as Record<string, unknown>);
      },
    },
  });
  return (
    <form
      data-action-params=""
      id={formId}
      noValidate
      onSubmit={async (event) => {
        event.preventDefault();
        event.stopPropagation();
        await builder.form.handleSubmit();
      }}
    >
      <FormBuilder
        asFieldset
        context={builder.context}
        disabled={disabled}
        fields={builder.fields}
        form={builder.form}
      />
    </form>
  );
}

const precheckLabels = (precheck?: BulkPrecheck): Record<string, string> =>
  Object.fromEntries(
    [...(precheck?.ready ?? []), ...(precheck?.blocked ?? [])].map((row) => [
      row.id,
      row.label,
    ])
  );

const runOnLabel = (precheck: BulkPrecheck | undefined, words: BulkWords) => {
  const count = precheck?.ready.length;
  if (count === undefined) {
    return;
  }
  return fillBulkWords(count === 1 ? words.runOnOne : words.runOn, { count });
};

/** A retry replaces the retried rows' results and keeps the others. */
const mergeResults = (
  previous: BulkRowResult[] | undefined,
  next: BulkRowResult[],
  only?: string[]
) =>
  only
    ? [
        ...(previous ?? []).filter((result) => !only.includes(result.id)),
        ...next,
      ]
    : next;

function ActionRunFooter({
  busy,
  finished,
  disabled,
  formId,
  destructive,
  cancelLabel,
  runLabel,
  words,
  onCancel,
  onRun,
}: {
  busy: boolean;
  finished: boolean;
  disabled: boolean;
  /** The parameters form the run button submits. */
  formId?: string;
  destructive?: boolean;
  cancelLabel?: string;
  runLabel?: string;
  words: BulkWords;
  onCancel: () => void;
  onRun: () => void;
}) {
  return (
    <DialogFooter>
      <Button
        disabled={busy}
        onClick={onCancel}
        type="button"
        variant="outline"
      >
        {finished ? words.done : (cancelLabel ?? words.cancel)}
      </Button>
      {finished ? null : (
        <Button
          data-action-run=""
          disabled={busy || disabled}
          form={formId}
          onClick={formId ? undefined : onRun}
          type={formId ? "submit" : "button"}
          variant={destructive ? "destructive" : "default"}
        >
          {busy ? words.saving : (runLabel ?? words.confirm)}
        </Button>
      )}
    </DialogFooter>
  );
}

/**
 * The confirmation of a row or bulk action: optional parameters (the form
 * engine), the precheck of selected rows, then the per-row result with a
 * retry of refused rows.
 */
export function ActionRunDialog({
  open,
  onOpenChange,
  title,
  description,
  params,
  precheck,
  confirmLabel,
  cancelLabel,
  destructive,
  onRun,
  onShowRow = revealBulkRow,
}: ActionRunDialogProps) {
  const words = useBulkWords();
  const formId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [results, setResults] = useState<BulkRowResult[]>();
  const [lastParams, setLastParams] = useState<Record<string, unknown>>();
  const blockedAll = precheck !== undefined && precheck.ready.length === 0;
  const labels = precheckLabels(precheck);

  const execute = async (
    values: Record<string, unknown> | undefined,
    only?: string[]
  ) => {
    if (busy) {
      return;
    }
    setBusy(true);
    setError(undefined);
    setLastParams(values);
    try {
      const outcome = await onRun(values, only);
      if (outcome?.error) {
        setError(outcome.error);
        return;
      }
      if (outcome?.results?.some((result) => !result.success)) {
        setResults(mergeResults(results, outcome.results, only));
        return;
      }
      setResults(undefined);
      onOpenChange(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : words.actionFailed);
    } finally {
      setBusy(false);
    }
  };

  const runLabel =
    confirmLabel ?? params?.submitLabel ?? runOnLabel(precheck, words);
  const failedIds = (results ?? [])
    .filter((result) => !result.success)
    .map((result) => result.id);

  return (
    <Dialog
      onOpenChange={(next) => {
        if (!busy) {
          onOpenChange(next);
        }
      }}
      open={open}
    >
      <DialogContent data-action-dialog="">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {(description ?? params?.description) ? (
            <DialogDescription>
              {description ?? params?.description}
            </DialogDescription>
          ) : null}
        </DialogHeader>
        {results ? (
          <BulkResultList
            busy={busy}
            labels={labels}
            onRetry={() => {
              execute(lastParams, failedIds).catch(() => undefined);
            }}
            onShowRow={onShowRow}
            results={results}
            words={words}
          />
        ) : (
          <div className="space-y-4">
            {precheck ? (
              <PrecheckList precheck={precheck} words={words} />
            ) : null}
            {params && !blockedAll ? (
              <ParamsFields
                disabled={busy}
                formId={formId}
                onSubmit={(values) => execute(values)}
                params={params}
              />
            ) : null}
          </div>
        )}
        {error ? (
          <p className="text-destructive text-sm" role="alert">
            {error}
          </p>
        ) : null}
        <ActionRunFooter
          busy={busy}
          cancelLabel={cancelLabel}
          destructive={destructive}
          disabled={blockedAll}
          finished={Boolean(results)}
          formId={params ? formId : undefined}
          onCancel={() => onOpenChange(false)}
          onRun={() => {
            execute(undefined).catch(() => undefined);
          }}
          runLabel={runLabel}
          words={words}
        />
      </DialogContent>
    </Dialog>
  );
}
