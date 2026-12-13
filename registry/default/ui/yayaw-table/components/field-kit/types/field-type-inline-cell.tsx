"use client";

import { PencilLine } from "lucide-react";
import { type KeyboardEvent, type ReactNode, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import {
  type FieldKitEditorId,
  type FieldTypeOptions,
  isFieldType,
  validateFieldType,
} from "../../../utils/field-types/registry";
import { inlineCellKeyAction } from "../../../utils/inline-edit";
import {
  adjacentInlineCell,
  focusInlineCell,
} from "../../../utils/inline-grid";
import { PopoverContent } from "../../layers/layered-content";
import { useFieldTranslate } from "../use-field-editor";
import type { RichChoice } from "./choice-editors";
import { FieldTypeEditor } from "./field-type-editor";
import { useFieldTypeLabel } from "./use-field-type";

/** A commit result as inline editing returns it. */
interface CommitResult {
  success: boolean;
  errorMessage?: string;
}

const MULTILINE_EDITORS = new Set<FieldKitEditorId>([
  "richText",
  "templateText",
  "pastedList",
  "keyValue",
]);

/**
 * Inline editing of a field type: the cell keeps its size and shows its
 * value; a click, Enter, F2 or typing opens the kit's editor in a panel
 * anchored to the cell, as the other inline editors do (the pencil only
 * hints it on hover). Enter (⌘/Ctrl + Enter in multi-line editors) or Done
 * saves, Escape or Cancel keeps the value; errors stay in the panel with
 * what was typed.
 */
export function FieldTypeInlineCell({
  columnId,
  editor,
  value,
  displayValue,
  label,
  options = {},
  choices,
  multiple,
  row,
  onCommit,
}: {
  /** The column, for the arrow keys between editable cells. */
  columnId?: string;
  editor: FieldKitEditorId;
  value: unknown;
  displayValue: ReactNode;
  label: string;
  options?: FieldTypeOptions;
  choices?: readonly RichChoice[];
  multiple?: boolean;
  row?: Readonly<Record<string, unknown>>;
  onCommit: (value: unknown) => Promise<CommitResult>;
}) {
  const typeLabel = useFieldTypeLabel();
  const { locale, translate } = useFieldTranslate();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<unknown>(value);
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const start = () => {
    setDraft(value);
    setError(undefined);
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
    trigger.current?.focus();
  };
  const panel = useRef<HTMLDivElement>(null);
  const commit = async () => {
    if (saving) {
      return;
    }
    // Text that does not read as a value yet (an amount out of bounds, a day
    // that does not exist) stays in the panel, focused, instead of being dropped.
    if (panel.current?.querySelector('[data-slot="field-type-part-error"]')) {
      panel.current
        .querySelector<HTMLElement>('[aria-invalid="true"]')
        ?.focus();
      return;
    }
    const problem = isFieldType(editor)
      ? validateFieldType(editor, draft, options, { locale, translate, row })
      : undefined;
    if (problem) {
      setError(problem);
      return;
    }
    if (
      Object.is(draft, value) ||
      JSON.stringify(draft) === JSON.stringify(value)
    ) {
      close();
      return;
    }
    setSaving(true);
    try {
      const result = await onCommit(draft ?? null);
      if (result.success) {
        close();
      } else {
        setError(result.errorMessage);
      }
    } finally {
      setSaving(false);
    }
  };
  // The spreadsheet keys of the cell: arrows move, F2 or typing opens the
  // panel with the value as it is (Enter and Space click the trigger).
  const onTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (open || event.key === "Enter" || event.key === " ") {
      return;
    }
    const action = inlineCellKeyAction(
      {
        key: event.key,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        altKey: event.altKey,
        shiftKey: event.shiftKey,
        isComposing: event.nativeEvent.isComposing,
      },
      "text"
    );
    if (
      action === "up" ||
      action === "down" ||
      action === "left" ||
      action === "right"
    ) {
      const target = adjacentInlineCell(event.currentTarget, action);
      if (focusInlineCell(target)) {
        event.preventDefault();
        event.stopPropagation();
      }
      return;
    }
    if (action === "edit" || action === "type" || action === "clear") {
      event.preventDefault();
      event.stopPropagation();
      start();
    }
  };
  const onKeyDown = async (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Enter" || event.defaultPrevented) {
      return;
    }
    const target = event.target as HTMLElement;
    const multiline =
      MULTILINE_EDITORS.has(editor) ||
      target.tagName === "TEXTAREA" ||
      target.isContentEditable;
    if (multiline && !(event.metaKey || event.ctrlKey)) {
      return;
    }
    if (target.tagName === "BUTTON" && !(event.metaKey || event.ctrlKey)) {
      return;
    }
    event.preventDefault();
    await commit();
  };
  return (
    <div
      className="relative w-full min-w-0"
      data-field-type-cell={editor}
      data-inline-cell={columnId}
    >
      <Popover
        onOpenChange={(next, details) => {
          if (next) {
            start();
          } else if (details.reason === "outside-press") {
            commit().catch(() => undefined);
          } else {
            close();
          }
        }}
        open={open}
      >
        <PopoverTrigger
          render={
            <button
              aria-haspopup="dialog"
              className={cn(
                "group/inline relative flex min-h-8 w-full min-w-0 cursor-pointer items-center rounded-sm px-0.5 py-1 text-left outline-none",
                "hover:bg-background hover:shadow-[inset_0_0_0_1px_var(--border)]",
                open && "shadow-[inset_0_0_0_2px_var(--ring)]",
                "focus-visible:ring-2 focus-visible:ring-primary/30"
              )}
              data-density-control=""
              data-field-type-trigger=""
              data-inline-trigger=""
              onKeyDown={onTriggerKeyDown}
              ref={trigger}
              type="button"
            />
          }
        >
          <span className="min-w-0 flex-1">{displayValue}</span>
          <span
            aria-hidden
            className="pointer-events-none absolute end-1 top-1/2 flex -translate-y-1/2 items-center justify-center rounded-[5px] border bg-background p-[0.25em] text-muted-foreground opacity-0 shadow-sm group-hover/inline:opacity-100 group-focus-visible/inline:opacity-100 max-sm:opacity-100"
            data-inline-icon="pencil"
          >
            <PencilLine className="size-[0.85em]" />
          </span>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="w-[min(28rem,calc(100vw-2rem))] min-w-72 gap-3"
          collisionPadding={8}
        >
          {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: Enter saves from any control of the panel. */}
          {/* biome-ignore lint/a11y/noStaticElementInteractions: Enter saves from any control of the panel. */}
          <div
            className="flex flex-col gap-3"
            data-field-type-panel={editor}
            onKeyDown={onKeyDown}
            ref={panel}
          >
            <p className="font-medium text-sm">{label}</p>
            <FieldTypeEditor
              choices={choices}
              describedBy={error ? "field-type-inline-error" : undefined}
              disabled={saving}
              editor={editor}
              invalid={Boolean(error)}
              label={label}
              multiple={multiple}
              onValueChange={(next) => {
                setDraft(next);
                setError(undefined);
              }}
              options={options}
              row={row}
              surface="inline"
              value={draft}
              values={row}
            />
            {error ? (
              <p
                className="text-destructive text-xs"
                id="field-type-inline-error"
                role="alert"
              >
                {error}
              </p>
            ) : null}
            <div className="flex items-center justify-between gap-2 border-t pt-2">
              <span className="text-muted-foreground text-xs">
                {typeLabel("types.editHint")}
              </span>
              <span className="flex gap-1">
                <Button onClick={close} size="sm" type="button" variant="ghost">
                  {typeLabel("types.cancel")}
                </Button>
                <Button
                  data-field-type-save=""
                  disabled={saving}
                  onClick={commit}
                  size="sm"
                  type="button"
                >
                  {typeLabel("types.done")}
                </Button>
              </span>
            </div>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
