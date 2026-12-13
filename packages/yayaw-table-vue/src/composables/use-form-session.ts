/**
 * The life of an open record form, shared by `CatalogueForm` and
 * `RecordForm`: changes and Revert, the footer (state, label per mode,
 * Cmd/Ctrl+Enter), the discard guard, the session draft, "Create another",
 * wizard steps, automatic or immediate saving, and the lock after an
 * uncertain save. Same behavior as the React edition's `useFormSession`.
 */

import {
  type ComputedRef,
  computed,
  onBeforeUnmount,
  type Ref,
  ref,
  watch,
} from "vue";
import {
  changedFieldNames,
  clearFormDraft,
  createAutoSave,
  type FormExperienceOptions,
  type FormSaveOutcome,
  type FormSaveStatus,
  formFooterState,
  loadFormDraft,
  normalizeFieldErrors,
  type ResolvedFormStep,
  resolveFormExperience,
  saveFormDraft,
  sessionDraftStorage,
  shouldConfirmDiscard,
  stepErrorPaths,
} from "../form-experience";
import type { TableRecord } from "../types";

export interface FormSessionOptions {
  options: () => FormExperienceOptions;
  tableOptions?: () => FormExperienceOptions | undefined;
  mode: () => "create" | "edit";
  values: Ref<TableRecord>;
  initial: Ref<TableRecord>;
  names: () => string[];
  /** Where the session draft is kept (no draft without one). */
  draftKey: () => string | undefined;
  /** The form is open and not a bulk edit. */
  active: () => boolean;
  busy: () => boolean;
  close: () => void;
  /** Automatic and immediate saving of an edit form: save a patch. */
  savePatch?: () =>
    | ((patch: TableRecord) => Promise<unknown> | unknown)
    | undefined;
  /** Validate the values; errors by path. */
  validate: (values: TableRecord) => Promise<Record<string, string>>;
  /** Steps of the form (wizard), resolved from the shown fields. */
  steps: () => ResolvedFormStep[];
  /** Server field errors of an automatic save. */
  showErrors: (errors: Record<string, string>) => void;
  /** Restores draft values. */
  restore: (values: TableRecord) => void;
}

const DRAFT_SAVE_DELAY = 400;

export function useFormSession(options: FormSessionOptions) {
  const experience = computed(() =>
    resolveFormExperience(options.options(), options.tableOptions?.())
  );
  const changed = computed(() =>
    changedFieldNames(
      options.values.value,
      options.initial.value,
      options.names()
    )
  );
  const dirty = computed(() => changed.value.length > 0);
  const confirming = ref(false);
  const status = ref<FormSaveStatus>("idle");
  const uncertain = ref<string>();
  const createAnother = ref(false);
  const step = ref(0);
  const draftRestoredAt = ref<number>();
  const storage = computed(() =>
    experience.value.draft === "session" ? sessionDraftStorage() : undefined
  );
  const draftEnabled = computed(() =>
    Boolean(storage.value && options.draftKey() && options.mode() === "create")
  );
  const autoMode = computed(
    () =>
      options.mode() === "edit" &&
      experience.value.saveMode !== "explicit" &&
      Boolean(options.savePatch?.())
  );
  const steps: ComputedRef<ResolvedFormStep[]> = computed(() =>
    options.steps()
  );
  const lastStep = computed(
    () => steps.value.length === 0 || step.value >= steps.value.length - 1
  );

  const clearDraft = (): void => {
    const key = options.draftKey();
    if (key) {
      clearFormDraft(storage.value, key);
    }
    draftRestoredAt.value = undefined;
  };
  /** Restores a session draft once per opening. */
  const restoreDraft = (): void => {
    const key = options.draftKey();
    if (!(draftEnabled.value && key)) {
      return;
    }
    const draft = loadFormDraft(storage.value, key);
    if (!draft) {
      return;
    }
    options.restore(draft.values as TableRecord);
    draftRestoredAt.value = draft.savedAt;
  };
  const discardDraft = (): void => {
    clearDraft();
    options.restore({ ...options.initial.value });
  };
  let draftTimer: ReturnType<typeof setTimeout> | undefined;
  watch(
    () => options.values.value,
    (values) => {
      const key = options.draftKey();
      if (!(draftEnabled.value && key && options.active())) {
        return;
      }
      clearTimeout(draftTimer);
      draftTimer = setTimeout(() => {
        if (dirty.value) {
          saveFormDraft(storage.value, key, values);
        }
      }, DRAFT_SAVE_DELAY);
    },
    { deep: true }
  );

  const requestClose = (): void => {
    if (options.busy()) {
      return;
    }
    if (
      !autoMode.value &&
      shouldConfirmDiscard({
        confirmDiscard: experience.value.confirmDiscard,
        dirty: dirty.value,
        submitting: options.busy(),
      })
    ) {
      confirming.value = true;
      return;
    }
    options.close();
  };
  const discard = (): void => {
    confirming.value = false;
    clearDraft();
    options.close();
  };

  // Automatic and immediate saving (edit forms).
  let sent: TableRecord = {};
  const auto = computed(() =>
    createAutoSave({
      delay:
        experience.value.saveMode === "immediate"
          ? 0
          : experience.value.autoSaveDelay,
      save: async (patch) =>
        (await options.savePatch?.()?.(patch)) ?? { success: true },
      onStatus: (next: FormSaveStatus, outcome?: FormSaveOutcome) => {
        status.value = next;
        if (outcome?.kind === "uncertain") {
          uncertain.value = outcome.error;
        }
        if (outcome?.kind === "rejected") {
          options.showErrors(normalizeFieldErrors(outcome.fieldErrors));
        }
      },
    })
  );
  watch(auto, (_next, previous) => previous?.cancel());
  onBeforeUnmount(() => {
    auto.value.cancel();
    clearTimeout(draftTimer);
  });
  const resetSent = (): void => {
    sent = { ...options.initial.value };
  };
  watch(
    () => options.values.value,
    async (values) => {
      if (!(autoMode.value && options.active())) {
        return;
      }
      const names = changedFieldNames(values, sent, options.names());
      if (!names.length) {
        return;
      }
      const patch = Object.fromEntries(
        names.map((name) => [name, values[name]])
      );
      const errors = await options.validate(values);
      const failing = names.some((name) =>
        Object.keys(errors).some((path) => path.split(".")[0] === name)
      );
      if (failing) {
        return;
      }
      sent = { ...sent, ...patch };
      auto.value.schedule(patch);
    },
    { deep: true }
  );

  const nextStep = async (): Promise<boolean> => {
    const current = steps.value[step.value];
    if (!current) {
      return false;
    }
    const errors = await options.validate(options.values.value);
    const failing = stepErrorPaths(current, errors);
    if (failing.length) {
      options.showErrors(
        Object.fromEntries(failing.map((path) => [path, errors[path] ?? ""]))
      );
      return false;
    }
    step.value = Math.min(step.value + 1, steps.value.length - 1);
    return true;
  };
  const previousStep = (): void => {
    step.value = Math.max(0, step.value - 1);
  };

  const footer = computed(() =>
    formFooterState({
      mode: options.mode(),
      saveMode: autoMode.value ? experience.value.saveMode : "explicit",
      status: uncertain.value ? "uncertain" : status.value,
      changes: changed.value.length,
      requireChanges: experience.value.requireChanges,
      platform:
        typeof navigator === "undefined" ? undefined : navigator.platform,
    })
  );

  /** A new opening: no confirm, first step, no lock, then the draft. */
  const start = (): void => {
    confirming.value = false;
    step.value = 0;
    uncertain.value = undefined;
    status.value = "idle";
    draftRestoredAt.value = undefined;
    resetSent();
    restoreDraft();
  };

  return {
    experience,
    changed,
    dirty,
    footer,
    confirming,
    requestClose,
    keepEditing: () => {
      confirming.value = false;
    },
    discard,
    draftRestoredAt,
    discardDraft,
    clearDraft,
    status,
    uncertain,
    setUncertain: (message: string) => {
      uncertain.value = message;
    },
    unlock: () => {
      uncertain.value = undefined;
      auto.value.unlock();
      status.value = "idle";
    },
    createAnother,
    steps,
    step,
    nextStep,
    previousStep,
    lastStep,
    autoMode,
    start,
  };
}

export type FormSession = ReturnType<typeof useFormSession>;
