<script setup lang="ts">
import { useLayerContainer, useLayerEntry, useLayerTarget, useLayerZIndex } from "../../composables/use-layer";
import { LoaderCircle, MapPin, Search } from "lucide-vue-next";
import { computed, inject, onBeforeUnmount, onMounted, ref, useId, useTemplateRef, watch } from "vue";
import { tableContextKey } from "../../context";
import { useOverlayTheme } from "../../composables/use-overlay-theme";
import {
  createGeocodeSearch,
  floatingPanelPosition,
  type GeocodeResult,
  type GeocodeSearchState,
  type LocationDraft,
  type LocationLabelKey,
  type LocationValue,
  locationDraftFrom,
  locationDraftWithAddress,
  locationFromDraft,
  locationFromGeocode,
  locationLabel,
} from "../../location-model";

/**
 * Address search with the host's geocoder, plus a name and coordinates. Used
 * by inline editing, record forms and the Form view (same as React).
 */
const props = withDefaults(
  defineProps<{
    value: unknown;
    /** The field's name, for the group's accessible name. */
    label?: string;
    autofocus?: boolean;
    disabled?: boolean;
    /** A floating panel (inline editing) rather than a form field. */
    floating?: boolean;
    invalid?: boolean;
    /** Id of the address input, for an outer label. */
    inputId?: string;
    describedBy?: string;
    /** Show Cancel and Done (inline editing). */
    actions?: boolean;
    locale?: string;
    /** The cell a floating editor opens from; it floats above the table's overflow. */
    anchor?: HTMLElement | null;
  }>(),
  { autofocus: false, disabled: false, floating: false, invalid: false, actions: false }
);
const emit = defineEmits<{
  /** Each valid value (null once every field is empty). */
  change: [value: LocationValue | null];
  /** Keep invalid text in the host draft so form validation rejects it. */
  "invalid-draft": [draft: LocationDraft];
  done: [];
  cancel: [];
  /** Focus left the editor (inline editing saves, as other editors do on blur). */
  leave: [];
}>();

const context = inject(tableContextKey, undefined);
const locale = computed(() => props.locale ?? context?.locale ?? "en");
const label = (key: LocationLabelKey): string =>
  locationLabel(key, locale.value, (name, fallback) => {
    const value = context?.translations.value[`location.${name}`];
    return typeof value === "string" ? value : fallback;
  });
const geocode = computed(() => context?.actions.value?.geocode);
const generatedId = useId();
const id = props.inputId ?? generatedId;
const addressId = props.inputId ?? `${id}-address`;
const draft = ref<LocationDraft>(locationDraftFrom(props.value));
let emittedDraftKey = JSON.stringify(draft.value);
const IDLE: GeocodeSearchState = { status: "idle", query: "", results: [] };
const search = ref<GeocodeSearchState>(IDLE);
const initialResult = locationFromDraft(draft.value);
const error = ref<string | undefined>("error" in initialResult ? label(initialResult.error) : undefined);
watch(() => JSON.stringify(locationDraftFrom(props.value)), (valueKey) => {
  // A host echo must not remove unfinished number text such as "2.".
  if (valueKey === emittedDraftKey) return;
  emittedDraftKey = valueKey;
  const next = locationDraftFrom(props.value);
  draft.value = next;
  const result = locationFromDraft(next);
  error.value = "error" in result ? label(result.error) : undefined;
});
const suggestions = useTemplateRef<HTMLUListElement>("suggestions");
let searcher = createGeocodeSearch({ geocode: geocode.value, locale: locale.value, onChange: (state) => { search.value = state; } });
watch([geocode, locale], () => {
  searcher.cancel();
  searcher = createGeocodeSearch({ geocode: geocode.value, locale: locale.value, onChange: (state) => { search.value = state; } });
});
onBeforeUnmount(() => searcher.cancel());
// Inline, the editor floats above the table (fixed, under its cell) with the table's theme.
const container = useTemplateRef<HTMLFieldSetElement>("container");
const anchorRef = computed(() => props.anchor ?? null);
const { overlayStyle, updateOpen } = useOverlayTheme(anchorRef);
const position = ref<{ top: number; left: number; absolute: boolean }>();
const teleported = computed(() => props.floating && Boolean(props.anchor));
// The surface's layer host (a drawer or modal), else the page's body.
const layerHost = useLayerContainer();
const layerTarget = useLayerTarget();
const popoverZIndex = useLayerZIndex("popover");
// A floating editor is a layer: Escape cancels it, and only it, before the surface below.
useLayerEntry(teleported, {
  contains: (node) => container.value?.contains(node) ?? false,
  dismiss: (reason) => {
    if (reason !== "escape") return;
    // The suggestion list is the inner layer: Escape closes it first.
    if (search.value.results.length) {
      search.value = IDLE;
      document.getElementById(addressId)?.focus();
    } else if (props.actions) {
      emit("cancel");
    }
  },
});
const place = (): void => {
  if (!props.anchor) return;
  const rect = container.value?.getBoundingClientRect();
  const { top, left } = floatingPanelPosition(
    props.anchor.getBoundingClientRect(),
    { width: rect?.width ?? 0, height: rect?.height ?? 0 },
    { width: window.innerWidth, height: window.innerHeight }
  );
  // Inside a surface, relative to its host: a transformed modal would move a fixed box.
  const origin = layerHost.value?.getBoundingClientRect();
  position.value = origin
    ? { top: top - origin.top, left: left - origin.left, absolute: true }
    : { top, left, absolute: false };
};
const floatingStyle = computed<Record<string, string> | undefined>(() =>
  teleported.value && position.value
    ? { ...overlayStyle.value, position: position.value.absolute ? "absolute" : "fixed", top: `${position.value.top}px`, left: `${position.value.left}px`, marginTop: "0", zIndex: popoverZIndex }
    : undefined
);
onMounted(() => {
  if (teleported.value) {
    updateOpen(true);
    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
  }
  if (props.autofocus) document.getElementById(addressId)?.focus();
});
onBeforeUnmount(() => {
  window.removeEventListener("scroll", place, true);
  window.removeEventListener("resize", place);
});
const onFocusout = (event: FocusEvent): void => {
  const normalized = locationDraftFrom(draft.value);
  if (normalized.address !== draft.value.address) draft.value = normalized;
  if (!container.value?.contains(event.relatedTarget as Node | null) && validateDraft()) emit("leave");
};

const publish = (value: LocationValue | null): void => {
  emittedDraftKey = JSON.stringify(locationDraftFrom(value));
  emit("change", value);
};
const validateDraft = (): boolean => {
  const result = locationFromDraft(draft.value);
  error.value = "error" in result ? label(result.error) : undefined;
  return "value" in result;
};
const apply = (next: LocationDraft): void => {
  draft.value = next;
  const result = locationFromDraft(next);
  if ("value" in result) {
    error.value = undefined;
    publish(result.value);
  } else {
    error.value = label(result.error);
    emittedDraftKey = JSON.stringify(next);
    emit("invalid-draft", next);
  }
};
const choose = (suggestion: GeocodeResult): void => {
  // Keep focus in the editor: the suggestion list is about to disappear.
  document.getElementById(addressId)?.focus();
  searcher.cancel();
  search.value = IDLE;
  const chosen = locationFromGeocode(suggestion);
  draft.value = locationDraftFrom(chosen);
  error.value = undefined;
  publish(chosen);
};
const done = (): void => {
  if (validateDraft()) emit("done");
};
const onKeydown = (event: KeyboardEvent): void => {
  if (event.key === "Escape" && props.actions) {
    event.preventDefault();
    event.stopPropagation();
    emit("cancel");
  } else if (event.key === "Enter" && props.actions && event.target instanceof HTMLInputElement) {
    event.preventDefault();
    event.stopPropagation();
    done();
  }
};
const onAddressKeydown = (event: KeyboardEvent): void => {
  if (event.key === "ArrowDown" && search.value.results.length) {
    event.preventDefault();
    event.stopPropagation();
    suggestions.value?.querySelector("button")?.focus();
  }
};
const onSuggestionKeydown = (event: KeyboardEvent): void => {
  const item = (event.currentTarget as HTMLElement).closest("li");
  let sibling: Element | null | undefined;
  if (event.key === "ArrowDown") sibling = item?.nextElementSibling;
  else if (event.key === "ArrowUp") sibling = item?.previousElementSibling;
  if (sibling) {
    event.preventDefault();
    sibling.querySelector("button")?.focus();
  } else if (event.key === "Escape") {
    event.preventDefault();
    event.stopPropagation();
    search.value = IDLE;
    document.getElementById(addressId)?.focus();
  }
};
const onAddress = (event: Event): void => {
  const text = (event.target as HTMLInputElement).value;
  apply(locationDraftWithAddress(draft.value, text));
  searcher.search(text);
};
const statusText = computed(() => {
  if (search.value.status === "searching") return label("searching");
  if (search.value.status === "error") return label("searchFailed");
  return search.value.status === "done" && !search.value.results.length ? label("noResults") : "";
});
</script>

<template>
  <Teleport :to="layerTarget" :disabled="!teleported">
  <fieldset
    ref="container"
    class="yayaw-location-editor"
    :class="{ 'is-floating': floating }"
    :style="floatingStyle"
    :aria-label="props.label ?? label('location')"
    :disabled="disabled"
    data-location-editor=""
    @keydown="onKeydown"
    @focusout="onFocusout"
  >
    <label class="yayaw-location-field" :for="addressId">
      <span>{{ geocode ? label("search") : label("address") }}</span>
      <span class="yayaw-location-search">
        <Search :size="14" aria-hidden="true" />
        <input
          :id="addressId"
          class="yayaw-input"
          autocomplete="off"
          data-form-focus
          :autofocus="autofocus"
          :aria-invalid="invalid || Boolean(error) ? 'true' : undefined"
          :aria-describedby="describedBy"
          :placeholder="label('coordinatesHint')"
          :value="draft.address"
          @input="onAddress"
          @keydown="onAddressKeydown"
        />
      </span>
    </label>
    <ul v-if="search.results.length" ref="suggestions" class="yayaw-location-suggestions" :aria-label="label('suggestions')" data-location-suggestions="">
      <li v-for="suggestion in search.results" :key="`${suggestion.lat},${suggestion.lng},${suggestion.label}`">
        <button type="button" class="yayaw-location-suggestion" @click="choose(suggestion)" @keydown="onSuggestionKeydown">
          <MapPin :size="14" aria-hidden="true" />
          <span>
            <span class="yayaw-location-suggestion-label">{{ suggestion.label }}</span>
            <span v-if="suggestion.address" class="yayaw-location-suggestion-address">{{ suggestion.address }}</span>
          </span>
        </button>
      </li>
    </ul>
    <output v-if="statusText" class="yayaw-location-status" aria-live="polite">
      <LoaderCircle v-if="search.status === 'searching'" :size="12" class="yayaw-spin" aria-hidden="true" />
      {{ statusText }}
    </output>
    <label class="yayaw-location-field" :for="`${id}-label`">
      <span>{{ label("label") }}</span>
      <input :id="`${id}-label`" class="yayaw-input" :value="draft.label" @input="apply({ ...draft, label: ($event.target as HTMLInputElement).value })" />
    </label>
    <div class="yayaw-location-coordinates">
      <label class="yayaw-location-field" :for="`${id}-lat`">
        <span>{{ label("latitude") }}</span>
        <input :id="`${id}-lat`" class="yayaw-input" inputmode="decimal" :aria-invalid="error ? 'true' : undefined" :value="draft.lat" @input="apply({ ...locationDraftFrom(draft), lat: ($event.target as HTMLInputElement).value })" />
      </label>
      <label class="yayaw-location-field" :for="`${id}-lng`">
        <span>{{ label("longitude") }}</span>
        <input :id="`${id}-lng`" class="yayaw-input" inputmode="decimal" :aria-invalid="error ? 'true' : undefined" :value="draft.lng" @input="apply({ ...locationDraftFrom(draft), lng: ($event.target as HTMLInputElement).value })" />
      </label>
    </div>
    <p v-if="error" class="yayaw-location-error" role="alert">{{ error }}</p>
    <div class="yayaw-location-actions">
      <button type="button" class="yayaw-button yayaw-button-ghost" @click="apply({ label: '', address: '', lat: '', lng: '' })">{{ label("clear") }}</button>
      <template v-if="actions">
        <button type="button" class="yayaw-button yayaw-button-outline" @click="emit('cancel')">{{ label("cancel") }}</button>
        <button type="button" class="yayaw-button" @click="done">{{ label("done") }}</button>
      </template>
    </div>
  </fieldset>
  </Teleport>
</template>
