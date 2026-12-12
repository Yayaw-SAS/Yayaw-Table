"use client";

import { CalendarIcon } from "lucide-react";
import {
  type ComponentProps,
  type FocusEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/src/components/ui/button";
import { Calendar } from "@/src/components/ui/calendar";
import { Input } from "@/src/components/ui/input";
import { Popover, PopoverTrigger } from "@/src/components/ui/popover";
import { type FieldEditorSpec, todayDay } from "../../utils/field-kit";
import {
  calendarDay,
  dateTimeInputValue,
  parseDateValue,
} from "../../utils/value-format";
import { PopoverContent } from "../layers/layered-content";
import { useFieldLabel } from "./use-field-editor";

type WeekStart = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface DateInputProps
  extends Omit<
    ComponentProps<"input">,
    "defaultValue" | "inputMode" | "onChange" | "value"
  > {
  spec: FieldEditorSpec;
  value: unknown;
  /** A valid value: `YYYY-MM-DD` for a date, an ISO instant for a date and time, or empty. */
  onValueChange: (value: unknown) => void;
  onInvalidText?: (text: string, message: string) => void;
  /** Earliest and latest days of the calendar (`YYYY-MM-DD`). */
  minDay?: string;
  maxDay?: string;
  /** Classes of the wrapper holding the text field and the calendar button. */
  wrapperClassName?: string;
}

/** Captions, weekdays and day names in the editor's language. */
function useCalendarText(locale: string) {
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

const TIME_OF_TEXT = /(\d{1,2}\s*[:h]\s*\d{2}(?:\s*[ap]\.?\s?m\.?)?)\s*$/i;

/**
 * One date input for dates and dates with a time, in every surface: the
 * date typed in the reader's order ("15/03/2027", "15/3/27 14:30"), or
 * picked in a calendar that starts the week on the locale's first day. A
 * date and time is read in the column's time zone.
 */
export function DateInput({
  spec,
  value,
  onValueChange,
  onInvalidText,
  onBlur,
  minDay,
  maxDay,
  disabled,
  className,
  wrapperClassName,
  id,
  ...props
}: DateInputProps) {
  const label = useFieldLabel();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(() => spec.toText(value));
  const editing = useRef(false);
  const lastEmitted = useRef<unknown>(value);
  const calendar = useRef<HTMLDivElement>(null);
  const captions = useCalendarText(spec.locale);
  useEffect(() => {
    if (!editing.current && !Object.is(value, lastEmitted.current)) {
      lastEmitted.current = value;
      setText(spec.toText(value));
    }
  }, [spec, value]);
  const emit = (next: unknown) => {
    lastEmitted.current = next;
    onValueChange(next);
  };
  const commitText = (next: string) => {
    setText(next);
    const result = spec.parse(next);
    if (result.ok) {
      emit(result.value);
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
  const pickDay = (day: string) => {
    if (!day) {
      const cleared = spec.parse("");
      setText("");
      emit(cleared.ok ? cleared.value : null);
      setOpen(false);
      return;
    }
    // A date and time keeps the time already typed (midnight otherwise):
    // the day is written as the editor writes it, then read back in its zone.
    const time = spec.kind === "dateTime" ? TIME_OF_TEXT.exec(text)?.[1] : "";
    const dayText = spec.toText(day).split(" ")[0] ?? day;
    const result = spec.parse(
      spec.kind === "dateTime" && time ? `${dayText} ${time}` : dayText
    );
    if (result.ok) {
      setText(spec.toText(result.value));
      emit(result.value);
    }
    setOpen(false);
  };
  // A date and time shows the day it falls on in its zone.
  const selectedDay =
    spec.kind === "dateTime"
      ? dateTimeInputValue(value, spec.timeZone).slice(0, 10) || undefined
      : calendarDay(value);
  const selected = selectedDay ? parseDateValue(selectedDay) : undefined;
  const bounds = [
    ...(minDay ? [{ before: parseDateValue(minDay) as Date }] : []),
    ...(maxDay ? [{ after: parseDateValue(maxDay) as Date }] : []),
  ];
  const dayToFocus = () =>
    calendar.current?.querySelector<HTMLElement>(
      '[data-selected="true"] button, [data-today="true"] button'
    ) ?? true;
  return (
    <span
      className={cn("relative flex w-full items-center", wrapperClassName)}
      data-field-kind={spec.kind}
      data-slot="date-input"
    >
      <Input
        autoComplete="off"
        className={cn("pr-9", className)}
        data-date-input=""
        disabled={disabled}
        id={id}
        inputMode={spec.kind === "date" ? "numeric" : "text"}
        onBlur={handleBlur}
        onChange={(event) => {
          editing.current = true;
          commitText(event.target.value);
        }}
        onFocus={() => {
          editing.current = true;
        }}
        placeholder={spec.placeholder}
        type="text"
        value={text}
        {...props}
      />
      <Popover onOpenChange={setOpen} open={open}>
        <PopoverTrigger
          render={
            <Button
              aria-label={label("fields.openCalendar")}
              className="absolute right-0.5 size-8 text-muted-foreground"
              data-date-input-calendar=""
              disabled={disabled}
              size="icon"
              type="button"
              variant="ghost"
            />
          }
        >
          <CalendarIcon aria-hidden="true" />
        </PopoverTrigger>
        <PopoverContent
          align="end"
          className="w-auto gap-0 p-0"
          collisionPadding={8}
          initialFocus={dayToFocus}
          ref={calendar}
        >
          <Calendar
            className="[--cell-size:--spacing(8)]"
            defaultMonth={selected}
            disabled={bounds}
            formatters={captions.formatters}
            labels={captions.labels}
            lang={spec.locale}
            mode="single"
            onSelect={(date) => pickDay(date ? (calendarDay(date) ?? "") : "")}
            selected={selected}
            weekStartsOn={spec.weekStartsOn as WeekStart}
          />
          <div className="flex justify-between gap-2 border-t p-2">
            <Button
              onClick={() => pickDay(todayDay())}
              size="sm"
              type="button"
              variant="ghost"
            >
              {label("fields.today")}
            </Button>
            {text ? (
              <Button
                onClick={() => pickDay("")}
                size="sm"
                type="button"
                variant="ghost"
              >
                {label("fields.clear")}
              </Button>
            ) : null}
          </div>
        </PopoverContent>
      </Popover>
    </span>
  );
}
