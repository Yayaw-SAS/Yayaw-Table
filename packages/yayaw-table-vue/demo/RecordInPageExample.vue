<script setup lang="ts">
// The page shows the record's title and holds its actions.
import { ref } from "vue";
import { Toaster } from "vue-sonner";
import { RecordDetails } from "../src";
import type { DetailRecord } from "../src/record-details";
import type { TableRecord } from "../src/types";
import { recordInPageDetails, recordPageForm, recordPageRow, saveRecordPage } from "../../../examples/record-page";

const row = ref<DetailRecord>(recordPageRow);
const actions = ref<HTMLElement | null>(null);
const saved = (patch: TableRecord): void => { row.value = { ...row.value, ...patch }; };
</script>

<template>
  <main class="record-in-page-demo">
    <header><h1>{{ row.name }}</h1><div ref="actions" data-page-actions="" /></header>
    <RecordDetails can-edit :actions-target="actions" :config="recordInPageDetails" :form="recordPageForm" locale="en" :row="row" :save-patch="saveRecordPage" @saved="saved" />
    <Toaster />
  </main>
</template>

<style>
.record-in-page-demo { max-width: 72rem; margin: auto; padding: 2rem; font-family: Inter, ui-sans-serif, system-ui, sans-serif; }
.record-in-page-demo > header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 1rem; }
.record-in-page-demo h1 { margin: 0; font-size: 1.125rem; }
</style>
