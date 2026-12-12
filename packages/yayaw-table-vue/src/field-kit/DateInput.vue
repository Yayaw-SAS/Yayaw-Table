<script setup lang="ts">
import { type DateValue, parseDate } from "@internationalized/date";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
} from "lucide-vue-next";
import {
  CalendarCell,
  CalendarCellTrigger,
  CalendarGrid,
  CalendarGridBody,
  CalendarGridHead,
  CalendarGridRow,
  CalendarHeadCell,
  CalendarHeader,
  CalendarHeading,
  CalendarNext,
  CalendarPrev,
  CalendarRoot,
  PopoverContent,
  PopoverPortal,
  PopoverRoot,
  PopoverTrigger,
} from "reka-ui";
import { computed, ref, useTemplateRef, watch } from "vue";
import { useLayerTarget, useLayerZIndex } from "../composables/use-layer";
import { useOverlayTheme } from "../composables/use-overlay-theme";
import { type FieldEditorSpec, fieldLabel, todayDay } from "../field-kit";
import { calendarDay, dateTimeInputValue } from "../value-format";

/**
 * One date input for dates and dates with a time, on every surface: the
 * date typed in the reader's order ("15/03/2027", "15/3/27 14:30"), or
 * picked in a calendar that starts the week on the locale's first day. A
 * date and time is read in the column's time zone. The React `DateInput`.
 */
const props = defineProps<{
  spec: FieldEditorSpec;
  value: unknown;
  id?: string;
  name?: string;
  disabled?: boolean;
  required?: boolean;
  invalid?: boolean;
  describedBy?: string;
  placeholder?: string;
  /** Earliest and latest days of the calendar (`YYYY-MM-DD`). */
  minDay?: string;
  maxDay?: string;
  /** The table's translations (flat keys) for the calendar's labels. */
  translations?: Readonly<Record<string, unknown>>;
}>();
const emit = defineEmits<{
  /** `YYYY-MM-DD` for a date, an ISO instant for a date and time, or empty. */
  change: [value: unknown];
  invalidText: [text: string, message: string];
  blur: [event: FocusEvent];
}>();

type WeekStart = 0 | 1 | 2 | 3 | 4 | 5 | 6;
const TIME_OF_TEXT = /(\d{1,2}\s*[:h]\s*\d{2}(?:\s*[ap]\.?\s?m\.?)?)\s*$/i;

const layerTarget = useLayerTarget();
const popoverZIndex = useLayerZIndex("popover");
const open = ref(false);
const anchor = useTemplateRef<HTMLElement>("anchor");
const { overlayStyle, updateOpen } = useOverlayTheme(anchor);
const text = ref(props.spec.toText(props.value));
let editing = false;
let lastEmitted: unknown = props.value;
watch(
  () => [props.value, props.spec] as const,
  ([value]) => {
    if (!(editing || Object.is(value, lastEmitted))) {
      lastEmitted = value;
      text.value = props.spec.toText(value);
    }
  }
);
const label = (key: "fields.openCalendar" | "fields.today" | "fields.clear") =>
  fieldLabel(key, props.spec.locale, (name, fallback) => {
    const translated = props.translations?.[name];
    return typeof translated === "string" ? translated : fallback;
  });
const emitValue = (next: unknown): void => {
  lastEmitted = next;
  emit("change", next);
};
const onFocus = (): void => {
  editing = true;
};
const onInput = (event: Event): void => {
  editing = true;
  const next = (event.target as HTMLInputElement).value;
  text.value = next;
  const result = props.spec.parse(next);
  if (result.ok) {
    emitValue(result.value);
  } else {
    emit("invalidText", next, result.message);
  }
};
const onBlur = (event: FocusEvent): void => {
  editing = false;
  const result = props.spec.parse(text.value);
  if (result.ok) {
    text.value = props.spec.toText(result.value);
  }
  emit("blur", event);
};
const pickDay = (day: string): void => {
  open.value = false;
  if (!day) {
    const cleared = props.spec.parse("");
    text.value = "";
    emitValue(cleared.ok ? cleared.value : null);
    return;
  }
  // A date and time keeps the time already typed (midnight otherwise).
  const time =
    props.spec.kind === "dateTime" ? TIME_OF_TEXT.exec(text.value)?.[1] : "";
  const dayText = props.spec.toText(day).split(" ")[0] ?? day;
  const result = props.spec.parse(
    props.spec.kind === "dateTime" && time ? `${dayText} ${time}` : dayText
  );
  if (result.ok) {
    text.value = props.spec.toText(result.value);
    emitValue(result.value);
  }
};
// A date and time shows the day it falls on in its zone.
const selectedDay = computed(() =>
  props.spec.kind === "dateTime"
    ? dateTimeInputValue(props.value, props.spec.timeZone).slice(0, 10) ||
      undefined
    : calendarDay(props.value)
);
const dayValue = (day?: string): DateValue | undefined => {
  if (!day) {
    return;
  }
  try {
    return parseDate(day);
  } catch {
    return;
  }
};
const selected = computed(() => dayValue(selectedDay.value));
const minValue = computed(() => dayValue(props.minDay));
const maxValue = computed(() => dayValue(props.maxDay));
const weekStart = computed(() => props.spec.weekStartsOn as WeekStart);
const setOpen = (next: boolean): void => {
  updateOpen(next);
  open.value = next;
};
</script>

<template>
  <span
    ref="anchor"
    class="yayaw-date-input"
    data-slot="date-input"
    :data-field-kind="spec.kind"
  >
    <input
      :id="id"
      class="yayaw-input yayaw-date-input-text"
      type="text"
      autocomplete="off"
      data-date-input=""
      :inputmode="spec.kind === 'date' ? 'numeric' : 'text'"
      :name="name"
      :value="text"
      :placeholder="placeholder ?? spec.placeholder"
      :disabled="disabled"
      :required="required"
      :aria-invalid="invalid ? true : undefined"
      :aria-describedby="describedBy"
      @focus="onFocus"
      @input="onInput"
      @blur="onBlur"
    />
    <PopoverRoot :open="open" @update:open="setOpen">
      <PopoverTrigger as-child>
        <button
          type="button"
          class="yayaw-button yayaw-button-ghost yayaw-date-input-calendar"
          data-date-input-calendar=""
          :aria-label="label('fields.openCalendar')"
          :disabled="disabled"
        >
          <CalendarIcon :size="16" aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverPortal :to="layerTarget">
        <PopoverContent
          class="yayaw-form-popover yayaw-form-calendar-popover"
          :style="[overlayStyle, { zIndex: popoverZIndex }]"
          align="end"
          :side-offset="4"
          :collision-padding="8"
        >
          <CalendarRoot
            v-slot="{ weekDays, grid }"
            :model-value="selected"
            :default-placeholder="selected"
            :locale="spec.locale"
            :week-starts-on="weekStart"
            :min-value="minValue"
            :max-value="maxValue"
            weekday-format="short"
            initial-focus
            class="yayaw-form-calendar"
            @update:model-value="pickDay(($event as DateValue | undefined)?.toString() ?? '')"
          >
            <CalendarHeader class="yayaw-form-calendar-header">
              <CalendarPrev class="yayaw-button yayaw-button-ghost yayaw-form-calendar-nav">
                <ChevronLeft :size="16" aria-hidden="true" />
              </CalendarPrev>
              <CalendarHeading class="yayaw-form-calendar-heading" />
              <CalendarNext class="yayaw-button yayaw-button-ghost yayaw-form-calendar-nav">
                <ChevronRight :size="16" aria-hidden="true" />
              </CalendarNext>
            </CalendarHeader>
            <CalendarGrid v-for="month in grid" :key="month.value.toString()" class="yayaw-form-calendar-grid">
              <CalendarGridHead>
                <CalendarGridRow class="yayaw-form-calendar-row">
                  <CalendarHeadCell v-for="day in weekDays" :key="day" class="yayaw-form-calendar-weekday">{{ day }}</CalendarHeadCell>
                </CalendarGridRow>
              </CalendarGridHead>
              <CalendarGridBody>
                <CalendarGridRow v-for="week in month.rows" :key="week[0]?.toString()" class="yayaw-form-calendar-row">
                  <CalendarCell v-for="day in week" :key="day.toString()" :date="day" class="yayaw-form-calendar-cell">
                    <CalendarCellTrigger :day="day" :month="month.value" class="yayaw-form-calendar-day" />
                  </CalendarCell>
                </CalendarGridRow>
              </CalendarGridBody>
            </CalendarGrid>
          </CalendarRoot>
          <div class="yayaw-form-calendar-footer">
            <button type="button" class="yayaw-button yayaw-button-ghost" @click="pickDay(todayDay())">{{ label("fields.today") }}</button>
            <button v-if="text" type="button" class="yayaw-button yayaw-button-ghost" @click="pickDay('')">{{ label("fields.clear") }}</button>
          </div>
        </PopoverContent>
      </PopoverPortal>
    </PopoverRoot>
  </span>
</template>
