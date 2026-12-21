"use client";

import { Plus, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { Popover, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { useTranslations } from "../../providers/table-provider";
import { bulkConditionMessages } from "../../utils/bulk-editor";
import {
  type BulkFindReplace,
  type BulkOperationField,
  type BulkOperationId,
  type BulkValueCount,
  bulkAmountLabel,
  bulkOperationIsAmount,
  bulkOperationLabel,
  fillBulkWords,
} from "../../utils/bulk-operations";
import { PopoverContent } from "../layers/layered-content";
import { FormBuilder } from "./form-builder";
import type { FormBuilderFormInstance } from "./hooks/use-form-builder";
import type {
  AnyFieldDefinition,
  FieldValues,
  FormConfigContext,
} from "./types";
import type { BulkWords } from "./use-bulk-words";

const listFields = (names: string[]) => names.join(", ");
/** Up to this many fields left to change are listed with their values; more go in the searchable picker. */
const LISTED_FIELDS = 12;

/** What the operation still needs. */
const missingText = (op: BulkOperationId, words: BulkWords): string => {
  if (op === "findReplace") {
    return words.findRequired;
  }
  return op === "swap" ? words.swapRequired : words.valueRequired;
};

/** One field of the draft: what it holds now, the operation, and its value. */
export interface BulkDraftField {
  field: AnyFieldDefinition;
  shape: BulkOperationField;
  operations: BulkOperationId[];
  op: BulkOperationId;
  amount: string;
  /** The search and replacement of "find and replace". */
  find?: BulkFindReplace;
  /** "Replace a value": the values held across the selection, and those ticked. */
  swapItems?: BulkValueCount[];
  swapKeys?: string[];
  summary: string;
  /** The values behind a mixed summary, with their counts (tooltip). */
  summaryDetail?: string;
  missing: boolean;
  /** Mixed fields the field's rules read, with their ids for "Choose … first". */
  mixed: { id: string; label: string }[];
}

/** Operations as a row of radio pills: arrows move between them. */
function BulkOperationPicker({
  draft,
  words,
  disabled,
  onChange,
}: {
  draft: BulkDraftField;
  words: BulkWords;
  disabled: boolean;
  onChange: (op: BulkOperationId) => void;
}) {
  const name = useId();
  return (
    <fieldset className="min-w-0" data-bulk-ops={draft.field.name}>
      <legend className="sr-only">
        {fillBulkWords(words.operationLabel, { field: draft.field.label })}
      </legend>
      <div className="flex flex-wrap gap-1.5">
        {draft.operations.map((op) => (
          <label
            className={cn(
              "inline-flex min-h-11 cursor-pointer items-center rounded-md border px-3 text-sm transition-colors md:min-h-8",
              "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
              "has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-50",
              draft.op === op
                ? "border-primary bg-primary text-primary-foreground"
                : "bg-background text-foreground hover:bg-muted",
              op === "clear" &&
                draft.op === op &&
                "border-destructive bg-destructive text-destructive-foreground"
            )}
            data-bulk-op={op}
            key={op}
          >
            <input
              checked={draft.op === op}
              className="sr-only"
              disabled={disabled}
              name={name}
              onChange={() => onChange(op)}
              type="radio"
              value={op}
            />
            {bulkOperationLabel(draft.shape, op, words)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** "Find and replace": the text looked for, its replacement and the case switch. */
function BulkFindReplaceInputs({
  draft,
  disabled,
  words,
  onChange,
}: {
  draft: BulkDraftField;
  disabled: boolean;
  words: BulkWords;
  onChange: (value: BulkFindReplace) => void;
}) {
  const id = useId();
  const value = draft.find ?? { find: "", replace: "", matchCase: false };
  return (
    <div className="grid gap-2" data-bulk-find-replace={draft.field.name}>
      <div className="grid gap-1.5 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <label className="font-medium text-sm" htmlFor={`${id}-find`}>
            {words.findLabel}
          </label>
          <Input
            aria-invalid={draft.missing || undefined}
            data-bulk-find={draft.field.name}
            disabled={disabled}
            id={`${id}-find`}
            onChange={(event) =>
              onChange({ ...value, find: event.target.value })
            }
            value={value.find}
          />
        </div>
        <div className="grid gap-1.5">
          <label className="font-medium text-sm" htmlFor={`${id}-replace`}>
            {words.replaceWithLabel}
          </label>
          <Input
            data-bulk-replace={draft.field.name}
            disabled={disabled}
            id={`${id}-replace`}
            onChange={(event) =>
              onChange({ ...value, replace: event.target.value })
            }
            value={value.replace}
          />
        </div>
      </div>
      <label className="inline-flex min-h-11 items-center gap-2 text-sm md:min-h-6">
        <input
          checked={value.matchCase === true}
          className="size-4 accent-primary"
          data-bulk-match-case={draft.field.name}
          disabled={disabled}
          onChange={(event) =>
            onChange({ ...value, matchCase: event.target.checked })
          }
          type="checkbox"
        />
        {words.matchCase}
      </label>
      <p className="text-muted-foreground text-xs">{words.findReplaceHint}</p>
    </div>
  );
}

/** "Replace a value": tick the values held by the selection that are replaced. */
function BulkSwapFrom({
  draft,
  disabled,
  words,
  onChange,
}: {
  draft: BulkDraftField;
  disabled: boolean;
  words: BulkWords;
  onChange: (keys: string[]) => void;
}) {
  const items = draft.swapItems ?? [];
  const keys = draft.swapKeys ?? [];
  return (
    <fieldset className="grid gap-1.5" data-bulk-swap-from={draft.field.name}>
      <legend className="mb-1.5 font-medium text-sm">{words.swapFrom}</legend>
      {items.length ? null : (
        <p className="text-muted-foreground text-xs">{words.swapFromNone}</p>
      )}
      <div className="flex max-h-48 flex-wrap gap-1.5 overflow-y-auto">
        {items.map((item) => (
          <label
            className={cn(
              "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md border px-2.5 text-sm md:min-h-8",
              "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
              keys.includes(item.key)
                ? "border-primary bg-primary/10"
                : "bg-background hover:bg-muted"
            )}
            data-bulk-swap-item={item.key}
            key={item.key}
          >
            <input
              checked={keys.includes(item.key)}
              className="size-4 accent-primary"
              disabled={disabled}
              onChange={(event) =>
                onChange(
                  event.target.checked
                    ? [...keys, item.key]
                    : keys.filter((key) => key !== item.key)
                )
              }
              type="checkbox"
            />
            <span>{item.label}</span>
            <span className="text-muted-foreground text-xs">×{item.count}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function BulkFieldValue({
  draft,
  builderField,
  context,
  form,
  disabled,
  words,
  onAmountChange,
  onFindChange,
  onSwapChange,
}: {
  draft: BulkDraftField;
  builderField?: AnyFieldDefinition;
  context: FormConfigContext;
  form: FormBuilderFormInstance<FieldValues>;
  disabled: boolean;
  words: BulkWords;
  onAmountChange: (value: string) => void;
  onFindChange: (value: BulkFindReplace) => void;
  onSwapChange: (keys: string[]) => void;
}) {
  const amountId = useId();
  if (draft.op === "swap") {
    return (
      <div className="grid gap-3" data-bulk-swap={draft.field.name}>
        <BulkSwapFrom
          disabled={disabled}
          draft={draft}
          onChange={onSwapChange}
          words={words}
        />
        <div className="grid gap-1.5">
          <p className="font-medium text-sm">{words.swapTo}</p>
          {builderField ? (
            <FormBuilder
              asFieldset
              context={context}
              disabled={disabled}
              fields={[builderField]}
              form={form}
              showFormErrors={false}
            />
          ) : null}
        </div>
        <p className="text-muted-foreground text-xs">{words.swapHint}</p>
      </div>
    );
  }
  if (draft.op === "findReplace") {
    return (
      <BulkFindReplaceInputs
        disabled={disabled}
        draft={draft}
        onChange={onFindChange}
        words={words}
      />
    );
  }
  if (draft.op === "keep") {
    return <p className="text-muted-foreground text-xs">{words.keepHint}</p>;
  }
  if (draft.op === "clear") {
    return <p className="text-destructive text-xs">{words.clearHint}</p>;
  }
  if (bulkOperationIsAmount(draft.op)) {
    return (
      <div className="grid gap-1.5">
        <label className="font-medium text-sm" htmlFor={amountId}>
          {bulkAmountLabel(draft.op, words)}
        </label>
        <Input
          aria-invalid={draft.missing || undefined}
          className="max-w-48"
          data-bulk-amount={draft.field.name}
          disabled={disabled}
          id={amountId}
          inputMode="decimal"
          onChange={(event) => onAmountChange(event.target.value)}
          value={draft.amount}
        />
      </div>
    );
  }
  return builderField ? (
    <FormBuilder
      asFieldset
      context={context}
      disabled={disabled}
      fields={[builderField]}
      form={form}
      showFormErrors={false}
    />
  ) : null;
}

export function BulkEditorFields({
  drafts,
  builderFields,
  available,
  blocked = [],
  context,
  form,
  words,
  disabled,
  onAdd,
  heldSummary,
  onRemove,
  onOperationChange,
  onAmountChange,
  onFindChange = () => undefined,
  onSwapChange = () => undefined,
}: {
  drafts: BulkDraftField[];
  /** The form engine's fields, for operations that use the field's editor. */
  builderFields: AnyFieldDefinition[];
  available: AnyFieldDefinition[];
  /** Fields held back by a rule that reads values differing across the selection. */
  blocked?: {
    field: AnyFieldDefinition;
    mixed: string[];
    mixedIds: string[];
  }[];
  context: FormConfigContext;
  form: FormBuilderFormInstance<FieldValues>;
  words: BulkWords;
  disabled: boolean;
  /** What a field holds across the selection, shown beside the fields left to change. */
  heldSummary?: (name: string) => { summary: string; summaryDetail?: string };
  onAdd: (name: string) => void;
  onRemove: (name: string) => void;
  onOperationChange: (name: string, op: BulkOperationId) => void;
  onAmountChange: (name: string, value: string) => void;
  onFindChange?: (name: string, value: BulkFindReplace) => void;
  onSwapChange?: (name: string, keys: string[]) => void;
}) {
  const { locale } = useTranslations();
  const conditionWords = bulkConditionMessages(locale);
  const [pickerOpen, setPickerOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef<string | false>(false);
  const listRef = useRef<HTMLUListElement>(null);
  useEffect(() => {
    // The picker may still be disabled until the removed field becomes available again.
    if (restoreFocus.current && available.length > 0 && !disabled) {
      const removed = restoreFocus.current;
      restoreFocus.current = false;
      // A listed field takes the focus back; otherwise the picker does.
      const listed = [
        ...(listRef.current?.querySelectorAll<HTMLElement>(
          "[data-bulk-pick]"
        ) ?? []),
      ].find((item) => item.dataset.bulkPick === removed);
      (listed ?? trigger.current)?.focus();
    }
  }, [available.length, disabled]);
  const canAdd = (id: string) => available.some((field) => field.name === id);
  return (
    <div className="space-y-4">
      {drafts.length ? null : (
        <p className="py-3 text-muted-foreground text-sm">{words.empty}</p>
      )}
      {drafts.map((draft) => {
        const titleId = `bulk-field-${draft.field.name}`;
        return (
          <section
            aria-labelledby={titleId}
            className="space-y-2.5 rounded-lg border p-3"
            data-bulk-field={draft.field.name}
            key={draft.field.name}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-medium text-sm" id={titleId}>
                  {draft.field.label}
                </h3>
                <p
                  className="text-muted-foreground text-xs"
                  data-bulk-summary={draft.field.name}
                  title={draft.summaryDetail || undefined}
                >
                  {draft.summary}
                </p>
              </div>
              <Button
                aria-label={words.removeField.replace(
                  "{field}",
                  draft.field.label
                )}
                className="size-11 md:size-8"
                disabled={disabled}
                onClick={() => {
                  restoreFocus.current = draft.field.name;
                  onRemove(draft.field.name);
                }}
                size="icon-sm"
                type="button"
                variant="ghost"
              >
                <X aria-hidden="true" />
              </Button>
            </div>
            <BulkOperationPicker
              disabled={disabled}
              draft={draft}
              onChange={(op) => onOperationChange(draft.field.name, op)}
              words={words}
            />
            <BulkFieldValue
              builderField={builderFields.find(
                (field) => field.name === draft.field.name
              )}
              context={context}
              disabled={disabled}
              draft={draft}
              form={form}
              onAmountChange={(value) =>
                onAmountChange(draft.field.name, value)
              }
              onFindChange={(value) => onFindChange(draft.field.name, value)}
              onSwapChange={(keys) => onSwapChange(draft.field.name, keys)}
              words={words}
            />
            {draft.missing ? (
              <p
                className="text-destructive text-xs"
                data-bulk-missing={draft.field.name}
              >
                {missingText(draft.op, words)}
              </p>
            ) : null}
            {draft.mixed.length ? (
              <div
                className="space-y-1 text-muted-foreground text-xs"
                data-bulk-mixed={draft.field.name}
              >
                <p>
                  {conditionWords.mixedNote.replaceAll(
                    "{fields}",
                    listFields(draft.mixed.map((item) => item.label))
                  )}
                </p>
                <MixedLinks
                  canAdd={canAdd}
                  items={draft.mixed}
                  onAdd={onAdd}
                  words={words}
                />
              </div>
            ) : null}
          </section>
        );
      })}
      {heldSummary &&
      available.length > 0 &&
      available.length <= LISTED_FIELDS ? (
        <ul
          className="divide-y rounded-lg border"
          data-bulk-available=""
          ref={listRef}
        >
          {available.map((field) => {
            const held = heldSummary(field.name);
            return (
              <li key={field.name}>
                <button
                  className="flex min-h-11 w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-none md:min-h-9"
                  data-bulk-pick={field.name}
                  disabled={disabled}
                  onClick={() => onAdd(field.name)}
                  title={held.summaryDetail || undefined}
                  type="button"
                >
                  <span className="font-medium">{field.label}</span>
                  <span className="truncate text-muted-foreground text-xs">
                    {held.summary}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
      {heldSummary &&
      available.length <= LISTED_FIELDS &&
      !blocked.length ? null : (
        <Popover onOpenChange={setPickerOpen} open={pickerOpen && !disabled}>
          <PopoverTrigger
            render={
              <Button
                disabled={disabled || !(available.length || blocked.length)}
                ref={trigger}
                type="button"
                variant="outline"
              >
                <Plus aria-hidden="true" />
                {words.addField}
              </Button>
            }
          />
          <PopoverContent
            align="start"
            className="w-[min(18rem,calc(100vw-2rem))] gap-0 p-0"
          >
            <Command>
              <CommandInput
                aria-label={words.searchFields}
                placeholder={words.searchFields}
              />
              <CommandList className="max-h-[min(16rem,40dvh)]">
                <CommandEmpty>{words.noFields}</CommandEmpty>
                {available.map((field) => (
                  <CommandItem
                    className="min-h-11 md:min-h-8"
                    data-bulk-option={field.name}
                    key={field.name}
                    keywords={[field.label]}
                    onSelect={() => {
                      onAdd(field.name);
                      setPickerOpen(false);
                    }}
                    value={field.name}
                  >
                    {field.label}
                  </CommandItem>
                ))}
                {blocked.map(({ field, mixed, mixedIds }) => (
                  <CommandItem
                    className="min-h-11 flex-col items-start gap-0.5 md:min-h-8"
                    data-bulk-blocked={field.name}
                    key={field.name}
                    keywords={[field.label]}
                    onSelect={() => {
                      // "Choose Category first": the dependency joins the draft.
                      const first = mixedIds.find(canAdd);
                      if (first) {
                        onAdd(first);
                        setPickerOpen(false);
                      }
                    }}
                    value={field.name}
                  >
                    <span className="text-muted-foreground">{field.label}</span>
                    <span className="text-muted-foreground text-xs">
                      {conditionWords.mixedBlocked.replaceAll(
                        "{fields}",
                        listFields(mixed)
                      )}
                    </span>
                  </CommandItem>
                ))}
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
}

function MixedLinks({
  items,
  canAdd,
  onAdd,
  words,
}: {
  items: { id: string; label: string }[];
  canAdd: (id: string) => boolean;
  onAdd: (id: string) => void;
  words: BulkWords;
}) {
  const links = items.filter((item) => canAdd(item.id));
  if (!links.length) {
    return null;
  }
  return (
    <p className="flex flex-wrap gap-2">
      {links.map((item) => (
        <Button
          className="h-auto min-h-11 px-0 text-xs md:min-h-6"
          data-bulk-choose={item.id}
          key={item.id}
          onClick={() => onAdd(item.id)}
          type="button"
          variant="link"
        >
          {fillBulkWords(words.chooseFirst, { field: item.label })}
        </Button>
      ))}
    </p>
  );
}
