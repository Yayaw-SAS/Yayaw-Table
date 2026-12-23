<script setup lang="ts">
import "../../form-experience.css";
import OptionIcon from "../OptionIcon.vue";
import { Check, ChevronDown, X } from "lucide-vue-next";
import {
  ComboboxAnchor,
  ComboboxContent,
  ComboboxInput,
  ComboboxItem,
  ComboboxItemIndicator,
  ComboboxPortal,
  ComboboxRoot,
  ComboboxTrigger,
} from "reka-ui";
import { computed, nextTick, ref, useTemplateRef } from "vue";
import { useRemoteOptionSearch, type RemoteOptionSearch } from "../../composables/use-remote-option-search";
import { useTableTranslation } from "../../context";
import { createTranslations } from "../../translations";
import { useOverlayTheme } from "../../composables/use-overlay-theme";
import { formLabel } from "../../form-view";
import { filterMenuText } from "../../filter-menu";
import { limitOptions, optionControlKey, optionControlValue } from "../../table-contracts";
import type { SelectOption } from "../../types";
import { useLayerTarget } from "../../composables/use-layer";
import { type FieldCreateBinding, useFieldCreate } from "../../composables/use-field-create";
import { useFormUx } from "../../composables/use-form-ux";
import { createShortcut, remoteSearchHint } from "../../form-experience";

const layerTarget = useLayerTarget();

/**
 * A `searchable` select or multiSelect field: a button opening a list that
 * filters as you type. Several picks show as removable chips in it.
 */
const props = defineProps<{
  id: string;
  modelValue: unknown;
  options: readonly SelectOption[];
  multiple: boolean;
  label: string;
  placeholder: string;
  locale: string;
  disabled?: boolean;
  required?: boolean;
  invalid?: boolean;
  labelledBy?: string;
  describedBy?: string;
  search?: RemoteOptionSearch;
  searchScope?: string;
  loading?: boolean;
  loadError?: string;
  retry?: () => unknown;
  /** Creation from the search (`field.create`), bound by the form. */
  fieldCreate?: FieldCreateBinding;
}>();
const emit = defineEmits<{ "update:modelValue": [value: unknown] }>();
const anchor = useTemplateRef<HTMLElement>("anchor");
const { overlayStyle, updateOpen } = useOverlayTheme(anchor);
const opened = ref(false);
const searchInput = useTemplateRef<{ $el: unknown }>("searchInput");
const empty = (value: unknown) => value === undefined || value === null || value === "";
// Options created or picked among similar ones, kept for their labels.
const extraOptions = ref<SelectOption[]>([]);
const selected = computed<unknown[]>(() =>
  (props.multiple && Array.isArray(props.modelValue) ? props.modelValue : [props.modelValue]).filter(
    (value) => !empty(value)
  )
);
const {
  query, choices: items, matches, searching, resolving, creating, searchError, resolveError, createError,
  canCreate, createText, createOption, retry: retryRemote,
} = useRemoteOptionSearch({
  options: () => [...props.options, ...extraOptions.value],
  selected: () => selected.value,
  search: () => props.search,
  enabled: () => !props.disabled,
  scope: () => props.searchScope,
});
const translate = useTableTranslation();
const CREATE_KEY = "__yayaw-create-option__";
const CREATE_FROM_SEARCH = "__yayaw-create-from-search__";
const SIMILAR_PREFIX = "__yayaw-similar__:";
const { ux } = useFormUx();
const fieldCreate = useFieldCreate({
  binding: () => props.fieldCreate,
  text: () => query.value.trim(),
  known: () => items.value,
  open: () => opened.value,
  searching: () => searching.value,
});
const creatingFromSearch = ref(false);
const createFailure = ref<string>();
const lastCreated = ref<SelectOption>();
const similarShown = computed(() => {
  const listed = new Set(shown.value.shown.map((option) => optionControlKey(option.value)));
  return fieldCreate.allowed.value
    ? fieldCreate.similar.value.filter((option) => !listed.has(optionControlKey(option.value)))
    : [];
});
const searchHint = computed(() => {
  const min = props.search?.minLength ?? 0;
  return min > 1 && query.value.trim().length < min
    ? remoteSearchHint(min, props.locale, (key, fallback) => translate(key, fallback))
    : undefined;
});
const remember = (option: SelectOption): void => {
  extraOptions.value = [
    ...extraOptions.value.filter((item) => !Object.is(item.value, option.value)),
    option,
  ];
};
const choose = (option: SelectOption): void => {
  remember(option);
  emit("update:modelValue", props.multiple
    ? [...selected.value.filter(value => !Object.is(value, option.value)), option.value]
    : option.value);
  query.value = "";
  if (!props.multiple) onOpen(false);
};
const createFromSearch = async (): Promise<void> => {
  if (!fieldCreate.allowed.value || creatingFromSearch.value) return;
  creatingFromSearch.value = true;
  createFailure.value = undefined;
  try {
    const option = await fieldCreate.request(new AbortController().signal);
    if (!option) return;
    choose(option);
    lastCreated.value = option;
  } catch (cause) {
    createFailure.value = cause instanceof Error ? cause.message : String(cause);
  } finally {
    creatingFromSearch.value = false;
  }
};
const undoCreated = async (): Promise<void> => {
  const option = lastCreated.value;
  const binding = props.fieldCreate;
  if (!(option && binding)) return;
  lastCreated.value = undefined;
  emit("update:modelValue", props.multiple
    ? selected.value.filter((value) => !Object.is(value, option.value))
    : null);
  await binding.create.onUndo?.(option, binding.context);
};
const createLabel = computed(() => translate("inline.create_option", String(createTranslations(props.locale)["inline.create_option"])).replace("{label}", createText.value));
const pending = computed(() => props.loading || searching.value || resolving.value || creating.value);
const optionError = computed(() => props.loadError || searchError.value || resolveError.value || createError.value);
const retry = (): void => {
  if (props.loadError) props.retry?.();
  retryRemote();
};
const folded = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
// The label contains the search, ignoring case and accents; only the first matches are drawn.
const shown = computed(() => {
  const text = folded(query.value.trim());
  if (props.search && text.length >= Math.max(1, props.search.minLength)) return limitOptions(matches.value);
  return limitOptions(text ? items.value.filter((option) => folded(option.label).includes(text)) : items.value);
});
const moreText = computed(() =>
  filterMenuText("moreOptions", props.locale).replace("{count}", String(shown.value.hidden))
);
const optionOf = (value: unknown) => items.value.find((option) => Object.is(option.value, value));
const labelOf = (value: unknown) => optionOf(value)?.label ?? String(value);
/** Several picks are chips drawn over the button: it has no text of its own then. */
const triggerText = computed(() => {
  if (!selected.value.length) return props.placeholder;
  return props.multiple ? "" : labelOf(selected.value[0]);
});
const keys = computed(() => selected.value.map(optionControlKey));
const text = (key: "noMatchingOption" | "searchOptions") => formLabel(key, props.locale);
const removeLabel = (value: unknown) =>
  formLabel("removeOption", props.locale, undefined, { label: labelOf(value) });
const chooseCreated = async (): Promise<void> => {
  const option = await createOption();
  if (!option) return;
  emit("update:modelValue", props.multiple
    ? [...selected.value.filter(value => !Object.is(value, option.value)), option.value]
    : option.value);
  if (!props.multiple) onOpen(false);
};
const update = (value: unknown): void => {
  if (props.disabled) return;
  if (value === CREATE_KEY || (Array.isArray(value) && value.includes(CREATE_KEY))) {
    void chooseCreated();
    return;
  }
  if (value === CREATE_FROM_SEARCH || (Array.isArray(value) && value.includes(CREATE_FROM_SEARCH))) {
    void createFromSearch();
    return;
  }
  const similarKey = (Array.isArray(value) ? value : [value]).find(
    (key) => typeof key === "string" && key.startsWith(SIMILAR_PREFIX)
  ) as string | undefined;
  if (similarKey) {
    const option = similarShown.value.find(
      (item) => optionControlKey(item.value) === similarKey.slice(SIMILAR_PREFIX.length)
    );
    if (option) choose(option);
    return;
  }
  if (props.multiple) {
    emit("update:modelValue", (Array.isArray(value) ? value : []).map((key) => optionControlValue(String(key))));
  } else {
    emit("update:modelValue", typeof value === "string" ? optionControlValue(value) : null);
  }
  // The next search starts empty, so several picks can be typed in a row.
  query.value = "";
};
const remove = (value: unknown): void => {
  emit(
    "update:modelValue",
    props.multiple ? selected.value.filter((item) => !Object.is(item, value)) : null
  );
};
const onOpen = (open: boolean): void => {
  if (!open && creating.value) return;
  opened.value = open;
  updateOpen(open);
  if (!open) query.value = "";
};
/**
 * Type to search: a printable key on the closed button (reached with Tab) opens the list and starts its search with
 * that character, the search focused with the caret after it, so typing goes on there. Space, Enter and the arrows
 * keep their behavior; shortcuts (Ctrl, Cmd, Alt) and IME composition are left alone.
 */
const typeToSearch = async (event: KeyboardEvent): Promise<void> => {
  if (opened.value || props.disabled || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.key.length !== 1 || event.key === " ") return;
  event.preventDefault();
  query.value = event.key;
  onOpen(true);
  await nextTick();
  const search: unknown = searchInput.value?.$el;
  if (!(search instanceof HTMLInputElement)) return;
  search.focus();
  search.setSelectionRange(search.value.length, search.value.length);
};
const TABBABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
/**
 * The search and options are portaled to the end of the page: the browser's Tab would leave the form (in a dialog,
 * for its first element, the close button). Tab goes on to the field after this one, Shift+Tab back to this one.
 */
const onSearchTab = async (event: KeyboardEvent): Promise<void> => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  event.preventDefault();
  const trigger = document.getElementById(props.id);
  onOpen(false);
  await nextTick();
  if (!trigger) return;
  if (event.shiftKey) { trigger.focus(); return; }
  const scope = trigger.closest('form, [role="dialog"], [role="alertdialog"]') ?? document.body;
  // checkVisibility leaves out hidden fields; where it is missing (older browsers, test DOMs) every field counts.
  const list = [...scope.querySelectorAll<HTMLElement>(TABBABLE)].filter((element) => element.checkVisibility?.() ?? true);
  // The field's own buttons (clear, remove a chip) are skipped: Tab goes to the next field.
  const field = trigger.closest(".yayaw-field-combobox") ?? trigger;
  const next = list.slice(list.indexOf(trigger) + 1).find((element) => !field.contains(element));
  (next ?? trigger).focus();
};
/**
 * Cmd/Ctrl+Enter in the search (portaled, outside the form) closes the list and hands the shortcut to the field,
 * inside the form: the form saves as it does from any field (CatalogueForm).
 */
const onSearchSubmit = (event: KeyboardEvent): void => {
  if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.isComposing) return;
  const creates = fieldCreate.allowed.value && createShortcut({
    key: event.key, metaKey: event.metaKey, ctrlKey: event.ctrlKey, matches: shown.value.shown.length, text: query.value.trim(),
  });
  if (creates) {
    event.preventDefault();
    void createFromSearch();
    return;
  }
  const trigger = document.getElementById(props.id);
  if (!trigger) return;
  event.preventDefault();
  onOpen(false);
  trigger.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", ctrlKey: event.ctrlKey, metaKey: event.metaKey, bubbles: true, cancelable: true }));
};
</script>

<template>
  <div ref="anchor" class="yayaw-field-select yayaw-field-combobox">
    <div :class="multiple && selected.length ? 'yayaw-fx-picks' : 'yayaw-field-combobox-row'">
      <ComboboxRoot
        :open="opened"
        :model-value="multiple ? keys : keys[0]"
        :multiple="multiple"
        :disabled="disabled"
        :ignore-filter="true"
        @update:model-value="update"
        @update:open="onOpen"
      >
        <ComboboxAnchor as-child>
          <ComboboxTrigger
            :id="id"
            class="yayaw-select-trigger yayaw-form-select"
            role="combobox"
            data-searchable-field=""
            tabindex="0"
            :aria-labelledby="labelledBy"
            :aria-describedby="describedBy"
            :aria-invalid="invalid || undefined"
            :aria-required="required || undefined"
            @keydown="typeToSearch"
          >
            <span class="yayaw-form-select-value" :data-placeholder="selected.length ? undefined : ''">
              <OptionIcon v-if="!multiple && selected.length" class="yayaw-option-icon-spaced" :option="optionOf(selected[0])" />
              {{ triggerText }}
            </span>
            <ChevronDown :size="16" aria-hidden="true" />
          </ComboboxTrigger>
        </ComboboxAnchor>
        <ComboboxPortal :to="layerTarget">
          <ComboboxContent
            class="yayaw-inline-options"
            :style="overlayStyle"
            position="popper"
            align="start"
            :side-offset="4"
            :collision-padding="8"
            :aria-busy="pending || undefined"
            :aria-label="label"
          >
            <!-- Reka resets the search to display-value as it appears: returning the search keeps a typed first character. -->
            <ComboboxInput
              ref="searchInput"
              v-model="query"
              :display-value="() => query"
              class="yayaw-input yayaw-field-combobox-search"
              :aria-label="`${label} ${text('searchOptions')}`"
              :placeholder="text('searchOptions')"
              :auto-focus="true"
              autocomplete="off"
              @keydown.tab="onSearchTab"
              @keydown.enter="onSearchSubmit"
            />
            <div v-if="optionError" class="yayaw-inline-empty" role="alert">
              {{ optionError }}
              <button type="button" class="yayaw-button yayaw-button-outline" @click="retry">{{ translate("retry", locale.startsWith("fr") ? "Réessayer" : "Retry") }}</button>
            </div>
            <div v-else-if="pending" class="yayaw-inline-empty" role="status">{{ translate("loading", formLabel("loading", locale)) }}</div>
            <div v-else-if="!shown.shown.length && !canCreate && !fieldCreate.allowed.value && !fieldCreate.denied.value" class="yayaw-inline-empty" role="status">{{ text("noMatchingOption") }}</div>
            <ComboboxItem
              v-for="option in shown.shown"
              :key="optionControlKey(option.value)"
              :value="optionControlKey(option.value)"
              :text-value="option.label"
              :disabled="option.disabled"
              class="yayaw-inline-option"
            >
              <OptionIcon :option="option" />
              {{ option.label }}
              <ComboboxItemIndicator class="yayaw-inline-check"><Check :size="16" aria-hidden="true" /></ComboboxItemIndicator>
            </ComboboxItem>
            <template v-if="similarShown.length">
              <div class="yayaw-fx-similar">{{ ux("formUx.similar") }}</div>
              <ComboboxItem
                v-for="option in similarShown"
                :key="`similar-${optionControlKey(option.value)}`"
                :value="`${SIMILAR_PREFIX}${optionControlKey(option.value)}`"
                :text-value="option.label"
                class="yayaw-inline-option"
              >
                <OptionIcon :option="option" />
                {{ option.label }}
              </ComboboxItem>
            </template>
            <ComboboxItem
              v-if="fieldCreate.allowed.value"
              :value="CREATE_FROM_SEARCH"
              :text-value="ux('formUx.createOption', { label: query.trim() })"
              :disabled="creatingFromSearch"
              class="yayaw-inline-option yayaw-fx-create-row"
              data-create-option=""
              @select.prevent="createFromSearch"
            >
              {{ creatingFromSearch ? translate("loading", formLabel("loading", locale)) : ux("formUx.createOption", { label: query.trim() }) }}
            </ComboboxItem>
            <output v-if="fieldCreate.denied.value" class="yayaw-fx-denied">{{ ux("formUx.createDenied") }}</output>
            <output v-if="searchHint" class="yayaw-fx-similar">{{ searchHint }}</output>
            <ComboboxItem v-if="canCreate && fieldCreate.permission.value === 'none'" :value="CREATE_KEY" :text-value="createLabel" :disabled="creating" class="yayaw-inline-option" @select.prevent="chooseCreated">
              {{ creating ? translate("loading", formLabel("loading", locale)) : createLabel }}
            </ComboboxItem>
            <p v-if="shown.hidden" class="yayaw-inline-empty" role="status">{{ moreText }}</p>
          </ComboboxContent>
        </ComboboxPortal>
      </ComboboxRoot>
      <button
        v-if="!multiple && selected.length"
        type="button"
        class="yayaw-icon-button"
        :aria-label="removeLabel(selected[0])"
        :disabled="disabled"
        @click="remove(selected[0])"
      >
        <X :size="16" aria-hidden="true" />
      </button>
      <ul v-if="multiple && selected.length" class="yayaw-fx-picks-list">
        <li v-for="value in selected" :key="optionControlKey(value)" class="yayaw-fx-pick">
          <OptionIcon :option="optionOf(value)" />
          {{ labelOf(value) }}
          <button type="button" :aria-label="removeLabel(value)" :disabled="disabled" @click="remove(value)">
            <X :size="12" aria-hidden="true" />
          </button>
        </li>
      </ul>
    </div>
    <p v-if="createFailure" class="yayaw-field-error" role="alert">{{ createFailure }}</p>
    <p v-if="lastCreated" class="yayaw-fx-hint" data-created-option="">
      <output>{{ ux("formUx.created", { label: lastCreated.label }) }}</output>
      <button v-if="fieldCreate && props.fieldCreate?.create.onUndo" type="button" class="yayaw-fx-revert" @click="undoCreated">
        {{ ux("formUx.undo") }}
      </button>
    </p>
  </div>
</template>
