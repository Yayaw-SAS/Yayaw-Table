<script setup lang="ts">
import { ChevronDown } from "lucide-vue-next";
import type { FormSectionsLayout } from "../../composables/use-form-sections";
import { fieldGridSpan, formDensityGap, sectionErrorCount } from "../../form-experience";
import DynamicField from "./DynamicField.vue";
import FormFieldFrame from "./FormFieldFrame.vue";
import FormSectionNav from "./FormSectionNav.vue";

/** The sections and fields of a record form: the only place either form draws them. */
defineProps<{ layout: FormSectionsLayout }>();
</script>

<template>
  <div
    :ref="(element) => { layout.root.value = (element as HTMLElement | null) ?? undefined; }"
    class="yayaw-fx-form"
    :data-density="layout.experience.value.density"
    :style="{ '--form-gap': formDensityGap(layout.experience.value.density) }"
  >
    <FormSectionNav
      v-if="layout.navMode.value !== 'none'"
      :mode="layout.navMode.value"
      :sections="layout.sections.value"
      :errors="Object.fromEntries(layout.sections.value.map((section) => [section.id, sectionErrorCount(section, layout.visibleErrors.value)]))"
      :active="layout.activeSection.value ?? layout.shownSection.value"
      @select="layout.selectSection"
    />
    <section
      v-for="(section, index) in layout.sections.value"
      :id="section.domId"
      :key="section.id"
      class="yayaw-form-section yayaw-fx-section"
      :hidden="layout.navMode.value === 'tabs' && section.id !== layout.shownSection.value"
    >
      <header v-if="section.title || section.description">
        <h3 v-if="section.title" class="yayaw-fx-section-title">
          <button
            v-if="section.collapsible"
            type="button"
            class="yayaw-fx-section-toggle"
            :aria-expanded="layout.sectionOpen(section, index)"
            :aria-controls="`${section.domId}-content`"
            @click="layout.toggleSection(section, index)"
          >
            <ChevronDown :size="16" aria-hidden="true" />
            {{ section.title }}
            <template v-if="sectionErrorCount(section, layout.visibleErrors.value)">
              <span aria-hidden="true" class="yayaw-fx-badge">{{ sectionErrorCount(section, layout.visibleErrors.value) }}</span>
              <span class="yayaw-sr-only">{{ layout.ux.value("formUx.sectionErrors", { count: sectionErrorCount(section, layout.visibleErrors.value) }) }}</span>
            </template>
          </button>
          <template v-else>{{ section.title }}</template>
        </h3>
        <p v-if="section.description" class="yayaw-fx-section-description">{{ section.description }}</p>
      </header>
      <div :id="`${section.domId}-content`" class="yayaw-fx-grid" :hidden="!layout.sectionOpen(section, index)">
        <FormFieldFrame
          v-for="name in section.fields"
          :key="name"
          :name="name"
          :label="layout.fieldFor(name).label"
          :span="fieldGridSpan(layout.fieldFor(name), section.columns)"
          :marker="layout.markers.value[name]"
          :changed="layout.fieldChanged(layout.fieldFor(name))"
          :hint="layout.hints.value[name]"
          :hint-id="`${layout.formId}-${name}-hint`"
          :note="layout.prefilled.value[name] ? layout.ux.value('formUx.prefilled', { label: layout.prefilled.value[name] }) : undefined"
          @revert="layout.revert(name)"
        >
          <DynamicField
            :field="layout.fieldFor(name)"
            :model-value="layout.values.value[name]"
            :context="layout.context()"
            :error="layout.errors.value[name]"
            :errors="layout.errors.value"
            :touched="layout.touched.value[name] || Boolean(layout.visibleErrors.value[name])"
            :described-extra="layout.hints.value[name] ? `${layout.formId}-${name}-hint` : undefined"
            :computed-value="layout.computedValues.value[name]"
            @update:model-value="layout.setFieldValue(name, $event)"
          />
        </FormFieldFrame>
      </div>
    </section>
  </div>
</template>
