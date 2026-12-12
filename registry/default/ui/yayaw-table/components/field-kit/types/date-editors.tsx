"use client";

import { CalendarIcon } from "lucide-react";
import { type KeyboardEvent, useId, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Popover, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import {
  dateRangeParts,
  zonedDateTimeParts,
} from "../../../utils/field-types/registry";
import {
  formatOffset,
  resolveZonedTime,
  searchTimeZones,
  timeZoneLabel,
  zonedParts,
} from "../../../utils/field-types/zoned-time";
import { calendarDay, parseDateValue } from "../../../utils/value-format";
import { PopoverContent } from "../../layers/layered-content";
import { FormattedInput } from "../formatted-input";
import {
  type FieldTypeEditorBaseProps,
  useFieldTypeLabel,
  usePartSpec,
} from "./use-field-type";

type WeekStart = 0 | 1 | 2 | 3 | 4 | 5 | 6;

function useCaptions(locale: string) {
  return useMemo(() => {
    const month = new Intl.DateTimeFormat(locale, {
      month: "long",
      year: "numeric",
    });
    const weekday = new Intl.DateTimeFormat(locale, { weekday: "short" });
    const day = new Intl.DateTimeFormat(locale, { dateStyle: "full" });
    return {
      formatters: {
        formatCaption: (date: Date) => month.format(date),
        formatWeekdayName: (date: Date) => weekday.format(date),
      },
      labels: { labelDayButton: (date: Date) => day.format(date) },
    };
  }, [locale]);
}

/** Two days, the end never before the start, picked in one calendar. */
export function DateRangeEditor(props: FieldTypeEditorBaseProps) {
  const { options, value, onValueChange, surface, row } = props;
  const label = useFieldTypeLabel();
  const spec = usePartSpec({ type: "date" }, surface, row);
  const captions = useCaptions(spec.locale);
  const [open, setOpen] = useState(false);
  const [typing, setTyping] = useState<string>();
  const { start, end } = dateRangeParts(value);
  const emit = (next: { start: string | null; end: string | null }) => {
    setTyping(undefined);
    onValueChange(next.start || next.end ? next : null);
  };
  const part = (key: "end" | "start", next: unknown) =>
    emit({ start, end, [key]: typeof next === "string" && next ? next : null });
  const selected = {
    from: start ? parseDateValue(start) : undefined,
    to: end ? parseDateValue(end) : undefined,
  };
  const bounds = [
    ...(options.minDay
      ? [{ before: parseDateValue(options.minDay) as Date }]
      : []),
    ...(options.maxDay
      ? [{ after: parseDateValue(options.maxDay) as Date }]
      : []),
  ];
  const errorId = `${props.id ?? "range"}-typing`;
  return (
    <div
      className="flex flex-col gap-1"
      data-field-type="dateRange"
      data-slot="field-type-editor"
    >
      <fieldset className="flex items-center gap-2">
        <legend className="sr-only">{props.label}</legend>
        <FormattedInput
          aria-describedby={
            [props.describedBy, typing && errorId].filter(Boolean).join(" ") ||
            undefined
          }
          aria-invalid={props.invalid || undefined}
          aria-label={`${props.label} – ${label("types.start")}`}
          data-range-part="start"
          disabled={props.disabled}
          id={props.id}
          onInvalidText={(_text, message) => setTyping(message)}
          onValueChange={(next) => part("start", next)}
          spec={spec}
          value={start}
        />
        <span aria-hidden="true" className="text-muted-foreground">
          →
        </span>
        <FormattedInput
          aria-invalid={props.invalid || undefined}
          aria-label={`${props.label} – ${label("types.end")}`}
          data-range-part="end"
          disabled={props.disabled}
          onInvalidText={(_text, message) => setTyping(message)}
          onValueChange={(next) => part("end", next)}
          spec={spec}
          value={end}
        />
        <Popover onOpenChange={setOpen} open={open}>
          <PopoverTrigger
            render={
              <Button
                aria-label={label("types.pickRange")}
                className="size-9 shrink-0 text-muted-foreground"
                data-date-range-calendar=""
                disabled={props.disabled}
                size="icon"
                type="button"
                variant="outline"
              />
            }
          >
            <CalendarIcon aria-hidden="true" />
          </PopoverTrigger>
          <PopoverContent
            align="end"
            className="w-auto gap-0 p-0"
            collisionPadding={8}
          >
            <Calendar
              defaultMonth={selected.from}
              disabled={bounds}
              formatters={captions.formatters}
              labels={captions.labels}
              lang={spec.locale}
              mode="range"
              onSelect={(range) => {
                const from = range?.from
                  ? (calendarDay(range.from) ?? null)
                  : null;
                const to = range?.to ? (calendarDay(range.to) ?? null) : null;
                emit({ start: from, end: to });
                if (from && to && from !== to) {
                  setOpen(false);
                }
              }}
              selected={selected}
              weekStartsOn={spec.weekStartsOn as WeekStart}
            />
          </PopoverContent>
        </Popover>
      </fieldset>
      {typing ? (
        <p
          className="text-destructive text-xs"
          data-slot="field-type-part-error"
          id={errorId}
        >
          {typing}
        </p>
      ) : null}
    </div>
  );
}

/**
 * A searchable list of time zones: type a city, a region or an offset,
 * arrows move, Enter picks, Escape closes.
 */
export function TimeZonePicker({
  value,
  onPick,
  label,
  id,
  describedBy,
  invalid,
  disabled,
}: {
  value: string | undefined;
  onPick: (zone: string) => void;
  label: string;
  id?: string;
  describedBy?: string;
  invalid?: boolean;
  disabled?: boolean;
}) {
  const typeLabel = useFieldTypeLabel();
  const listId = useId();
  const [query, setQuery] = useState<string>();
  const [active, setActive] = useState(0);
  const open = query !== undefined;
  const matches = useMemo(
    () => (open ? searchTimeZones(query ?? "") : []),
    [open, query]
  );
  const closedText = value ? timeZoneLabel(value) : "";
  const pick = (zone: string | undefined) => {
    if (zone) {
      onPick(zone);
    }
    setQuery(undefined);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        setQuery("");
        return;
      }
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((index) =>
        Math.max(0, Math.min(matches.length - 1, index + step))
      );
    } else if (event.key === "Enter" && open) {
      event.preventDefault();
      event.stopPropagation();
      pick(matches[active]);
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      event.stopPropagation();
      setQuery(undefined);
    }
  };
  return (
    <div
      className="relative flex w-full flex-col gap-1"
      data-slot="time-zone-picker"
    >
      <Input
        aria-activedescendant={
          open && matches[active] ? `${listId}-${active}` : undefined
        }
        aria-autocomplete="list"
        aria-controls={listId}
        aria-describedby={describedBy}
        aria-expanded={open}
        aria-invalid={invalid || undefined}
        aria-label={label}
        autoComplete="off"
        disabled={disabled}
        id={id}
        onBlur={() => setQuery(undefined)}
        onChange={(event) => {
          setQuery(event.target.value);
          setActive(0);
        }}
        onFocus={() => setQuery((current) => current ?? "")}
        onKeyDown={onKeyDown}
        placeholder={typeLabel("types.searchTimeZone")}
        role="combobox"
        value={open ? (query ?? "") : closedText}
      />
      {open ? (
        <div
          aria-label={typeLabel("types.timeZone")}
          className="max-h-56 overflow-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md"
          id={listId}
          role="listbox"
        >
          {matches.map((zone, index) => (
            <div
              aria-selected={zone === value}
              className={cn(
                "cursor-pointer rounded-sm px-2 py-1.5 text-sm",
                index === active && "bg-accent text-accent-foreground"
              )}
              data-time-zone={zone}
              id={`${listId}-${index}`}
              key={zone}
              onMouseDown={(event) => {
                event.preventDefault();
                pick(zone);
              }}
              role="option"
              tabIndex={-1}
            >
              {timeZoneLabel(zone)}
            </div>
          ))}
          {matches.length === 0 ? (
            <div
              aria-disabled="true"
              aria-selected={false}
              className="px-2 py-1.5 text-muted-foreground text-sm"
              role="option"
              tabIndex={-1}
            >
              {typeLabel("types.unknownTimeZone")}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** An IANA time zone. */
export function TimeZoneEditor(props: FieldTypeEditorBaseProps) {
  return (
    <div data-field-type="timeZone" data-slot="field-type-editor">
      <TimeZonePicker
        describedBy={props.describedBy}
        disabled={props.disabled}
        id={props.id}
        invalid={props.invalid}
        label={props.label}
        onPick={props.onValueChange}
        value={typeof props.value === "string" ? props.value : undefined}
      />
    </div>
  );
}

const zonedMessage = (
  label: ReturnType<typeof useFieldTypeLabel>,
  resolution: ReturnType<typeof resolveZonedTime> | undefined,
  time: string,
  zone: string
): string | undefined => {
  if (resolution?.status === "gap") {
    return label("types.timeGap", { time, zone, shifted: resolution.time });
  }
  if (resolution?.status === "overlap") {
    return label("types.timeOverlap", { time, zone });
  }
  return;
};

const viewerZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
};

/**
 * A date and time in a zone. A time skipped by a clock change moves to the
 * first time that exists, and says so; a time that happens twice asks
 * which one.
 */
export function ZonedDateTimeEditor(props: FieldTypeEditorBaseProps) {
  const { value, onValueChange, surface, row, options } = props;
  const label = useFieldTypeLabel();
  const daySpec = usePartSpec({ type: "date" }, surface, row);
  const timeSpec = usePartSpec(
    { type: "time", valueFormat: "time" },
    surface,
    row
  );
  const stored = zonedDateTimeParts(value);
  const zone = stored.timeZone ?? options.timeZone ?? viewerZone();
  const local = stored.at ? zonedParts(stored.at, zone) : undefined;
  const [draft, setDraft] = useState<{
    day?: string;
    time?: string;
    choice: "earlier" | "later";
  }>({
    choice: "earlier",
  });
  const day = draft.day ?? local?.day;
  const time = draft.time ?? local?.time;
  const resolution =
    day && time ? resolveZonedTime(day, time, zone, draft.choice) : undefined;
  const update = (next: {
    day?: string;
    time?: string;
    zone?: string;
    choice?: "earlier" | "later";
  }) => {
    const merged = { ...draft, day, time, ...next };
    setDraft({
      day: merged.day,
      time: merged.time,
      choice: merged.choice ?? "earlier",
    });
    const nextZone = next.zone ?? zone;
    if (!(merged.day && merged.time)) {
      onValueChange(
        merged.day || merged.time ? { at: null, timeZone: nextZone } : null
      );
      return;
    }
    const resolved = resolveZonedTime(
      merged.day,
      merged.time,
      nextZone,
      merged.choice ?? "earlier"
    );
    onValueChange(
      resolved ? { at: resolved.instant, timeZone: nextZone } : null
    );
  };
  const statusId = `${props.id ?? "zoned"}-status`;
  const message = zonedMessage(label, resolution, time ?? "", zone);
  return (
    <div
      className="flex flex-col gap-2"
      data-field-type="zonedDateTime"
      data-slot="field-type-editor"
    >
      <fieldset className="flex flex-wrap items-center gap-2">
        <legend className="sr-only">{props.label}</legend>
        <FormattedInput
          aria-describedby={
            [props.describedBy, message && statusId]
              .filter(Boolean)
              .join(" ") || undefined
          }
          aria-invalid={props.invalid || undefined}
          aria-label={`${props.label} – ${label("types.date")}`}
          disabled={props.disabled}
          id={props.id}
          onValueChange={(next) =>
            update({ day: typeof next === "string" ? next : undefined })
          }
          spec={daySpec}
          value={day ?? null}
          wrapperClassName="w-36"
        />
        <FormattedInput
          aria-describedby={message ? statusId : undefined}
          aria-label={`${props.label} – ${label("types.time")}`}
          data-zoned-time=""
          disabled={props.disabled}
          onValueChange={(next) =>
            update({ time: typeof next === "string" ? next : undefined })
          }
          spec={timeSpec}
          value={time ?? null}
          wrapperClassName="w-24"
        />
        <div className="min-w-48 flex-1">
          <TimeZonePicker
            disabled={props.disabled}
            label={`${props.label} – ${label("types.timeZone")}`}
            onPick={(next) => update({ zone: next })}
            value={zone}
          />
        </div>
      </fieldset>
      {message ? (
        <div
          className="rounded-md border bg-muted/50 p-2 text-muted-foreground text-xs"
          data-zoned-status={resolution?.status}
        >
          <output className="block" id={statusId}>
            {message}
          </output>
          {resolution?.status === "overlap" ? (
            <div
              aria-label={message}
              className="mt-1 flex gap-3"
              role="radiogroup"
            >
              {(["earlier", "later"] as const).map((choice, index) => (
                <label className="flex items-center gap-1" key={choice}>
                  <input
                    checked={draft.choice === choice}
                    disabled={props.disabled}
                    name={statusId}
                    onChange={() => update({ choice })}
                    type="radio"
                  />
                  {label(
                    choice === "earlier" ? "types.earlier" : "types.later",
                    {
                      offset: formatOffset(resolution.offsets[index] ?? 0),
                    }
                  )}
                </label>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
