<script setup lang="ts">
import { type DateValue, parseDate } from "@internationalized/date";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from "lucide-vue-next";
import {
  PopoverContent,
  PopoverPortal,
  PopoverRoot,
  PopoverTrigger,
  RangeCalendarCell,
  RangeCalendarCellTrigger,
  RangeCalendarGrid,
  RangeCalendarGridBody,
  RangeCalendarGridHead,
  RangeCalendarGridRow,
  RangeCalendarHeadCell,
  RangeCalendarHeader,
  RangeCalendarHeading,
  RangeCalendarNext,
  RangeCalendarPrev,
  RangeCalendarRoot,
} from "reka-ui";
import { computed, ref, useId } from "vue";
import { useLayerTarget, useLayerZIndex } from "../../composables/use-layer";
import {
  dateRangeParts,
  zonedDateTimeParts,
} from "../../field-types/registry";
import {
  formatOffset,
  resolveZonedTime,
  zonedParts,
} from "../../field-types/zoned-time";
import FormattedInput from "../FormattedInput.vue";
import TimeZonePicker from "./TimeZonePicker.vue";
import {
  describedByIds,
  type FieldTypeEditorBaseProps,
  useFieldTypeLabel,
  usePartSpec,
} from "./use-field-type";

/**
 * Day ranges in one calendar (`dateRange`), a date and time in a zone with
 * clock changes handled (`zonedDateTime`) and a searchable time zone
 * (`timeZone`). The React `DateRangeEditor`, `ZonedDateTimeEditor` and
 * `TimeZoneEditor`.
 */
const props = defineProps<
  FieldTypeEditorBaseProps & { type: "dateRange" | "timeZone" | "zonedDateTime" }
>();
const emit = defineEmits<{ change: [value: unknown] }>();
const t = useFieldTypeLabel();
const options = computed(() => props.options ?? {});
const surface = computed(() => props.surface ?? "form");
const baseId = `yayaw-type-${useId()}`;
const layerTarget = useLayerTarget();
const popoverZIndex = useLayerZIndex("popover");
const daySpec = usePartSpec({ type: "date" }, () => ({
  surface: surface.value,
  row: props.row,
}));
const timeSpec = usePartSpec({ type: "time", valueFormat: "time" }, () => ({
  surface: surface.value,
  row: props.row,
}));

// dateRange
type WeekStart = 0 | 1 | 2 | 3 | 4 | 5 | 6;
const typing = ref<string>();
const calendarOpen = ref(false);
const range = computed(() => dateRangeParts(props.value));
const emitRange = (next: { start: string | null; end: string | null }): void => {
  typing.value = undefined;
  emit("change", next.start || next.end ? next : null);
};
const setPart = (key: "end" | "start", next: unknown): void =>
  emitRange({
    ...range.value,
    [key]: typeof next === "string" && next ? next : null,
  });
const dayValue = (day?: string | null): DateValue | undefined => {
  if (!day) {
    return;
  }
  try {
    return parseDate(day);
  } catch {
    return;
  }
};
const calendarValue = computed(() => ({
  start: dayValue(range.value.start),
  end: dayValue(range.value.end),
}));
const onCalendar = (next: {
  start?: DateValue;
  end?: DateValue;
}): void => {
  const start = next.start?.toString() ?? null;
  const end = next.end?.toString() ?? null;
  emitRange({ start, end });
  if (start && end && start !== end) {
    calendarOpen.value = false;
  }
};

// zonedDateTime
const viewerZone = (): string => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
};
const stored = computed(() => zonedDateTimeParts(props.value));
const zone = computed(
  () => stored.value.timeZone ?? options.value.timeZone ?? viewerZone()
);
const local = computed(() =>
  stored.value.at ? zonedParts(stored.value.at, zone.value) : undefined
);
const draft = ref<{ day?: string; time?: string; choice: "earlier" | "later" }>({
  choice: "earlier",
});
const day = computed(() => draft.value.day ?? local.value?.day);
const time = computed(() => draft.value.time ?? local.value?.time);
const resolution = computed(() =>
  day.value && time.value
    ? resolveZonedTime(day.value, time.value, zone.value, draft.value.choice)
    : undefined
);
const updateZoned = (next: {
  day?: string;
  time?: string;
  zone?: string;
  choice?: "earlier" | "later";
}): void => {
  const merged = { ...draft.value, day: day.value, time: time.value, ...next };
  draft.value = {
    day: merged.day,
    time: merged.time,
    choice: merged.choice ?? "earlier",
  };
  const nextZone = next.zone ?? zone.value;
  if (!(merged.day && merged.time)) {
    emit(
      "change",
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
  emit("change", resolved ? { at: resolved.instant, timeZone: nextZone } : null);
};
const statusId = `${baseId}-status`;
const zonedMessage = computed(() => {
  const status = resolution.value?.status;
  if (status === "gap") {
    return t("types.timeGap", {
      time: time.value ?? "",
      zone: zone.value,
      shifted: resolution.value?.time,
    });
  }
  if (status === "overlap") {
    return t("types.timeOverlap", { time: time.value ?? "", zone: zone.value });
  }
  return;
});
const textOf = (next: unknown): string | undefined =>
  typeof next === "string" && next ? next : undefined;
</script>

<template>
  <div class="yayaw-field-type" :data-field-type="type" data-slot="field-type-editor">
    <template v-if="type === 'dateRange'">
      <fieldset class="yayaw-field-type-row yayaw-field-type-fieldset">
        <legend class="yayaw-sr-only">{{ label }}</legend>
        <FormattedInput
          :id="id"
          data-range-part="start"
          :spec="daySpec"
          :value="range.start"
          :label="`${label} – ${t('types.start')}`"
          :disabled="disabled"
          :invalid="invalid"
          :described-by="describedByIds(describedBy, typing && `${baseId}-typing`)"
          @change="setPart('start', $event)"
          @invalid-text="(_text, message) => (typing = message)"
        />
        <span aria-hidden="true" class="yayaw-field-type-separator">→</span>
        <FormattedInput
          data-range-part="end"
          :spec="daySpec"
          :value="range.end"
          :label="`${label} – ${t('types.end')}`"
          :disabled="disabled"
          :invalid="invalid"
          @change="setPart('end', $event)"
          @invalid-text="(_text, message) => (typing = message)"
        />
        <PopoverRoot v-model:open="calendarOpen">
          <PopoverTrigger as-child>
            <button
              type="button"
              class="yayaw-button yayaw-button-outline yayaw-field-type-icon"
              data-date-range-calendar=""
              :aria-label="t('types.pickRange')"
              :disabled="disabled"
            >
              <CalendarIcon :size="16" aria-hidden="true" />
            </button>
          </PopoverTrigger>
          <PopoverPortal :to="layerTarget">
            <PopoverContent
              class="yayaw-form-popover yayaw-form-calendar-popover"
              :style="{ zIndex: popoverZIndex }"
              align="end"
              :side-offset="4"
              :collision-padding="8"
            >
              <RangeCalendarRoot
                v-slot="{ weekDays, grid }"
                :model-value="calendarValue"
                :default-placeholder="calendarValue.start"
                :locale="daySpec.locale"
                :week-starts-on="daySpec.weekStartsOn as WeekStart"
                :min-value="dayValue(options.minDay)"
                :max-value="dayValue(options.maxDay)"
                weekday-format="short"
                initial-focus
                class="yayaw-form-calendar"
                @update:model-value="onCalendar($event as { start?: DateValue; end?: DateValue })"
              >
                <RangeCalendarHeader class="yayaw-form-calendar-header">
                  <RangeCalendarPrev class="yayaw-button yayaw-button-ghost yayaw-form-calendar-nav">
                    <ChevronLeft :size="16" aria-hidden="true" />
                  </RangeCalendarPrev>
                  <RangeCalendarHeading class="yayaw-form-calendar-heading" />
                  <RangeCalendarNext class="yayaw-button yayaw-button-ghost yayaw-form-calendar-nav">
                    <ChevronRight :size="16" aria-hidden="true" />
                  </RangeCalendarNext>
                </RangeCalendarHeader>
                <RangeCalendarGrid v-for="month in grid" :key="month.value.toString()" class="yayaw-form-calendar-grid">
                  <RangeCalendarGridHead>
                    <RangeCalendarGridRow class="yayaw-form-calendar-row">
                      <RangeCalendarHeadCell v-for="weekDay in weekDays" :key="weekDay" class="yayaw-form-calendar-weekday">{{ weekDay }}</RangeCalendarHeadCell>
                    </RangeCalendarGridRow>
                  </RangeCalendarGridHead>
                  <RangeCalendarGridBody>
                    <RangeCalendarGridRow v-for="week in month.rows" :key="week[0]?.toString()" class="yayaw-form-calendar-row">
                      <RangeCalendarCell v-for="cell in week" :key="cell.toString()" :date="cell" class="yayaw-form-calendar-cell">
                        <RangeCalendarCellTrigger :day="cell" :month="month.value" class="yayaw-form-calendar-day" />
                      </RangeCalendarCell>
                    </RangeCalendarGridRow>
                  </RangeCalendarGridBody>
                </RangeCalendarGrid>
              </RangeCalendarRoot>
            </PopoverContent>
          </PopoverPortal>
        </PopoverRoot>
      </fieldset>
      <p v-if="typing" :id="`${baseId}-typing`" class="yayaw-field-error" data-slot="field-type-part-error">{{ typing }}</p>
    </template>
    <TimeZonePicker
      v-else-if="type === 'timeZone'"
      :id="id"
      :value="typeof value === 'string' ? value : undefined"
      :label="label"
      :described-by="describedBy"
      :invalid="invalid"
      :disabled="disabled"
      @pick="emit('change', $event)"
    />
    <template v-else>
      <fieldset class="yayaw-field-type-row yayaw-field-type-fieldset yayaw-field-type-wrap">
        <legend class="yayaw-sr-only">{{ label }}</legend>
        <FormattedInput
          :id="id"
          class="yayaw-field-type-day"
          :spec="daySpec"
          :value="day ?? null"
          :label="`${label} – ${t('types.date')}`"
          :disabled="disabled"
          :invalid="invalid"
          :described-by="describedByIds(describedBy, zonedMessage && statusId)"
          @change="updateZoned({ day: textOf($event) })"
        />
        <FormattedInput
          class="yayaw-field-type-time"
          data-zoned-time=""
          :spec="timeSpec"
          :value="time ?? null"
          :label="`${label} – ${t('types.time')}`"
          :disabled="disabled"
          :described-by="zonedMessage ? statusId : undefined"
          @change="updateZoned({ time: textOf($event) })"
        />
        <div class="yayaw-field-type-grow">
          <TimeZonePicker
            :value="zone"
            :label="`${label} – ${t('types.timeZone')}`"
            :disabled="disabled"
            @pick="updateZoned({ zone: $event })"
          />
        </div>
      </fieldset>
      <div v-if="zonedMessage" :id="statusId" class="yayaw-field-type-status" role="status" :data-zoned-status="resolution?.status">
        <p>{{ zonedMessage }}</p>
        <fieldset v-if="resolution?.status === 'overlap'" class="yayaw-field-type-row yayaw-field-type-fieldset">
          <legend class="yayaw-sr-only">{{ zonedMessage }}</legend>
          <label v-for="(choice, index) in (['earlier', 'later'] as const)" :key="choice" class="yayaw-field-type-choice">
            <input
              type="radio"
              :name="statusId"
              :checked="draft.choice === choice"
              :disabled="disabled"
              @change="updateZoned({ choice })"
            />
            {{ t(choice === "earlier" ? "types.earlier" : "types.later", { offset: formatOffset(resolution.offsets[index] ?? 0) }) }}
          </label>
        </fieldset>
      </div>
    </template>
  </div>
</template>
