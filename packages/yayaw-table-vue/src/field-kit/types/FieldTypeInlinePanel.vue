<script setup lang="ts">
import { PopoverAnchor, PopoverContent, PopoverPortal, PopoverRoot } from "reka-ui";
import { useId, useTemplateRef } from "vue";
import { useLayerTarget, useLayerZIndex } from "../../composables/use-layer";
import type {
  FieldKitEditorId,
  FieldTypeOptions,
} from "../../field-types/registry";
import FieldTypeEditor from "./FieldTypeEditor.vue";
import { provideFieldTypeLanguage, useFieldTypeLabel } from "./use-field-type";

/**
 * Inline editing of a field type: the cell keeps its size and shows its
 * value; the kit's editor opens in a panel anchored to the cell. Enter
 * (⌘/Ctrl + Enter in multi-line editors), Done or a click outside saves,
 * Escape or Cancel keeps the value; errors stay in the panel with what was
 * typed. The React `FieldTypeInlineCell`.
 */
const props = defineProps<{
  editor: FieldKitEditorId;
  value: unknown;
  label: string;
  options?: FieldTypeOptions;
  choices?: readonly unknown[];
  multiple?: boolean;
  row?: Readonly<Record<string, unknown>>;
  error?: string;
  pending?: boolean;
  locale?: string;
  translations?: Readonly<Record<string, unknown>>;
}>();
const emit = defineEmits<{
  change: [value: unknown];
  commit: [];
  cancel: [];
}>();
provideFieldTypeLanguage(() => ({
  locale: props.locale,
  translations: props.translations,
}));
const t = useFieldTypeLabel();
const layerTarget = useLayerTarget();
const zIndex = useLayerZIndex("popover");
const errorId = `yayaw-type-cell-${useId()}-error`;
const body = useTemplateRef<HTMLElement>("body");
/**
 * Saves unless a part still holds text that does not read as a value
 * (an amount out of bounds, a day that does not exist): that text stays
 * in the panel, focused, instead of being dropped.
 */
const commit = (): void => {
  const typing = body.value?.querySelector('[data-slot="field-type-part-error"]');
  if (typing) {
    body.value?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    return;
  }
  emit("commit");
};
const MULTILINE = new Set<FieldKitEditorId>([
  "richText",
  "templateText",
  "pastedList",
  "keyValue",
]);
/** A click outside saves; one in a list or calendar opened from the panel does not. */
const onOutside = (event: Event): void => {
  event.preventDefault();
  const detail = (event as CustomEvent<{ originalEvent?: Event }>).detail;
  const target = (detail?.originalEvent?.target ?? event.target) as
    | Element
    | null;
  if (target?.closest?.("[data-reka-popper-content-wrapper]")) {
    return;
  }
  commit();
};
const onKeydown = (event: KeyboardEvent): void => {
  if (event.key !== "Enter" || event.defaultPrevented) {
    return;
  }
  const target = event.target as HTMLElement;
  const modifier = event.metaKey || event.ctrlKey;
  const multiline =
    MULTILINE.has(props.editor) ||
    target.tagName === "TEXTAREA" ||
    target.isContentEditable;
  if ((multiline || target.tagName === "BUTTON") && !modifier) {
    return;
  }
  event.preventDefault();
  commit();
};
</script>

<template>
  <PopoverRoot :open="true">
    <PopoverAnchor as-child>
      <span class="yayaw-field-type-cell" :data-field-type-cell="editor"><slot /></span>
    </PopoverAnchor>
    <PopoverPortal :to="layerTarget">
      <PopoverContent
        class="yayaw-form-popover yayaw-field-type-panel"
        :style="{ zIndex }"
        align="start"
        :side-offset="4"
        :collision-padding="8"
        @escape-key-down.prevent="emit('cancel')"
        @interact-outside="onOutside"
      >
        <div ref="body" class="yayaw-field-type" :data-field-type-panel="editor" @keydown="onKeydown">
          <p class="yayaw-field-type-panel-title">{{ label }}</p>
          <FieldTypeEditor
            :editor="editor"
            :value="value"
            :options="options"
            surface="inline"
            :label="label"
            :described-by="error ? errorId : undefined"
            :invalid="Boolean(error)"
            :disabled="pending"
            :row="row"
            :values="row"
            :choices="choices"
            :multiple="multiple"
            :locale="locale"
            :translations="translations"
            @change="emit('change', $event)"
          />
          <p v-if="error" :id="errorId" class="yayaw-field-error" role="alert">{{ error }}</p>
          <div class="yayaw-field-type-panel-footer">
            <span class="yayaw-help">{{ t("types.editHint") }}</span>
            <span class="yayaw-field-type-row">
              <button type="button" class="yayaw-button yayaw-button-ghost" @click="emit('cancel')">{{ t("types.cancel") }}</button>
              <button type="button" class="yayaw-button" data-field-type-save="" :disabled="pending" @click="commit">{{ t("types.done") }}</button>
            </span>
          </div>
        </div>
      </PopoverContent>
    </PopoverPortal>
  </PopoverRoot>
</template>
