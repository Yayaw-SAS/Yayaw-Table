<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useId } from "vue";
import {
  describedByIds,
  type FieldTypeEditorBaseProps,
  useFieldTypeLabel,
} from "./use-field-type";

/**
 * A link that fills other fields: once a valid link is entered, the host's
 * `infer` hook reads it and the empty fields it names are filled (all of
 * them with `overwrite`), with an Undo. The React `InferUrlEditor`.
 */
const props = defineProps<FieldTypeEditorBaseProps>();
const emit = defineEmits<{ change: [value: unknown] }>();
const t = useFieldTypeLabel();
const statusId = `yayaw-infer-${useId()}`;
const HTTP_LINK = /^https?:\/\/\S+\.\S+/i;
type InferState =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "done"; previous: Record<string, unknown>; count: number }
  | { kind: "failed" };
const state = ref<InferState>({ kind: "idle" });
let request: AbortController | undefined;
let lastRead = "";
onBeforeUnmount(() => request?.abort());
const text = computed(() => (typeof props.value === "string" ? props.value : ""));
const apply = (inferred: Record<string, unknown>): Record<string, unknown> => {
  const values = props.values ?? {};
  const previous: Record<string, unknown> = {};
  for (const [name, next] of Object.entries(inferred)) {
    const current = values[name];
    const empty = current === null || current === undefined || current === "";
    if (next !== undefined && (empty || props.options?.overwrite)) {
      previous[name] = current;
      props.setFieldValue?.(name, next);
    }
  }
  return previous;
};
const infer = async (): Promise<void> => {
  const url = text.value.trim();
  const hook = props.options?.infer;
  if (!(hook && props.setFieldValue && HTTP_LINK.test(url)) || url === lastRead) {
    return;
  }
  lastRead = url;
  request?.abort();
  const controller = new AbortController();
  request = controller;
  state.value = { kind: "loading" };
  try {
    const inferred =
      (await hook(url, { signal: controller.signal, values: props.values ?? {} })) ?? {};
    if (controller.signal.aborted) {
      return;
    }
    const previous = apply(inferred);
    const count = Object.keys(previous).length;
    state.value = count ? { kind: "done", previous, count } : { kind: "failed" };
  } catch {
    if (!controller.signal.aborted) {
      state.value = { kind: "failed" };
    }
  }
};
const undo = (): void => {
  const current = state.value;
  if (current.kind !== "done") {
    return;
  }
  for (const [name, previous] of Object.entries(current.previous)) {
    props.setFieldValue?.(name, previous ?? null);
  }
  state.value = { kind: "idle" };
};
const doneText = computed(() => {
  const current = state.value;
  if (current.kind !== "done") {
    return "";
  }
  return current.count === 1
    ? t("types.inferredOne")
    : t("types.inferred", { count: current.count });
});
</script>

<template>
  <div class="yayaw-field-type" data-field-type="inferUrl" data-slot="field-type-editor">
    <input
      :id="id"
      type="url"
      inputmode="url"
      class="yayaw-input"
      placeholder="https://"
      :aria-label="label"
      :aria-describedby="describedByIds(describedBy, state.kind !== 'idle' && statusId)"
      :aria-invalid="invalid ? true : undefined"
      :aria-required="required ? true : undefined"
      :disabled="disabled"
      :value="text"
      @input="emit('change', ($event.target as HTMLInputElement).value || null)"
      @blur="infer"
      @keydown.enter="infer"
    />
    <p v-if="state.kind !== 'idle'" :id="statusId" class="yayaw-help yayaw-field-type-row" aria-live="polite" :data-infer-status="state.kind">
      <template v-if="state.kind === 'loading'">{{ t("types.inferring") }}</template>
      <template v-else-if="state.kind === 'failed'">{{ t("types.inferFailed") }}</template>
      <template v-else>
        {{ doneText }}
        <button type="button" class="yayaw-button yayaw-button-outline" @click="undo">{{ t("types.undo") }}</button>
      </template>
    </p>
  </div>
</template>
