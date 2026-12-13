"use client";

import {
  type ComponentProps,
  type FocusEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { cn } from "@/lib/utils";
import { Input } from "@/src/components/ui/input";
import type { FieldEditorSpec } from "../../utils/field-kit";

export interface FormattedInputProps
  extends Omit<
    ComponentProps<"input">,
    "defaultValue" | "inputMode" | "onChange" | "value"
  > {
  spec: FieldEditorSpec;
  value: unknown;
  /** A valid value (already parsed: a number, a day, an instant, `null`). */
  onValueChange: (value: unknown) => void;
  /** Text that does not read as a value yet, with its translated message. */
  onInvalidText?: (text: string, message: string) => void;
  /** Classes of the wrapper holding the prefix and suffix. */
  wrapperClassName?: string;
}

/**
 * A number, time or duration typed as people write it in their language
 * ("12 500,5", "1 h 30"), read with the column's format. The prefix and
 * suffix (currency, unit, %) sit inside the field; the text is reformatted
 * when the field loses focus.
 */
export function FormattedInput({
  spec,
  value,
  onValueChange,
  onInvalidText,
  onBlur,
  className,
  wrapperClassName,
  ...props
}: FormattedInputProps) {
  const [text, setText] = useState(() => spec.toText(value));
  const editing = useRef(false);
  const lastEmitted = useRef<unknown>(value);
  useEffect(() => {
    // Values set from outside (reset, another field) replace the text.
    if (!editing.current && !Object.is(value, lastEmitted.current)) {
      lastEmitted.current = value;
      setText(spec.toText(value));
    }
  }, [spec, value]);
  const commit = (next: string) => {
    setText(next);
    const result = spec.parse(next);
    if (result.ok) {
      lastEmitted.current = result.value;
      onValueChange(result.value);
    } else {
      onInvalidText?.(next, result.message);
    }
  };
  const handleBlur = (event: FocusEvent<HTMLInputElement>) => {
    editing.current = false;
    const result = spec.parse(text);
    if (result.ok) {
      setText(spec.toText(result.value));
    }
    onBlur?.(event);
  };
  return (
    <span
      className={cn("relative flex w-full items-center", wrapperClassName)}
      data-slot="formatted-input"
    >
      {spec.prefix ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-2.5 text-muted-foreground text-sm"
          data-slot="formatted-input-prefix"
        >
          {spec.prefix}
        </span>
      ) : null}
      <Input
        autoComplete="off"
        className={cn(
          spec.kind === "number" && "text-right tabular-nums",
          spec.prefix && "pl-8",
          spec.suffix && "pr-10",
          className
        )}
        data-field-kind={spec.kind}
        inputMode={spec.inputMode}
        onBlur={handleBlur}
        onChange={(event) => {
          editing.current = true;
          commit(event.target.value);
        }}
        onFocus={() => {
          editing.current = true;
        }}
        placeholder={spec.placeholder}
        type="text"
        value={text}
        {...props}
      />
      {spec.suffix ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-2.5 text-muted-foreground text-sm"
          data-slot="formatted-input-suffix"
        >
          {spec.suffix}
        </span>
      ) : null}
    </span>
  );
}
