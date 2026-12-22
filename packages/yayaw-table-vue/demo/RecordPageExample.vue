<script setup lang="ts">
// A record on its own page: values edit in place without a table around them.
import { ref } from "vue";
import { Toaster } from "vue-sonner";
import { RecordDetails } from "../src";
import type { DetailRecord } from "../src/record-details";
import type { TableRecord } from "../src/types";
import { recordPageDetails, recordPageForm, recordPageRow, saveRecordPage } from "../../../examples/record-page";

const row = ref<DetailRecord>(recordPageRow);
const saved = (patch: TableRecord): void => { row.value = { ...row.value, ...patch }; };
</script>

<template>
  <main class="record-page-demo">
    <RecordDetails can-edit :config="recordPageDetails" :form="recordPageForm" locale="en" :row="row" :save-patch="saveRecordPage" @saved="saved">
      <template #detail-company="{ row: record, value }"><a :href="String(record.companyUrl)">{{ value }}</a></template>
    </RecordDetails>
    <Toaster />
  </main>
</template>

<style>
.record-page-demo { max-width: 48rem; margin: auto; padding: 2rem; font-family: Inter, ui-sans-serif, system-ui, sans-serif; }
</style>
