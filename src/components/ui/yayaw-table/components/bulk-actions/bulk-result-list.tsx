"use client";

import { CircleAlert, CircleCheck } from "lucide-react";
import { useId } from "react";
import { Button } from "@/src/components/ui/button";
import {
  type BulkRowResult,
  fillBulkWords,
} from "../../utils/bulk-operations";
import type { BulkWords } from "../forms/use-bulk-words";

/** Scroll a row into view and focus it, wherever the table shows it. */
export function revealBulkRow(id: string): void {
  if (typeof document === "undefined") {
    return;
  }
  const element = document.querySelector<HTMLElement>(
    `[data-row-id="${CSS.escape(id)}"]`
  );
  if (!element) {
    return;
  }
  element.scrollIntoView({ block: "center" });
  const focusable =
    element.matches("[tabindex], a, button, input")
      ? element
      : element.querySelector<HTMLElement>("[tabindex], a, button, input");
  focusable?.focus({ preventScroll: true });
}

/** Progress of a bulk run: "3 of 6 rows", announced politely. */
export function BulkProgress({
  done,
  total,
  words,
}: {
  done: number;
  total: number;
  words: BulkWords;
}) {
  const text = fillBulkWords(words.progress, { done, total });
  return (
    <div className="space-y-2" data-bulk-progress="">
      <div
        aria-label={text}
        aria-valuemax={total}
        aria-valuemin={0}
        aria-valuenow={done}
        className="h-2 w-full overflow-hidden rounded-full bg-muted"
        role="progressbar"
      >
        <div
          className="h-full bg-primary transition-[width]"
          style={{ width: `${total ? (done / total) * 100 : 0}%` }}
        />
      </div>
      <p aria-live="polite" className="text-muted-foreground text-sm">
        {text}
      </p>
    </div>
  );
}

/**
 * The result of a bulk run, row by row: refused rows are named with their
 * reason and a "Show row" link, and can be retried.
 */
export function BulkResultList({
  results,
  labels,
  words,
  busy,
  onRetry,
  onShowRow = revealBulkRow,
}: {
  results: readonly BulkRowResult[];
  labels: Record<string, string>;
  words: BulkWords;
  busy?: boolean;
  onRetry?: () => void;
  onShowRow?: (id: string) => void;
}) {
  const titleId = useId();
  const failed = results.filter((result) => !result.success);
  const done = results.length - failed.length;
  return (
    <section
      aria-labelledby={titleId}
      className="space-y-3"
      data-bulk-result=""
    >
      <h3 className="font-medium text-sm" id={titleId}>
        {words.resultTitle}
      </h3>
      <output
        aria-live="polite"
        className="flex flex-wrap gap-x-4 gap-y-1 text-sm"
      >
        <span className="inline-flex items-center gap-1.5">
          <CircleCheck aria-hidden="true" className="size-4 text-primary" />
          {fillBulkWords(words.resultDone, { count: done })}
        </span>
        {failed.length ? (
          <span className="inline-flex items-center gap-1.5 text-destructive">
            <CircleAlert aria-hidden="true" className="size-4" />
            {fillBulkWords(words.resultFailed, { count: failed.length })}
          </span>
        ) : null}
      </output>
      {failed.length ? (
        <ul className="divide-y rounded-md border" data-bulk-failed-list="">
          {failed.map((result) => (
            <li
              className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm"
              data-bulk-failed={result.id}
              key={result.id}
            >
              <span className="min-w-0">
                <span className="font-medium">
                  {labels[result.id] ?? result.id}
                </span>
                <span className="block text-muted-foreground text-xs">
                  {result.error ||
                    Object.values(result.fieldErrors ?? {})[0] ||
                    words.rowFailed}
                </span>
              </span>
              <Button
                className="min-h-11 md:min-h-8"
                onClick={() => onShowRow(result.id)}
                size="sm"
                type="button"
                variant="link"
              >
                {words.viewRow}
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      {failed.length && onRetry ? (
        <Button
          disabled={busy}
          onClick={onRetry}
          type="button"
          variant="outline"
        >
          {words.retryFailed}
        </Button>
      ) : null}
    </section>
  );
}
