<script setup lang="ts">
import { computed, ref, useId } from "vue";
import { searchTimeZones, timeZoneLabel } from "../../field-types/zoned-time";
import { useFieldTypeLabel } from "./use-field-type";

/**
 * A searchable list of time zones: type a city, a region or an offset,
 * arrows move, Enter picks, Escape closes. The React `TimeZonePicker`.
 */
const props = defineProps<{
  value?: string;
  label: string;
  id?: string;
  describedBy?: string;
  invalid?: boolean;
  disabled?: boolean;
}>();
const emit = defineEmits<{ pick: [zone: string] }>();
const t = useFieldTypeLabel();
const listId = `yayaw-zones-${useId()}`;
const query = ref<string>();
const active = ref(0);
const open = computed(() => query.value !== undefined);
const matches = computed(() =>
  open.value ? searchTimeZones(query.value ?? "") : []
);
const shown = computed(() => {
  if (open.value) {
    return query.value ?? "";
  }
  return props.value ? timeZoneLabel(props.value) : "";
});
const pick = (zone: string | undefined): void => {
  if (zone) {
    emit("pick", zone);
  }
  query.value = undefined;
};
const onInput = (event: Event): void => {
  query.value = (event.target as HTMLInputElement).value;
  active.value = 0;
};
const onKeydown = (event: KeyboardEvent): void => {
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    if (!open.value) {
      query.value = "";
      return;
    }
    const step = event.key === "ArrowDown" ? 1 : -1;
    active.value = Math.max(
      0,
      Math.min(matches.value.length - 1, active.value + step)
    );
  } else if (event.key === "Enter" && open.value) {
    event.preventDefault();
    event.stopPropagation();
    pick(matches.value[active.value]);
  } else if (event.key === "Escape" && open.value) {
    event.preventDefault();
    event.stopPropagation();
    query.value = undefined;
  }
};
</script>

<template>
  <div class="yayaw-time-zone-picker" data-slot="time-zone-picker">
    <input
      :id="id"
      class="yayaw-input"
      role="combobox"
      autocomplete="off"
      aria-autocomplete="list"
      :aria-controls="listId"
      :aria-expanded="open"
      :aria-activedescendant="open && matches[active] ? `${listId}-${active}` : undefined"
      :aria-describedby="describedBy"
      :aria-invalid="invalid ? true : undefined"
      :aria-label="label"
      :placeholder="t('types.searchTimeZone')"
      :disabled="disabled"
      :value="shown"
      @focus="query = query ?? ''"
      @blur="query = undefined"
      @input="onInput"
      @keydown="onKeydown"
    />
    <ul v-if="open" :id="listId" class="yayaw-time-zone-list" role="listbox" :aria-label="t('types.timeZone')">
      <li
        v-for="(zone, index) in matches"
        :id="`${listId}-${index}`"
        :key="zone"
        role="option"
        class="yayaw-time-zone-option"
        :data-active="index === active ? '' : undefined"
        :data-time-zone="zone"
        :aria-selected="zone === value"
        @mousedown.prevent="pick(zone)"
      >
        {{ timeZoneLabel(zone) }}
      </li>
      <li v-if="!matches.length" role="option" aria-disabled="true" :aria-selected="false" class="yayaw-time-zone-option yayaw-help">
        {{ t("types.unknownTimeZone") }}
      </li>
    </ul>
  </div>
</template>
