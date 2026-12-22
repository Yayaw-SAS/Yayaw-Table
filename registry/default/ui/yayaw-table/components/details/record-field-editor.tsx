"use client";

import { useStore } from "@tanstack/react-form";
import { type KeyboardEvent, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { inPlacePatch } from "../../utils/form-experience";
import {
  type DetailField,
  type DetailLabels,
  type DetailRecord,
  detailFieldName,
} from "../../utils/record-details";
import { FormBuilder } from "../forms/form-builder";
import { useFormCatalogue } from "../forms/hooks/use-form-catalogue";
import type { FieldValues } from "../forms/types";
import type { DetailFieldEditorDone } from "./record-details";

interface SaveAnswer {
  success?: boolean;
  error?: string;
}

const failed = (answer: unknown): string | undefined => {
  if (answer && typeof answer === "object" && "success" in answer) {
    const result = answer as SaveAnswer;
    if (result.success === false) {
      return result.error ?? "";
    }
  }
  return;
};

/**
 * One value of a record edited where it is shown: the field's own form
 * control, saved alone (with what its control or its choice set beside it),
 * with a toast to undo.
 */
export function RecordFieldEditor({
  field,
  row,
  formType,
  tableId,
  tableType,
  labels,
  done,
  onSaved,
}: {
  field: DetailField;
  row: DetailRecord;
  formType: string;
  tableId: string;
  tableType: string;
  labels: DetailLabels;
  done: DetailFieldEditorDone;
  /** Runs after a saved patch, and after its undo. */
  onSaved: (patch: FieldValues) => unknown;
}) {
  const name = detailFieldName(field);
  const builder = useFormCatalogue<FieldValues>({
    enabled: true,
    formType,
    initialData: row as FieldValues,
    mode: "update",
    tableId,
    tableType,
  });
  const values = useStore(builder.form.store, (state) => state.values);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();
  const formField = builder.fields.find((item) => String(item.name) === name);
  const start = (builder.form.options.defaultValues ?? {}) as FieldValues;
  const save = async () => {
    if (saving || !formField) {
      return;
    }
    setSaving(true);
    setError(undefined);
    try {
      const changes: FieldValues = await inPlacePatch({
        context: builder.context,
        field: formField as never,
        name,
        start,
        values,
      });
      if (!Object.keys(changes).length) {
        done(false);
        return;
      }
      const errors =
        (await builder.validateValues({ ...values, ...changes })) ?? {};
      const own = Object.entries(errors).find(
        ([path]) => (path.split(".")[0] ?? path) in changes
      );
      if (own) {
        builder.form.setFieldMeta(name as never, (meta) => ({
          ...meta,
          isTouched: true,
          isBlurred: true,
          errorMap: { ...meta.errorMap, onSubmit: own[1] },
        }));
        setError(own[1]);
        return;
      }
      const answer = await builder.savePatch(changes);
      const refusal = failed(answer);
      if (refusal !== undefined) {
        setError(refusal || labels.fieldSaveError);
        return;
      }
      const before = Object.fromEntries(
        Object.keys(changes).map((key) => [key, start[key] ?? null])
      );
      const label = labels.fieldSaved.replaceAll("{field}", field.label);
      toast.success(label, {
        action: {
          label: labels.cancel,
          onClick: async () => {
            const undone = await builder.savePatch(before);
            if (failed(undone) === undefined) {
              await onSaved(before);
            } else {
              toast.error(labels.undoError);
            }
          },
        },
        duration: 6000,
      });
      done(true);
      await onSaved(changes);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : labels.fieldSaveError);
    } finally {
      setSaving(false);
    }
  };
  const cancel = () => {
    builder.form.reset();
    done(false);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      // A list open inside the control closes first; otherwise the edit ends, not the surface.
      if (event.defaultPrevented) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      cancel();
      return;
    }
    if (event.key !== "Enter" || event.shiftKey || event.altKey) {
      return;
    }
    const target = event.target as HTMLElement;
    const multiline = target.tagName === "TEXTAREA";
    const inList =
      target.getAttribute("role") === "combobox" &&
      target.getAttribute("aria-expanded") === "true";
    const command = event.metaKey || event.ctrlKey;
    if ((multiline || inList || target.tagName === "BUTTON") && !command) {
      return;
    }
    event.preventDefault();
    save();
  };
  const missing = !(builder.loadingInitial || formField);
  useEffect(() => {
    if (missing) {
      done(false);
    }
  }, [missing, done]);
  const ready = !builder.loadingInitial && Boolean(formField);
  useEffect(() => {
    if (!ready) {
      return;
    }
    // After the surface's own focus handling (the clicked button just left the page).
    const timer = setTimeout(() => {
      [...document.querySelectorAll<HTMLElement>("[data-field-editor]")]
        .find((item) => item.dataset.fieldEditor === name)
        ?.querySelector<HTMLElement>(
          'input:not([type="hidden"]), textarea, [role="combobox"], [role="radio"], button'
        )
        ?.focus();
    }, 30);
    return () => clearTimeout(timer);
  }, [ready, name]);
  if (builder.loadingInitial) {
    return <output className="yayaw-detail-field-editor">…</output>;
  }
  if (!formField) {
    return null;
  }
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: Enter and Escape of the controls inside save or cancel the edit.
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: same keyboard handling, delegated from the controls inside.
    <div
      className="yayaw-detail-field-editor"
      data-field-editor={name}
      onKeyDown={onKeyDown}
    >
      <FormBuilder
        asFieldset
        context={builder.context}
        disabled={saving}
        experience={{ validateOn: "submit", sectionNav: false }}
        // What the choice prefills is saved with it (`inPlacePatch`).
        fields={[{ ...formField, afterChange: undefined }]}
        form={builder.form}
        isSubmitting={saving}
        showFormErrors={false}
        submitText={null}
      />
      {error ? (
        <p className="yayaw-detail-field-error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="yayaw-detail-field-actions">
        <span className="yayaw-detail-field-hint">{labels.fieldEditHint}</span>
        <span className="yayaw-detail-field-buttons">
          <Button
            disabled={saving}
            onClick={cancel}
            size="sm"
            type="button"
            variant="ghost"
          >
            {labels.cancel}
          </Button>
          <Button disabled={saving} onClick={save} size="sm" type="button">
            {labels.save}
          </Button>
        </span>
      </div>
    </div>
  );
}

/** Whether the table's form edits a record field (present, not read only nor computed). */
export function formEditsField(
  fields: readonly {
    name: unknown;
    readOnly?: boolean;
    compute?: unknown;
    disabled?: unknown;
    hidden?: unknown;
  }[],
  field: DetailField
): boolean {
  const name = detailFieldName(field);
  const formField = fields.find((item) => String(item.name) === name);
  return Boolean(
    formField &&
      !formField.readOnly &&
      !formField.compute &&
      formField.disabled !== true &&
      formField.hidden !== true
  );
}
