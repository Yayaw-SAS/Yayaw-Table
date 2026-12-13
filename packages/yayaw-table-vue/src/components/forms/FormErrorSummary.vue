<script setup lang="ts">
import { computed, ref } from "vue";
import { formErrorSummary } from "../../form-experience";
import { useFormUx } from "../../composables/use-form-ux";

/** After a failed save: the form's message and a link to each faulty field. */
const props = defineProps<{
  errors: Record<string, string>;
  fields: { name: string; label: string }[];
}>();
const emit = defineEmits<{ select: [name: string] }>();
const { ux } = useFormUx();
const summary = computed(() => formErrorSummary(props.errors, props.fields));
const root = ref<HTMLElement>();
defineExpose({ focus: () => root.value?.focus() });
</script>

<template>
  <div
    v-if="summary.items.length || summary.formError"
    ref="root"
    class="yayaw-fx-summary"
    data-form-error-summary=""
    role="alert"
    tabindex="-1"
  >
    <p v-if="summary.formError">{{ summary.formError }}</p>
    <template v-if="summary.items.length">
      <p>{{ ux("formUx.errorSummary", { count: summary.items.length }) }}</p>
      <ul>
        <li v-for="item in summary.items" :key="item.path">
          <a :href="`#field-${item.name}`" @click.prevent="emit('select', item.name)">{{ item.label }}</a>{{ `: ${item.message}` }}
        </li>
      </ul>
    </template>
  </div>
</template>
