"use client";

import { ArrowRight } from "lucide-react";
import { useId } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import {
  type BulkConfirmReason,
  type BulkEditPlan,
  fillBulkWords,
} from "../../utils/bulk-operations";
import type { BulkWords } from "./use-bulk-words";

/**
 * The preview of a bulk edit, row by row (before → after), with its counts
 * and the strong confirmation when the change clears values, touches many
 * rows or cannot be undone.
 */
export function BulkEditPreview({
  plan,
  reasons,
  confirmed,
  onConfirmedChange,
  format,
  words,
}: {
  plan: BulkEditPlan;
  reasons: BulkConfirmReason[];
  confirmed: boolean;
  onConfirmedChange: (confirmed: boolean) => void;
  /** A value as words, through the field's options. */
  format: (field: string, value: unknown) => string;
  words: BulkWords;
}) {
  const confirmId = useId();
  const visible = plan.rows.filter((row) => row.status !== "same");
  return (
    <section
      aria-labelledby="bulk-preview-title"
      className="space-y-3"
      data-bulk-preview=""
    >
      <div>
        <h3 className="font-medium text-sm" id="bulk-preview-title">
          {words.previewTitle}
        </h3>
        <p
          aria-live="polite"
          className="text-muted-foreground text-sm"
          data-bulk-preview-count=""
        >
          {fillBulkWords(words.previewCount, {
            changed: plan.changed,
            total: plan.total,
          })}
          {plan.unchanged
            ? ` · ${fillBulkWords(words.previewUnchangedCount, { count: plan.unchanged })}`
            : ""}
          {plan.blocked
            ? ` · ${fillBulkWords(words.previewBlockedCount, { count: plan.blocked })}`
            : ""}
        </p>
      </div>
      {plan.changed === 0 ? (
        <p className="text-sm" role="status">
          {words.nothingChanges}
        </p>
      ) : null}
      {visible.length ? (
        <div className="max-h-[min(24rem,50dvh)] overflow-auto rounded-md border">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 bg-muted text-muted-foreground text-xs">
              <tr>
                <th className="px-3 py-2 font-medium" scope="col">
                  {words.previewRow}
                </th>
                <th className="px-3 py-2 font-medium" scope="col">
                  {words.previewChange}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {visible.map((row) => (
                <tr
                  data-bulk-preview-row={row.id}
                  data-status={row.status}
                  key={row.id}
                >
                  <th className="px-3 py-2 align-top font-medium" scope="row">
                    {row.label}
                  </th>
                  <td className="px-3 py-2">
                    {row.status === "blocked" ? (
                      <span className="text-destructive">{row.reason}</span>
                    ) : (
                      <ul className="space-y-1">
                        {row.changes.map((change) => (
                          <li
                            className="flex flex-wrap items-center gap-1.5"
                            key={change.field}
                          >
                            <span className="text-muted-foreground">
                              {change.label} :
                            </span>
                            <span className="sr-only">
                              {words.previewBefore}
                            </span>
                            <span className="line-through decoration-muted-foreground">
                              {format(change.field, change.before)}
                            </span>
                            <ArrowRight
                              aria-hidden="true"
                              className="size-3.5 text-muted-foreground"
                            />
                            <span className="sr-only">
                              {words.previewAfter}
                            </span>
                            <span className="font-medium">
                              {format(change.field, change.after)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {reasons.length && plan.changed ? (
        <div
          className="space-y-2 rounded-md border border-destructive/50 bg-destructive/5 p-3 text-sm"
          data-bulk-confirm=""
        >
          <p className="font-medium text-destructive">{words.confirmTitle}</p>
          <ul className="list-disc space-y-0.5 ps-5">
            {reasons.includes("clear") ? (
              <li>
                {fillBulkWords(words.confirmClear, {
                  fields: plan.clears.join(", "),
                })}
              </li>
            ) : null}
            {reasons.includes("many") ? (
              <li>
                {fillBulkWords(words.confirmMany, { count: plan.changed })}
              </li>
            ) : null}
            {reasons.includes("irreversible") ? (
              <li>{words.confirmIrreversible}</li>
            ) : null}
          </ul>
          <div className="flex min-h-11 items-center gap-2 md:min-h-8">
            <Checkbox
              checked={confirmed}
              id={confirmId}
              onCheckedChange={(checked) => onConfirmedChange(checked === true)}
            />
            <label className="cursor-pointer" htmlFor={confirmId}>
              {fillBulkWords(words.confirmCheck, { count: plan.changed })}
            </label>
          </div>
        </div>
      ) : null}
    </section>
  );
}
