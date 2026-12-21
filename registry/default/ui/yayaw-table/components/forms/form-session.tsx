"use client";

/**
 * The life of an open record form, shared by `CatalogueForm` and
 * `RecordForm`: changes and Revert, the footer (state, label per mode,
 * Cmd/Ctrl+Enter), the discard guard, the session draft, "Create another",
 * wizard steps, automatic or immediate saving, and the lock after an
 * uncertain save.
 */

import { useStore } from "@tanstack/react-form";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  changedFieldNames,
  clearFormDraft,
  createAutoSave,
  type FormExperienceOptions,
  type FormSaveOutcome,
  type FormSaveStatus,
  formFooterState,
  loadFormDraft,
  type ResolvedFormStep,
  resolveFormExperience,
  saveFormDraft,
  sessionDraftStorage,
  shouldConfirmDiscard,
  stepErrorPaths,
} from "../../utils/form-experience";
import { useFormUx } from "./form-experience-view";
import type { FormBuilderFormInstance } from "./hooks/use-form-builder";
import type { AnyFieldDefinition, FieldValues } from "./types";

export interface FormSessionOptions<TFieldValues extends FieldValues> {
  form: FormBuilderFormInstance<TFieldValues>;
  fields: AnyFieldDefinition<TFieldValues>[];
  mode: "create" | "edit";
  options: FormExperienceOptions;
  tableOptions?: FormExperienceOptions;
  /** Where the session draft is kept (no draft without one). */
  draftKey?: string;
  open: boolean;
  busy: boolean;
  onClose: () => void;
  /** Automatic and immediate saving of an edit form: save a patch. */
  savePatch?: (patch: Record<string, unknown>) => Promise<unknown>;
  /** Validate the values of some fields; errors by path. */
  validate?: (values: FieldValues) => Promise<Record<string, string>>;
}

export function useFormSession<TFieldValues extends FieldValues>({
  form,
  fields,
  mode,
  options,
  tableOptions,
  draftKey,
  open,
  busy,
  onClose,
  savePatch,
  validate,
}: FormSessionOptions<TFieldValues>) {
  const experience = resolveFormExperience(options, tableOptions);
  const values = useStore(form.store, (state) => state.values) as FieldValues;
  const defaults = (form.options.defaultValues ?? {}) as FieldValues;
  const names = fields.map((field) => String(field.name));
  const changed = changedFieldNames(values, defaults, names);
  const dirty = changed.length > 0;
  const [confirming, setConfirming] = useState(false);
  const [status, setStatus] = useState<FormSaveStatus>("idle");
  const [uncertain, setUncertain] = useState<string>();
  const [createAnother, setCreateAnother] = useState(false);
  const [steps, setSteps] = useState<ResolvedFormStep[]>([]);
  const [step, setStep] = useState(0);
  const [draftRestoredAt, setDraftRestoredAt] = useState<number>();
  const storage =
    experience.draft === "session" ? sessionDraftStorage() : undefined;
  const draftEnabled = Boolean(storage && draftKey && mode === "create");
  const autoMode =
    mode === "edit" && experience.saveMode !== "explicit" && savePatch;

  // Restore a session draft once per opening.
  const restored = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!(open && draftEnabled && draftKey) || restored.current === draftKey) {
      return;
    }
    restored.current = draftKey;
    const draft = loadFormDraft(storage, draftKey);
    if (!draft) {
      return;
    }
    for (const [name, value] of Object.entries(draft.values)) {
      form.setFieldValue(name as never, value as never);
    }
    setDraftRestoredAt(draft.savedAt);
  }, [open, draftEnabled, draftKey, storage, form]);
  useEffect(() => {
    if (!open) {
      restored.current = undefined;
      setConfirming(false);
      setStep(0);
      setUncertain(undefined);
      setStatus("idle");
    }
  }, [open]);
  // Keep the draft while typing.
  useEffect(() => {
    if (!(draftEnabled && draftKey && open)) {
      return;
    }
    const timer = setTimeout(() => {
      if (dirty) {
        saveFormDraft(storage, draftKey, values);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [draftEnabled, draftKey, open, dirty, storage, values]);

  const clearDraft = useCallback(() => {
    if (draftKey) {
      clearFormDraft(storage, draftKey);
    }
    setDraftRestoredAt(undefined);
  }, [draftKey, storage]);
  const discardDraft = useCallback(() => {
    clearDraft();
    form.reset();
  }, [clearDraft, form]);

  const requestClose = useCallback(() => {
    if (busy) {
      return;
    }
    if (
      !autoMode &&
      shouldConfirmDiscard({
        confirmDiscard: experience.confirmDiscard,
        dirty,
        submitting: busy,
      })
    ) {
      setConfirming(true);
      return;
    }
    onClose();
  }, [autoMode, busy, dirty, experience.confirmDiscard, onClose]);
  const discard = useCallback(() => {
    setConfirming(false);
    clearDraft();
    onClose();
  }, [clearDraft, onClose]);

  // Automatic and immediate saving (edit forms).
  const sent = useRef<FieldValues>(defaults);
  const latestValidate = useRef(validate);
  latestValidate.current = validate;
  const latestSave = useRef(savePatch);
  latestSave.current = savePatch;
  const auto = useMemo(
    () =>
      createAutoSave({
        delay:
          experience.saveMode === "immediate" ? 0 : experience.autoSaveDelay,
        save: async (patch) =>
          (await latestSave.current?.(patch)) ?? { success: true },
        onStatus: (next, outcome?: FormSaveOutcome) => {
          setStatus(next);
          if (outcome?.kind === "uncertain") {
            setUncertain(outcome.error);
          }
          if (
            outcome?.kind === "rejected" &&
            Object.keys(outcome.fieldErrors).length
          ) {
            form.setErrorMap({
              onServer: { fields: outcome.fieldErrors },
            } as never);
          }
        },
      }),
    [experience.saveMode, experience.autoSaveDelay, form]
  );
  useEffect(() => () => auto.cancel(), [auto]);
  useEffect(() => {
    if (!(autoMode && open)) {
      return;
    }
    const patchNames = changedFieldNames(values, sent.current, names);
    if (!patchNames.length) {
      return;
    }
    const patch = Object.fromEntries(
      patchNames.map((name) => [name, values[name]])
    );
    (async () => {
      const errors = (await latestValidate.current?.(values)) ?? {};
      if (
        patchNames.some((name) =>
          Object.keys(errors).some((path) => path.split(".")[0] === name)
        )
      ) {
        return;
      }
      sent.current = { ...sent.current, ...patch };
      auto.schedule(patch);
    })();
  });

  const nextStep = useCallback(async () => {
    const current = steps[step];
    if (!current) {
      return;
    }
    const errors =
      (await latestValidate.current?.(form.state.values as FieldValues)) ?? {};
    const failing = stepErrorPaths(current, errors);
    if (failing.length) {
      for (const name of current.fields) {
        form.setFieldMeta(name as never, (meta) => ({
          ...meta,
          isTouched: true,
          isBlurred: true,
          errorMap: {
            ...meta.errorMap,
            onSubmit: errors[name],
          },
        }));
      }
      return false;
    }
    setStep((value) => Math.min(value + 1, steps.length - 1));
    return true;
  }, [form, step, steps]);
  const previousStep = useCallback(
    () => setStep((value) => Math.max(0, value - 1)),
    []
  );
  const lastStep = steps.length === 0 || step >= steps.length - 1;

  const footer = formFooterState({
    mode,
    saveMode: autoMode ? experience.saveMode : "explicit",
    status: uncertain ? "uncertain" : status,
    changes: changed.length,
    requireChanges: experience.requireChanges,
    platform: typeof navigator === "undefined" ? undefined : navigator.platform,
  });

  return {
    experience,
    changed,
    dirty,
    footer,
    confirming,
    requestClose,
    keepEditing: () => setConfirming(false),
    discard,
    draftRestoredAt,
    discardDraft,
    clearDraft,
    status,
    setStatus,
    uncertain,
    setUncertain,
    unlock: () => {
      setUncertain(undefined);
      auto.unlock();
      setStatus("idle");
    },
    createAnother,
    setCreateAnother,
    steps,
    setSteps,
    step,
    setStep,
    nextStep,
    previousStep,
    lastStep,
    autoMode: Boolean(autoMode),
  };
}

export type FormSession = ReturnType<typeof useFormSession>;

/** The guard before closing with unsaved changes. */
export function DiscardConfirm({ session }: { session: FormSession }) {
  const ux = useFormUx();
  const keep = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (session.confirming) {
      keep.current?.focus();
    }
  }, [session.confirming]);
  if (!session.confirming) {
    return null;
  }
  return (
    <div
      aria-describedby="yayaw-discard-body"
      aria-labelledby="yayaw-discard-title"
      className="yayaw-fx-banner"
      data-discard-confirm=""
      data-tone="danger"
      role="alertdialog"
    >
      <div>
        <p id="yayaw-discard-title">
          <strong>{ux("formUx.discardTitle")}</strong>
        </p>
        <p id="yayaw-discard-body">{ux("formUx.discardBody")}</p>
      </div>
      <div className="yayaw-fx-actions">
        <button
          className="yayaw-fx-button"
          onClick={session.keepEditing}
          ref={keep}
          type="button"
        >
          {ux("formUx.keepEditing")}
        </button>
        <button
          className="yayaw-fx-button"
          data-variant="danger"
          onClick={session.discard}
          type="button"
        >
          {ux("formUx.discard")}
        </button>
      </div>
    </div>
  );
}

/** The restored draft and the uncertain save, above the fields. */
export function FormSessionBanners({
  session,
  onCheck,
  locale,
}: {
  session: FormSession;
  onCheck?: () => void;
  locale?: string;
}) {
  const ux = useFormUx();
  return (
    <>
      {session.draftRestoredAt ? (
        <div className="yayaw-fx-banner" data-draft-restored="">
          <output>
            {ux("formUx.draftRestored", {
              time: new Intl.DateTimeFormat(locale, {
                timeStyle: "short",
              }).format(session.draftRestoredAt),
            })}
          </output>
          <button
            className="yayaw-fx-button"
            onClick={session.discardDraft}
            type="button"
          >
            {ux("formUx.draftDiscard")}
          </button>
        </div>
      ) : null}
      {session.uncertain === undefined ? null : (
        <div
          className="yayaw-fx-banner"
          data-save-uncertain=""
          data-tone="danger"
          role="alert"
        >
          <div>
            <p>
              <strong>{ux("formUx.uncertainTitle")}</strong>
            </p>
            <p>{ux("formUx.uncertainBody")}</p>
          </div>
          <div className="yayaw-fx-actions">
            {onCheck ? (
              <button
                className="yayaw-fx-button"
                onClick={onCheck}
                type="button"
              >
                {ux("formUx.uncertainCheck")}
              </button>
            ) : null}
            <button
              className="yayaw-fx-button"
              onClick={session.unlock}
              type="button"
            >
              {ux("formUx.uncertainUnlock")}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

/** The footer: state, Create another, Cancel or Close, steps, and the main action with its shortcut. */
export function FormFooter({
  session,
  mode,
  disabled,
  submitLabel,
  cancelLabel,
  allowCreateAnother,
  onSubmit,
  extra,
}: {
  session: FormSession;
  mode: "create" | "edit";
  disabled: boolean;
  submitLabel?: string;
  cancelLabel?: string;
  allowCreateAnother: boolean;
  onSubmit: () => void;
  extra?: ReactNode;
}) {
  const ux = useFormUx();
  const { footer } = session;
  const showSteps = session.steps.length > 1;
  const primaryDisabled =
    disabled || footer.primaryDisabled || session.uncertain !== undefined;
  return (
    <footer className="yayaw-record-footer yayaw-fx-footer" data-form-footer="">
      <output
        aria-live="polite"
        className="yayaw-fx-footer-status"
        data-form-status={session.status}
      >
        {showSteps
          ? `${ux("formUx.stepOf", {
              current: session.step + 1,
              total: session.steps.length,
            })} · `
          : ""}
        {ux(footer.status, footer.statusParams)}
      </output>
      {extra}
      {allowCreateAnother && mode === "create" && session.lastStep ? (
        <label title={ux("formUx.createAnotherHint")}>
          <input
            checked={session.createAnother}
            data-create-another=""
            onChange={(event) => session.setCreateAnother(event.target.checked)}
            type="checkbox"
          />
          {ux("formUx.createAnother")}
        </label>
      ) : null}
      <button
        className="yayaw-fx-button"
        disabled={disabled && !session.autoMode}
        onClick={
          // An explicit Cancel is a deliberate discard; Escape, the close
          // button and outside clicks go through the discard guard.
          footer.showPrimary && !session.autoMode
            ? session.discard
            : session.requestClose
        }
        type="button"
      >
        {footer.showPrimary && !session.autoMode
          ? (cancelLabel ?? ux("formUx.cancel"))
          : ux("formUx.close")}
      </button>
      {showSteps && session.step > 0 ? (
        <button
          className="yayaw-fx-button"
          onClick={session.previousStep}
          type="button"
        >
          {ux("formUx.previous")}
        </button>
      ) : null}
      {showSteps && !session.lastStep ? (
        <button
          className="yayaw-fx-button"
          data-variant="primary"
          disabled={disabled}
          onClick={session.nextStep}
          type="button"
        >
          {ux("formUx.next")}
        </button>
      ) : null}
      {footer.showPrimary && !session.autoMode && session.lastStep ? (
        <button
          aria-keyshortcuts={footer.shortcutAria}
          className="yayaw-fx-button"
          data-form-submit=""
          data-shortcut={footer.shortcut}
          data-variant="primary"
          disabled={primaryDisabled}
          onClick={onSubmit}
          type="button"
        >
          {submitLabel ?? ux(footer.primary)}
        </button>
      ) : null}
    </footer>
  );
}
