<script setup lang="ts">
import { nextTick, ref, useId, watch } from "vue";
import type { FormSession } from "../../composables/use-form-session";
import { useFormUx } from "../../composables/use-form-ux";
import "../../form-experience.css";

/** The discard guard, the restored draft and the lock after an uncertain save. */
const props = defineProps<{ session: FormSession; onCheck?: () => void }>();
const { ux, locale } = useFormUx();
const id = useId();
const keep = ref<HTMLButtonElement>();
watch(
  () => props.session.confirming.value,
  async (open) => {
    if (!open) return;
    await nextTick();
    keep.value?.focus();
  }
);
const restoredTime = (at: number): string =>
  new Intl.DateTimeFormat(locale.value, { timeStyle: "short" }).format(at);
</script>

<template>
  <div
    v-if="session.confirming.value"
    class="yayaw-fx-banner"
    data-discard-confirm=""
    data-tone="danger"
    role="alertdialog"
    :aria-labelledby="`${id}-discard-title`"
    :aria-describedby="`${id}-discard-body`"
  >
    <div>
      <p :id="`${id}-discard-title`"><strong>{{ ux("formUx.discardTitle") }}</strong></p>
      <p :id="`${id}-discard-body`">{{ ux("formUx.discardBody") }}</p>
    </div>
    <div class="yayaw-fx-actions">
      <button ref="keep" type="button" class="yayaw-fx-button" @click="session.keepEditing">
        {{ ux("formUx.keepEditing") }}
      </button>
      <button type="button" class="yayaw-fx-button" data-variant="danger" @click="session.discard">
        {{ ux("formUx.discard") }}
      </button>
    </div>
  </div>
  <div v-if="session.draftRestoredAt.value" class="yayaw-fx-banner" data-draft-restored="">
    <output>{{ ux("formUx.draftRestored", { time: restoredTime(session.draftRestoredAt.value) }) }}</output>
    <button type="button" class="yayaw-fx-button" @click="session.discardDraft">
      {{ ux("formUx.draftDiscard") }}
    </button>
  </div>
  <div
    v-if="session.uncertain.value !== undefined"
    class="yayaw-fx-banner"
    data-save-uncertain=""
    data-tone="danger"
    role="alert"
  >
    <div>
      <p><strong>{{ ux("formUx.uncertainTitle") }}</strong></p>
      <p>{{ ux("formUx.uncertainBody") }}</p>
    </div>
    <div class="yayaw-fx-actions">
      <button v-if="onCheck" type="button" class="yayaw-fx-button" @click="onCheck">
        {{ ux("formUx.uncertainCheck") }}
      </button>
      <button type="button" class="yayaw-fx-button" @click="session.unlock">
        {{ ux("formUx.uncertainUnlock") }}
      </button>
    </div>
  </div>
</template>
