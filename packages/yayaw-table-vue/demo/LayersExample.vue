<script setup lang="ts">
import { ref } from "vue";
import { toast, Toaster } from "vue-sonner";
import "vue-sonner/style.css";
import { LAYER_CHOICES, layerLabels, layersLocale } from "../../../examples/layers";
import { useFieldEditor } from "../src/composables/use-field-editor";
import TableSelect from "../src/components/controls/TableSelect.vue";
import FormDialog from "../src/components/forms/FormDialog.vue";
import TableTooltip from "../src/components/toolbar/TableTooltip.vue";
import DateInput from "../src/field-kit/DateInput.vue";

/**
 * Layers: a list in a drawer in a modal, a date picker in that drawer, a
 * tooltip on a sticky footer and a toast above them (`?example=layers`,
 * `&locale=fr`). `e2e/layers.spec.ts` checks each one is on top and that
 * Escape closes one layer at a time.
 */
const locale = layersLocale(window.location.search);
const labels = layerLabels(locale);
const modal = ref(false);
const drawer = ref(false);
const choice = ref("");
const due = ref<unknown>("2027-03-15");
const choices = [{ value: "", label: labels.choose }, ...LAYER_CHOICES];
const spec = useFieldEditor({ type: "date" }, () => ({ surface: "form", locale }));
</script>

<template>
  <Toaster position="bottom-right" />
  <main class="layers-demo">
    <h1>{{ labels.title }}</h1>
    <button type="button" class="yayaw-button" data-layers-open-modal @click="modal = true">
      {{ labels.openModal }}
    </button>
    <FormDialog v-if="modal" :open="true" :title="labels.modal" presentation="modal" @close="modal = false">
      <div class="layers-demo-body" data-layers-modal>
        <h2>{{ labels.modal }}</h2>
        <button type="button" class="yayaw-button" data-layers-open-drawer @click="drawer = true">
          {{ labels.openDrawer }}
        </button>
        <button type="button" class="yayaw-button yayaw-button-outline" data-layers-toast @click="toast(labels.toast)">
          {{ labels.showToast }}
        </button>
        <FormDialog v-if="drawer" :open="true" :title="labels.drawer" presentation="drawer" @close="drawer = false">
          <div class="layers-demo-body" data-layers-drawer>
            <TableSelect v-model="choice" :label="labels.choice" :options="choices" data-layers-select />
            <label class="layers-demo-field" for="layers-due">
              {{ labels.due }}
              <DateInput id="layers-due" :spec="spec" :value="due" @change="due = $event" />
            </label>
            <output data-layers-value>{{ `${choice} ${String(due ?? "")}` }}</output>
          </div>
        </FormDialog>
      </div>
    </FormDialog>
    <footer class="layers-demo-footer" data-layers-footer>
      <TableTooltip :label="labels.tooltip">
        <button type="button" class="yayaw-button yayaw-button-ghost" data-layers-tooltip>{{ labels.help }}</button>
      </TableTooltip>
    </footer>
  </main>
</template>

<style>
body { margin: 0; font-family: Inter, ui-sans-serif, system-ui, sans-serif; }
.layers-demo { min-height: 150vh; padding: 24px; }
.layers-demo-body { display: grid; gap: 12px; padding: 16px; }
.layers-demo-field { display: grid; gap: 4px; font-size: 14px; }
.layers-demo-footer {
  position: sticky;
  bottom: 0;
  z-index: var(--z-sticky, 10);
  display: flex;
  justify-content: flex-end;
  border-top: 1px solid var(--yayaw-border);
  background: var(--yayaw-background);
  padding: 12px;
}
</style>
