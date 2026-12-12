"use client";

import { GripVertical, Star, X } from "lucide-react";
import { type KeyboardEvent, useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  makePrimary,
  moveItem,
  richOptionParts,
} from "../../../utils/field-types/collections";
import { safeFileUrl } from "../../../utils/field-types/registry";
import { optionIconStyle } from "../../../utils/option-icon";
import { tagColorValue } from "../../../utils/tag-colors";
import {
  type FieldTypeEditorBaseProps,
  useFieldTypeLabel,
} from "./use-field-type";

/** A choice as the rich lists show it. */
export interface RichChoice {
  value: boolean | number | string;
  label: string;
  flag?: string;
  avatar?: string;
  color?: string;
  iconUrl?: string;
  description?: string;
  disabled?: boolean;
}

/** An option with its flag, avatar, color dot, monochrome icon and detail line. */
export function RichOptionLabel({
  option,
  value,
  primary,
}: {
  option: unknown;
  value: unknown;
  primary?: boolean;
}) {
  const label = useFieldTypeLabel();
  const parts = richOptionParts(option, value);
  const color = tagColorValue(parts.color);
  return (
    <span className="flex min-w-0 items-center gap-2" data-rich-option="">
      {parts.flag ? (
        <span aria-hidden="true" className="text-base leading-none">
          {parts.flag}
        </span>
      ) : null}
      {parts.avatar && safeFileUrl(parts.avatar) ? (
        <img
          alt=""
          className="size-5 shrink-0 rounded-full object-cover"
          height={20}
          src={parts.avatar}
          width={20}
        />
      ) : null}
      {color && !parts.iconUrl ? (
        <span
          aria-hidden="true"
          className="size-2.5 shrink-0 rounded-full"
          style={{ background: color }}
        />
      ) : null}
      {parts.iconUrl ? (
        <span
          aria-hidden="true"
          className="inline-block size-4 shrink-0 bg-current [mask-position:center] [mask-repeat:no-repeat] [mask-size:contain]"
          style={{ ...optionIconStyle(parts.iconUrl), color }}
        />
      ) : null}
      <span className="flex min-w-0 flex-col">
        <span className="truncate">{parts.label}</span>
        {parts.description ? (
          <span className="truncate text-muted-foreground text-xs">
            {parts.description}
          </span>
        ) : null}
      </span>
      {primary ? (
        <span
          className="shrink-0 rounded-full bg-muted px-1.5 text-muted-foreground text-xs"
          data-primary-badge=""
        >
          {label("types.primary")}
        </span>
      ) : null}
    </span>
  );
}

const SEARCH_ABOVE = 7;

const isBlank = (item: unknown) =>
  item === null || item === undefined || item === "";

const selectedValues = (value: unknown, multiple: boolean): unknown[] => {
  if (!multiple) {
    return [value].filter((item) => !isBlank(item));
  }
  return Array.isArray(value) ? value : [];
};

const fold = (text: string) =>
  text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/**
 * Rich choices: one value picked in a list, or several kept in an order
 * set by dragging (or Alt + arrows), the first one primary when the field
 * asks for it.
 */
export function ChoicesEditor(
  props: FieldTypeEditorBaseProps & {
    choices: readonly RichChoice[];
    multiple: boolean;
  }
) {
  const { options, value, onValueChange, choices, multiple } = props;
  const label = useFieldTypeLabel();
  const groupName = useId();
  const [query, setQuery] = useState("");
  const dragged = useRef<number | null>(null);
  const handles = useRef<(HTMLButtonElement | null)[]>([]);
  const [focusIndex, setFocusIndex] = useState<number>();
  const selected = selectedValues(value, multiple);
  const optionOf = (item: unknown) =>
    choices.find((choice) => Object.is(choice.value, item));
  const nameOf = (item: unknown) => optionOf(item)?.label ?? String(item);
  useEffect(() => {
    if (focusIndex !== undefined) {
      handles.current[focusIndex]?.focus();
      setFocusIndex(undefined);
    }
  }, [focusIndex]);
  const searching = choices.length > SEARCH_ABOVE;
  const needle = fold(query.trim());
  const visible = choices.filter(
    (choice) =>
      !(multiple && selected.some((item) => Object.is(item, choice.value))) &&
      (!needle ||
        fold(`${choice.label} ${choice.description ?? ""}`).includes(needle))
  );
  const move = (from: number, to: number) => {
    if (to < 0 || to >= selected.length) {
      return;
    }
    onValueChange(moveItem(selected, from, to));
    setFocusIndex(to);
  };
  const onHandleKey = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number
  ) => {
    if (
      event.altKey &&
      (event.key === "ArrowUp" || event.key === "ArrowDown")
    ) {
      event.preventDefault();
      event.stopPropagation();
      move(index, index + (event.key === "ArrowUp" ? -1 : 1));
    }
  };
  const search = searching ? (
    <Input
      aria-label={`${props.label} – ${label("types.addChoice")}`}
      className="h-8"
      disabled={props.disabled}
      onChange={(event) => setQuery(event.target.value)}
      placeholder={label("types.addChoice")}
      type="search"
      value={query}
    />
  ) : null;
  if (!multiple) {
    return (
      <fieldset
        aria-describedby={props.describedBy}
        className="flex flex-col gap-1"
        data-field-type="choices"
        data-slot="field-type-editor"
      >
        <legend className="sr-only">{props.label}</legend>
        {search}
        <div className="flex max-h-64 flex-col gap-0.5 overflow-auto">
          {(needle ? visible : choices).map((choice) => (
            <label
              className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 hover:bg-muted has-[:checked]:bg-muted has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring max-sm:min-h-11"
              data-choice={String(choice.value)}
              key={String(choice.value)}
            >
              <input
                checked={Object.is(value, choice.value)}
                className="sr-only"
                disabled={props.disabled || choice.disabled}
                name={groupName}
                onChange={() => onValueChange(choice.value)}
                type="radio"
              />
              <RichOptionLabel option={choice} value={choice.value} />
            </label>
          ))}
        </div>
      </fieldset>
    );
  }
  return (
    <div
      className="flex flex-col gap-2"
      data-field-type="choices"
      data-slot="field-type-editor"
    >
      {selected.length ? (
        <ol
          aria-describedby={props.describedBy}
          aria-label={props.label}
          className="flex flex-col gap-1"
        >
          {selected.map((item, index) => (
            // biome-ignore lint/a11y/noNoninteractiveElementInteractions: native drag and drop; the handle moves items with Alt+Arrow keys.
            <li
              className="flex items-center gap-1 rounded-md border bg-background p-1"
              data-selected-choice={String(item)}
              draggable={options.ordered === true && !props.disabled}
              key={`${typeof item}:${String(item)}`}
              onDragOver={(event) => {
                if (dragged.current !== null) {
                  event.preventDefault();
                }
              }}
              onDragStart={(event) => {
                dragged.current = index;
                event.dataTransfer.effectAllowed = "move";
                event.dataTransfer.setData("text/plain", String(index));
              }}
              onDrop={(event) => {
                event.preventDefault();
                if (dragged.current !== null) {
                  move(dragged.current, index);
                }
                dragged.current = null;
              }}
            >
              {options.ordered ? (
                <Button
                  aria-label={label("types.dragHandle", { item: nameOf(item) })}
                  className="size-7 cursor-grab text-muted-foreground max-sm:size-11"
                  data-drag-handle=""
                  disabled={props.disabled}
                  onKeyDown={(event) => onHandleKey(event, index)}
                  ref={(node) => {
                    handles.current[index] = node;
                  }}
                  size="icon"
                  title={label("types.reorderHint")}
                  type="button"
                  variant="ghost"
                >
                  <GripVertical aria-hidden="true" />
                </Button>
              ) : null}
              <span className="min-w-0 flex-1">
                <RichOptionLabel
                  option={optionOf(item)}
                  primary={options.primary === true && index === 0}
                  value={item}
                />
              </span>
              {options.primary ? (
                <Button
                  aria-label={label("types.makePrimary", {
                    item: nameOf(item),
                  })}
                  aria-pressed={index === 0}
                  className="size-7 max-sm:size-11"
                  data-make-primary=""
                  disabled={props.disabled}
                  onClick={() => onValueChange(makePrimary(selected, item))}
                  size="icon"
                  type="button"
                  variant="ghost"
                >
                  <Star
                    aria-hidden="true"
                    className={cn(index === 0 && "fill-current")}
                  />
                </Button>
              ) : null}
              <Button
                aria-label={label("types.removeItem", { item: nameOf(item) })}
                className="size-7 max-sm:size-11"
                disabled={props.disabled}
                onClick={() =>
                  onValueChange(
                    selected.filter((_, position) => position !== index)
                  )
                }
                size="icon"
                type="button"
                variant="ghost"
              >
                <X aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-muted-foreground text-sm">
          {label("types.noChoices")}
        </p>
      )}
      {options.ordered && selected.length > 1 ? (
        <p className="text-muted-foreground text-xs">
          {label("types.reorderHint")}
        </p>
      ) : null}
      {search}
      {visible.length ? (
        <ul
          aria-label={label("types.addChoice")}
          className="flex max-h-48 flex-col gap-0.5 overflow-auto"
        >
          {visible.map((choice) => (
            <li key={String(choice.value)}>
              <button
                className="flex w-full items-center rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50 max-sm:min-h-11"
                data-add-choice={String(choice.value)}
                disabled={props.disabled || choice.disabled}
                onClick={() => onValueChange([...selected, choice.value])}
                type="button"
              >
                <RichOptionLabel option={choice} value={choice.value} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

const HTTP_LINK = /^https?:\/\/\S+\.\S+/i;

/** Fills the fields the hook read, and returns their earlier values for Undo. */
const applyInferred = (
  inferred: Record<string, unknown>,
  values: Record<string, unknown>,
  overwrite: boolean,
  setFieldValue: (name: string, value: unknown) => void
) => {
  const previous: Record<string, unknown> = {};
  for (const [name, next] of Object.entries(inferred)) {
    const current = values[name];
    if (next !== undefined && (isBlank(current) || overwrite)) {
      previous[name] = current;
      setFieldValue(name, next);
    }
  }
  return previous;
};

/**
 * A link that fills other fields: once a valid link is entered, the host's
 * `infer` hook reads it and the empty fields it names are filled (all of
 * them with `overwrite`), with an Undo.
 */
export function InferUrlEditor(props: FieldTypeEditorBaseProps) {
  const { options, value, onValueChange } = props;
  const label = useFieldTypeLabel();
  const statusId = useId();
  const request = useRef<AbortController | null>(null);
  const [state, setState] = useState<
    | { kind: "idle" }
    | { kind: "loading" }
    | { kind: "done"; previous: Record<string, unknown>; count: number }
    | { kind: "failed" }
  >({ kind: "idle" });
  const lastRead = useRef<string>("");
  useEffect(() => () => request.current?.abort(), []);
  const text = typeof value === "string" ? value : "";
  const infer = async () => {
    const url = text.trim();
    if (
      !(options.infer && props.setFieldValue && HTTP_LINK.test(url)) ||
      url === lastRead.current
    ) {
      return;
    }
    lastRead.current = url;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setState({ kind: "loading" });
    try {
      const values = props.values ?? {};
      const inferred =
        (await options.infer(url, { signal: controller.signal, values })) ?? {};
      if (controller.signal.aborted) {
        return;
      }
      const previous = applyInferred(
        inferred,
        values,
        options.overwrite === true,
        props.setFieldValue
      );
      const count = Object.keys(previous).length;
      setState(count ? { kind: "done", previous, count } : { kind: "failed" });
    } catch {
      if (!controller.signal.aborted) {
        setState({ kind: "failed" });
      }
    }
  };
  const undo = () => {
    if (state.kind !== "done") {
      return;
    }
    for (const [name, previous] of Object.entries(state.previous)) {
      props.setFieldValue?.(name, previous ?? null);
    }
    setState({ kind: "idle" });
  };
  return (
    <div
      className="flex flex-col gap-1"
      data-field-type="inferUrl"
      data-slot="field-type-editor"
    >
      <Input
        aria-describedby={
          [props.describedBy, state.kind === "idle" ? undefined : statusId]
            .filter(Boolean)
            .join(" ") || undefined
        }
        aria-invalid={props.invalid || undefined}
        aria-label={props.label}
        aria-required={props.required || undefined}
        disabled={props.disabled}
        id={props.id}
        inputMode="url"
        onBlur={infer}
        onChange={(event) => onValueChange(event.target.value || null)}
        onKeyDown={async (event) => {
          if (event.key === "Enter") {
            await infer();
          }
        }}
        placeholder="https://"
        type="url"
        value={text}
      />
      {state.kind === "idle" ? null : (
        <p
          aria-live="polite"
          className="flex items-center gap-2 text-muted-foreground text-xs"
          data-infer-status={state.kind}
          id={statusId}
        >
          {state.kind === "loading" ? label("types.inferring") : null}
          {state.kind === "failed" ? label("types.inferFailed") : null}
          {state.kind === "done" ? (
            <>
              {state.count === 1
                ? label("types.inferredOne")
                : label("types.inferred", { count: state.count })}
              <Button
                className="h-6 px-2"
                onClick={undo}
                size="sm"
                type="button"
                variant="outline"
              >
                {label("types.undo")}
              </Button>
            </>
          ) : null}
        </p>
      )}
    </div>
  );
}
