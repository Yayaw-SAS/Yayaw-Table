"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { cn } from "@/lib/utils";
import {
  measureParts,
  measureStoresUnit,
  moneyParts,
  moneyStoresCurrency,
  priceOrPercentParts,
  rangeParts,
  typeChoices,
  unitLabel,
} from "../../../utils/field-types/registry";
import { currencyCode } from "../../../utils/value-format";
import { FormattedInput } from "../formatted-input";
import {
  type FieldTypeEditorBaseProps,
  useFieldTypeLabel,
  usePartSpec,
} from "./use-field-type";

/** A typing problem of one part, shown under the editor. */
function PartError({ id, message }: { id: string; message?: string }) {
  return message ? (
    <p
      className="text-destructive text-xs"
      data-slot="field-type-part-error"
      id={id}
    >
      {message}
    </p>
  ) : null;
}

function useTypingError() {
  const [message, setMessage] = useState<string>();
  return {
    message,
    onInvalidText: (_text: string, next: string) => setMessage(next),
    clear: () => setMessage(undefined),
  };
}

const describe = (...ids: (string | undefined)[]) =>
  ids.filter(Boolean).join(" ") || undefined;

/** An amount with its currency: fixed, per row, from another field or picked. */
export function MoneyEditor(props: FieldTypeEditorBaseProps) {
  const { options, value, onValueChange, surface, row, values } = props;
  const label = useFieldTypeLabel();
  const typing = useTypingError();
  const source = values ?? row;
  const { amount, currency } = moneyParts(value, options, source);
  const choices = typeChoices(options.currencies);
  const stores = moneyStoresCurrency(options);
  const current = currency ?? choices[0]?.value;
  const spec = usePartSpec(
    {
      type: "number",
      valueFormat: current
        ? {
            id: "money",
            options: { currency: current, decimals: options.decimals },
          }
        : { id: "number", options: { decimals: options.decimals ?? 2 } },
    },
    surface,
    row,
    options
  );
  const errorId = `${props.id ?? "money"}-typing`;
  const emitAmount = (next: unknown) => {
    typing.clear();
    const number = typeof next === "number" ? next : null;
    onValueChange(stores ? { amount: number, currency: current } : number);
  };
  const pickCurrency = (code: string) => {
    if (stores) {
      onValueChange({ amount, currency: code });
    } else if (options.currencyColumn) {
      props.setFieldValue?.(options.currencyColumn, code);
    }
  };
  const canPick =
    choices.length > 0 &&
    (stores || Boolean(options.currencyColumn && props.setFieldValue));
  return (
    <div
      className="flex flex-col gap-1"
      data-field-type="money"
      data-slot="field-type-editor"
    >
      <div className="flex gap-2">
        <FormattedInput
          aria-describedby={describe(
            props.describedBy,
            typing.message && errorId
          )}
          aria-invalid={props.invalid || Boolean(typing.message) || undefined}
          aria-label={`${props.label} – ${label("types.amount")}`}
          aria-required={props.required || undefined}
          disabled={props.disabled}
          id={props.id}
          onInvalidText={typing.onInvalidText}
          onValueChange={emitAmount}
          spec={spec}
          value={amount}
        />
        {choices.length > 0 ? (
          <NativeSelect
            aria-label={`${props.label} – ${label("types.currency")}`}
            className="w-28 shrink-0"
            data-field-type-currency=""
            disabled={props.disabled || !canPick}
            onChange={(event) => pickCurrency(event.target.value)}
            value={currencyCode(current) ?? ""}
          >
            {choices.map((choice) => (
              <NativeSelectOption key={choice.value} value={choice.value}>
                {choice.label ?? choice.value}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        ) : null}
      </div>
      <PartError id={errorId} message={typing.message} />
    </div>
  );
}

/** Two bounds, the minimum never above the maximum. */
export function RangeEditor(props: FieldTypeEditorBaseProps) {
  const { options, value, onValueChange, surface, row } = props;
  const label = useFieldTypeLabel();
  const typing = useTypingError();
  const { min, max } = rangeParts(value);
  const spec = usePartSpec(
    { type: "number", valueFormat: options.valueFormat ?? "number" },
    surface,
    row,
    options
  );
  const errorId = `${props.id ?? "range"}-typing`;
  const emit = (next: { min: number | null; max: number | null }) => {
    typing.clear();
    onValueChange(next.min === null && next.max === null ? null : next);
  };
  const bound = (key: "max" | "min", next: unknown) =>
    emit({ min, max, [key]: typeof next === "number" ? next : null });
  return (
    <div
      className="flex flex-col gap-1"
      data-field-type="range"
      data-slot="field-type-editor"
    >
      <fieldset className="flex items-center gap-2">
        <legend className="sr-only">{props.label}</legend>
        <FormattedInput
          aria-describedby={describe(
            props.describedBy,
            typing.message && errorId
          )}
          aria-invalid={props.invalid || undefined}
          aria-label={`${props.label} – ${label("types.min")}`}
          data-range-bound="min"
          disabled={props.disabled}
          id={props.id}
          onInvalidText={typing.onInvalidText}
          onValueChange={(next) => bound("min", next)}
          placeholder={label("types.min")}
          spec={spec}
          value={min}
        />
        <span aria-hidden="true" className="text-muted-foreground">
          –
        </span>
        <FormattedInput
          aria-describedby={describe(
            props.describedBy,
            typing.message && errorId
          )}
          aria-invalid={props.invalid || undefined}
          aria-label={`${props.label} – ${label("types.max")}`}
          data-range-bound="max"
          disabled={props.disabled}
          onInvalidText={typing.onInvalidText}
          onValueChange={(next) => bound("max", next)}
          placeholder={label("types.max")}
          spec={spec}
          value={max}
        />
      </fieldset>
      <PartError id={errorId} message={typing.message} />
    </div>
  );
}

/** An amount or a percentage, with a toggle between them. */
export function PriceOrPercentEditor(props: FieldTypeEditorBaseProps) {
  const { options, value, onValueChange, surface, row } = props;
  const label = useFieldTypeLabel();
  const typing = useTypingError();
  const parts = priceOrPercentParts(value, options);
  const currency = moneyParts(0, options, row).currency;
  const percent = parts.kind === "percent";
  const amountFormat = currency
    ? { id: "money", options: { currency } }
    : "number";
  const spec = usePartSpec(
    {
      type: "number",
      valueFormat: percent
        ? { id: "number", options: { suffix: "%" } }
        : amountFormat,
    },
    surface,
    row,
    percent ? { min: 0, max: 100 } : options
  );
  const errorId = `${props.id ?? "price"}-typing`;
  const emit = (kind: "amount" | "percent", next: number | null) =>
    onValueChange(
      next === null ? { kind, value: null } : { kind, value: next }
    );
  return (
    <div
      className="flex flex-col gap-1"
      data-field-type="priceOrPercent"
      data-slot="field-type-editor"
    >
      <div className="flex gap-2">
        <fieldset
          aria-label={`${props.label} – ${label("types.kindToggle")}`}
          className="inline-flex shrink-0 rounded-md border p-0.5"
        >
          {(["amount", "percent"] as const).map((kind) => (
            <Button
              aria-pressed={parts.kind === kind}
              className={cn("h-8 px-2.5", parts.kind === kind && "bg-muted")}
              data-kind={kind}
              disabled={props.disabled}
              key={kind}
              onClick={() => emit(kind, parts.value)}
              size="sm"
              type="button"
              variant="ghost"
            >
              {kind === "percent"
                ? "%"
                : (currency ?? label("types.kindAmount"))}
              <span className="sr-only">
                {label(
                  kind === "percent" ? "types.kindPercent" : "types.kindAmount"
                )}
              </span>
            </Button>
          ))}
        </fieldset>
        <FormattedInput
          aria-describedby={describe(
            props.describedBy,
            typing.message && errorId
          )}
          aria-invalid={props.invalid || undefined}
          aria-label={`${props.label} – ${label(percent ? "types.kindPercent" : "types.kindAmount")}`}
          disabled={props.disabled}
          id={props.id}
          onInvalidText={typing.onInvalidText}
          onValueChange={(next) => {
            typing.clear();
            emit(parts.kind, typeof next === "number" ? next : null);
          }}
          spec={spec}
          value={parts.value}
        />
      </div>
      <PartError id={errorId} message={typing.message} />
    </div>
  );
}

/** A number in a unit fixed by the field, the row or picked from a list. */
export function MeasureEditor(props: FieldTypeEditorBaseProps) {
  const { options, value, onValueChange, surface, row } = props;
  const label = useFieldTypeLabel();
  const typing = useTypingError();
  const parts = measureParts(value, options, props.values ?? row);
  const choices = typeChoices(options.units);
  const stores = measureStoresUnit(options);
  const unit = parts.unit ?? choices[0]?.value;
  const spec = usePartSpec(
    {
      type: "number",
      valueFormat: {
        id: "number",
        options: {
          decimals: options.decimals,
          suffix: stores
            ? undefined
            : unitLabel(unit, options, "en") || undefined,
        },
      },
    },
    surface,
    row,
    options
  );
  const errorId = `${props.id ?? "measure"}-typing`;
  const emit = (next: number | null, nextUnit = unit) =>
    onValueChange(stores ? { value: next, unit: nextUnit } : next);
  return (
    <div
      className="flex flex-col gap-1"
      data-field-type="measure"
      data-slot="field-type-editor"
    >
      <div className="flex gap-2">
        <FormattedInput
          aria-describedby={describe(
            props.describedBy,
            typing.message && errorId
          )}
          aria-invalid={props.invalid || undefined}
          aria-label={props.label}
          disabled={props.disabled}
          id={props.id}
          onInvalidText={typing.onInvalidText}
          onValueChange={(next) => {
            typing.clear();
            emit(typeof next === "number" ? next : null);
          }}
          spec={spec}
          value={parts.value}
        />
        {stores ? (
          <NativeSelect
            aria-label={`${props.label} – ${label("types.unit")}`}
            className="w-32 shrink-0"
            disabled={props.disabled}
            onChange={(event) => emit(parts.value, event.target.value)}
            value={unit ?? ""}
          >
            {choices.map((choice) => (
              <NativeSelectOption key={choice.value} value={choice.value}>
                {choice.label ?? choice.value}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        ) : null}
      </div>
      <PartError id={errorId} message={typing.message} />
    </div>
  );
}

/** A time of day, `HH:mm`, typed as people write it ("14h30", "2:30 pm"). */
export function TimeEditor(props: FieldTypeEditorBaseProps) {
  const typing = useTypingError();
  const spec = usePartSpec(
    { type: "time", valueFormat: "time" },
    props.surface,
    props.row
  );
  const errorId = `${props.id ?? "time"}-typing`;
  return (
    <div
      className="flex flex-col gap-1"
      data-field-type="time"
      data-slot="field-type-editor"
    >
      <FormattedInput
        aria-describedby={describe(
          props.describedBy,
          typing.message && errorId
        )}
        aria-invalid={props.invalid || Boolean(typing.message) || undefined}
        aria-label={props.label}
        aria-required={props.required || undefined}
        disabled={props.disabled}
        id={props.id}
        onInvalidText={typing.onInvalidText}
        onValueChange={(next) => {
          typing.clear();
          props.onValueChange(next === "" ? null : next);
        }}
        spec={spec}
        value={props.value}
        wrapperClassName="w-32"
      />
      <PartError id={errorId} message={typing.message} />
    </div>
  );
}
