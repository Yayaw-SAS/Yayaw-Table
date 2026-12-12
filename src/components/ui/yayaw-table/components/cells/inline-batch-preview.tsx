"use client";

import { ArrowRight } from "lucide-react";
import { Button } from "@/src/components/ui/button";
import {
  INLINE_PREVIEW_ROWS,
  type InlineBatchItem,
  inlineBatchHeadline,
  type InlineTranslate,
  inlineLabel,
  summarizeInlineBatch,
} from "../../utils/inline-edit";

export interface InlineBatchPreviewProps {
  title: string;
  items: readonly InlineBatchItem[];
  /** How many values were pasted (more than the rows below means some are ignored). */
  valueCount?: number;
  locale?: string;
  translate?: InlineTranslate;
  busy?: boolean;
  onApply: () => void;
  onCancel: () => void;
}

const shown = (text: string) => (text === "" ? "—" : text);

/**
 * The preview of a paste or a fill: "3 values will change", the first rows
 * as before → after, the refused ones with their reason, Apply and Cancel.
 */
export function InlineBatchPreview({
  title,
  items,
  valueCount,
  locale,
  translate,
  busy = false,
  onApply,
  onCancel,
}: InlineBatchPreviewProps) {
  const summary = summarizeInlineBatch(items, valueCount ?? items.length);
  const listed = items
    .filter((item) => item.changed || item.error)
    .slice(0, INLINE_PREVIEW_ROWS);
  const hidden =
    summary.changing + summary.rejected - listed.length > 0
      ? summary.changing + summary.rejected - listed.length
      : 0;
  return (
    <div className="flex flex-col gap-2 p-1" data-inline-batch="">
      <div>
        <p className="font-medium text-xs uppercase tracking-wide text-muted-foreground">
          {title}
        </p>
        <p className="font-medium" data-inline-batch-headline="">
          {inlineBatchHeadline(summary, locale, translate)}
        </p>
      </div>
      {listed.length > 0 ? (
        <ul className="flex flex-col gap-1 text-xs">
          {listed.map((item) => (
            <li
              className="flex items-center gap-1.5"
              data-inline-batch-item={item.error ? "rejected" : "change"}
              key={item.key}
            >
              <span className="min-w-0 truncate text-muted-foreground line-through">
                {shown(item.before)}
              </span>
              <ArrowRight aria-hidden className="size-3 shrink-0" />
              <span className="min-w-0 truncate font-medium">
                {shown(item.after)}
              </span>
              {item.error ? (
                <span className="ms-auto shrink-0 text-destructive">
                  {item.error}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {hidden > 0 ? (
        <p className="text-muted-foreground text-xs">
          {inlineLabel("inline.batch_more", locale, translate, {
            count: hidden,
          })}
        </p>
      ) : null}
      {summary.rejected > 0 ? (
        <p className="text-destructive text-xs" role="alert">
          {inlineLabel("inline.batch_rejected", locale, translate, {
            count: summary.rejected,
          })}
        </p>
      ) : null}
      {summary.skipped > 0 ? (
        <p className="text-muted-foreground text-xs">
          {inlineLabel("inline.batch_skipped", locale, translate, {
            count: summary.skipped,
          })}
        </p>
      ) : null}
      <div className="flex justify-end gap-1.5">
        <Button
          disabled={busy}
          onClick={onCancel}
          size="sm"
          type="button"
          variant="outline"
        >
          {inlineLabel("inline.cancel", locale, translate)}
        </Button>
        <Button
          autoFocus
          disabled={busy || summary.changing === 0}
          onClick={onApply}
          size="sm"
          type="button"
        >
          {inlineLabel("inline.apply", locale, translate)}
        </Button>
      </div>
    </div>
  );
}
