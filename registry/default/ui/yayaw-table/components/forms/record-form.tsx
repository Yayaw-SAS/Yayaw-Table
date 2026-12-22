"use client";

import { QueryClient, QueryClientContext } from "@tanstack/react-query";

/**
 * `RecordForm`: the record form's engine outside a table (a page, a card, a
 * stacked panel), with the same fields, rules, validation, sections, footer,
 * discard guard, draft and save modes as the table's form, without
 * rebuilding a table context. `CreateRecordPanel` uses it for creation from
 * a search (`field.create` with `mode: "form"`), stacked above its form.
 */

import { useStore } from "@tanstack/react-form";
import { ArrowLeft } from "lucide-react";
import {
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  defaultTranslations,
  TableProvider,
  useOptionalTranslations,
} from "../../providers/table-provider";
import type { DataTableTranslations } from "../../types/translations";
import {
  classifySaveOutcome,
  createPrefill,
  type FormSaveOutcome,
} from "../../utils/form-experience";
import type { RecordPresentationConfig } from "../../utils/record-presentation";
import { RecordSurface, RecordSurfaceHeader } from "../records/record-surface";
import {
  CreatePanelContext,
  type CreatePanelRenderer,
} from "./fields/field-create";
import { FormBuilder } from "./form-builder";
import { useFormUx } from "./form-experience-view";
import {
  formSubmissionValues,
  initialFormValues,
  validateForm,
  withFormRules,
} from "./form-runtime";
import {
  DiscardConfirm,
  FormFooter,
  FormSessionBanners,
  useFormSession,
} from "./form-session";
import { useFormBuilder } from "./hooks/use-form-builder";
import type {
  FieldValues,
  FormConfig,
  FormConfigContext,
  FormSelectOption,
} from "./types";

/** What `RecordForm.onSubmit` may answer, as table actions do. */
export type RecordFormResult =
  | {
      success: boolean;
      data?: unknown;
      error?: string;
      fieldErrors?: unknown;
      uncertain?: boolean;
    }
  | undefined;

export interface RecordFormProps {
  /** The form, or a function building it from the values being edited, as in a table. */
  config: FormConfig | ((context: FormConfigContext) => FormConfig);
  mode?: "create" | "edit";
  /** The record being edited, or the values a new record starts from. */
  initialValues?: FieldValues;
  /** Save the values; `{ success: false, fieldErrors }` shows errors on fields, `{ uncertain: true }` locks. */
  onSubmit: (
    values: FieldValues,
    context: FormConfigContext
  ) => RecordFormResult | Promise<RecordFormResult>;
  /** Save a patch in automatic or immediate mode (edit forms). */
  onSavePatch?: (patch: FieldValues) => Promise<RecordFormResult>;
  onSaved?: (data: unknown, values: FieldValues) => void;
  onCancel?: () => void;
  title?: string;
  description?: string;
  /** `inline` (default) renders in place; `drawer` or `modal` stack a surface. */
  presentation?: RecordPresentationConfig;
  width?: string;
  locale?: string;
  translations?: DataTableTranslations;
  /** Extra context for field callbacks (`tableId`, `row`…). */
  context?: Partial<FormConfigContext>;
  /** Show these fields first, with "All fields" for the rest. */
  quickFields?: string[];
  /** Drawn inside a surface that is already there (record details). */
  embedded?: boolean;
  /** Content under the header (a back link). */
  header?: ReactNode;
  /** The app's query client, when the form is drawn outside a table. */
  queryClient?: QueryClient;
}

const recordFormId = (config: RecordFormProps["config"]) =>
  typeof config === "function" ? "record" : config.id;

/** The record form outside a table. */
export function RecordForm(props: RecordFormProps) {
  const provided = useOptionalTranslations();
  // Outside a table, the app's client (or a private one) serves the lookups.
  const surrounding = useContext(QueryClientContext);
  const [ownClient] = useState(
    () => props.queryClient ?? surrounding ?? new QueryClient()
  );
  if (provided) {
    return <RecordFormSurface {...props} />;
  }
  return (
    <TableProvider
      locale={props.locale ?? "en"}
      queryClient={props.queryClient ?? ownClient}
      tableId={`record-form-${recordFormId(props.config)}`}
      translations={props.translations ?? defaultTranslations}
    >
      <RecordFormSurface {...props} />
    </TableProvider>
  );
}

function RecordFormSurface(props: RecordFormProps) {
  const ux = useFormUx();
  const [open, setOpen] = useState(true);
  const close = useCallback(() => {
    setOpen(false);
    props.onCancel?.();
  }, [props.onCancel]);
  if (!open) {
    return null;
  }
  const presentation = props.presentation ?? "inline";
  const title =
    props.title ?? ux(props.mode === "edit" ? "formUx.save" : "formUx.create");
  return (
    <RecordSurface
      embedded={props.embedded}
      onClose={close}
      presentation={presentation}
      title={title}
      width={props.width}
    >
      <CreatePanelContext value={CreateRecordPanel}>
        <RecordFormBody {...props} onClose={close} title={title} />
      </CreatePanelContext>
    </RecordSurface>
  );
}

function RecordFormBody({
  config: declared,
  mode = "create",
  initialValues,
  onSubmit,
  onSavePatch,
  onSaved,
  title,
  description,
  context: extraContext,
  quickFields,
  header,
  embedded,
  onClose,
}: RecordFormProps & { onClose: () => void; title: string }) {
  const ux = useFormUx();
  const provided = useOptionalTranslations();
  const contentRef = useRef<HTMLDivElement>(null);
  const [showAll, setShowAll] = useState(!quickFields?.length);
  const [busy, setBusy] = useState(false);
  const formId = recordFormId(declared);
  const [current, setCurrent] = useState<FieldValues>(initialValues ?? {});
  const context = useMemo<FormConfigContext>(
    () => ({
      formType: formId,
      tableId: formId,
      tableType: formId,
      mode,
      row: mode === "edit" ? initialValues : undefined,
      initialData: initialValues,
      locale: provided?.locale,
      translations: provided?.translations,
      ...extraContext,
    }),
    [formId, mode, initialValues, extraContext, provided]
  );
  const config = useMemo<FormConfig>(
    () =>
      typeof declared === "function"
        ? declared({ ...context, values: current })
        : declared,
    [declared, context, current]
  );
  const shownConfig = useMemo<FormConfig>(
    () =>
      showAll || !quickFields?.length
        ? config
        : {
            ...config,
            fields: config.fields.filter((field) =>
              quickFields.includes(String(field.name))
            ),
          },
    [config, quickFields, showAll]
  );
  const sessionRef = useRef<ReturnType<typeof useFormSession> | null>(null);
  const builder = useFormBuilder({
    config: shownConfig,
    context,
    initialData: initialValues,
    formOptions: {
      onSubmit: async (values) => {
        setBusy(true);
        let outcome: FormSaveOutcome;
        const submitted = formSubmissionValues(
          shownConfig,
          values,
          initialFormValues(shownConfig, initialValues, context),
          context
        );
        try {
          const payload = shownConfig.transform
            ? await shownConfig.transform(submitted, context)
            : submitted;
          const result = await onSubmit(payload, context);
          outcome = classifySaveOutcome({
            result: result ?? { success: true },
          });
        } catch (error) {
          outcome = classifySaveOutcome({ error });
        } finally {
          setBusy(false);
        }
        const session = sessionRef.current;
        if (outcome.kind === "uncertain") {
          session?.setUncertain(outcome.error);
          return;
        }
        if (outcome.kind === "rejected") {
          builder.form.setErrorMap({
            onServer: {
              form: outcome.error,
              fields: outcome.fieldErrors,
            },
          } as never);
          return;
        }
        session?.clearDraft();
        onSaved?.(outcome.data, values);
        if (mode === "create" && session?.createAnother) {
          builder.form.reset();
          return;
        }
        if (mode === "create") {
          onClose();
        } else {
          builder.form.reset(values);
        }
      },
    },
  });
  const edited = useStore(builder.form.store, (state) => state.values);
  useEffect(() => setCurrent(edited), [edited]);
  const session = useFormSession({
    form: builder.form,
    fields: builder.fields,
    mode,
    options: config,
    open: true,
    busy,
    onClose,
    draftKey: undefined,
    savePatch:
      mode === "edit" && onSavePatch
        ? async (patch) => await onSavePatch(patch)
        : undefined,
    validate: async (values) =>
      (
        await validateForm(
          shownConfig,
          values,
          withFormRules(shownConfig, { ...context, values })
        )
      ).errors,
  });
  sessionRef.current = session;
  const submit = useCallback(async () => {
    if (!session.lastStep) {
      await session.nextStep();
      return;
    }
    if (!(busy || session.footer.primaryDisabled)) {
      await builder.form.handleSubmit();
    }
  }, [busy, builder.form, session]);
  useEffect(() => {
    const element = contentRef.current;
    if (!element) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.key !== "Enter" ||
        !(event.metaKey || event.ctrlKey) ||
        event.altKey ||
        event.shiftKey ||
        event.defaultPrevented ||
        event.isComposing
      ) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) {
        submit();
      }
    };
    element.addEventListener("keydown", onKeyDown);
    return () => element.removeEventListener("keydown", onKeyDown);
  }, [submit]);
  const disabled = busy || session.uncertain !== undefined;
  // Inside a surface that was already open, the form takes the focus itself.
  useEffect(() => {
    if (embedded) {
      contentRef.current
        ?.querySelector<HTMLElement>(
          '.yayaw-record-body input:not([type="hidden"]), .yayaw-record-body textarea, .yayaw-record-body [role="combobox"]'
        )
        ?.focus();
    }
  }, [embedded]);
  return (
    <div
      className="yayaw-record-content"
      data-record-form={config.id}
      ref={contentRef}
    >
      <RecordSurfaceHeader
        busy={busy}
        closeLabel={ux("formUx.close")}
        description={description ?? config.description}
        onClose={session.requestClose}
        title={title}
      >
        {header}
      </RecordSurfaceHeader>
      <div className="yayaw-record-body">
        <DiscardConfirm session={session} />
        <FormSessionBanners locale={provided?.locale} session={session} />
        <fieldset disabled={disabled}>
          <FormBuilder
            blocks={builder.blocks}
            context={builder.context}
            disabled={disabled}
            experience={session.experience}
            fields={builder.fields}
            form={builder.form}
            isSubmitting={busy}
            markChanges={mode === "edit"}
            onStepsChange={session.setSteps}
            sections={builder.sections}
            step={session.step}
            submitText={null}
          />
        </fieldset>
        {quickFields?.length ? (
          <button
            aria-expanded={showAll}
            className="yayaw-fx-button"
            data-all-fields=""
            onClick={() => setShowAll((value) => !value)}
            type="button"
          >
            {ux(showAll ? "formUx.quickFields" : "formUx.allFields")}
          </button>
        ) : null}
      </div>
      <FormFooter
        allowCreateAnother={session.experience.createAnother}
        cancelLabel={config.cancelLabel}
        disabled={disabled}
        mode={mode}
        onSubmit={submit}
        session={session}
        submitLabel={config.submitLabel}
      />
    </div>
  );
}

/**
 * The stacked creation form of `field.create` (`mode: "form"`): offset above
 * its form, titled after the field, prefilled with the typed text, quick
 * fields first, a named way back; the new option is selected on save.
 */
export const CreateRecordPanel: CreatePanelRenderer = ({
  field,
  label,
  context,
  onDone,
}) => (
  <CreateRecordPanelView
    context={context}
    field={field}
    label={label}
    onDone={onDone}
  />
);

function CreateRecordPanelView({
  field,
  label,
  context,
  onDone,
}: Parameters<CreatePanelRenderer>[0]) {
  const ux = useFormUx();
  const provided = useOptionalTranslations();
  const backId = useId();
  const create = field.create ?? {};
  const titleField = create.titleField ?? "name";
  const config = useMemo<FormConfig>(() => {
    const catalogue =
      create.formType &&
      provided?.getFormConfig?.(create.formType, {
        ...context,
        formType: create.formType,
        mode: "create",
        values: {},
      });
    return (
      catalogue || {
        id: `create-${String(field.name)}`,
        fields: [
          {
            name: titleField,
            label: create.itemLabel ?? field.label,
            type: "text",
            required: true,
          },
        ],
      }
    );
  }, [create.formType, create.itemLabel, context, field, provided, titleField]);
  const initialValues = useMemo(
    () => createPrefill(create, label, context),
    [create, label, context]
  );
  const itemLabel = create.itemLabel ?? field.label;
  return (
    <RecordForm
      config={config}
      context={{ ...context, formType: config.id, mode: "create" }}
      description={undefined}
      header={
        <button
          className="yayaw-fx-revert"
          data-create-back=""
          id={backId}
          onClick={() => onDone()}
          type="button"
        >
          <ArrowLeft aria-hidden="true" size={14} />{" "}
          {ux("formUx.backTo", { label: field.label })}
        </button>
      }
      initialValues={initialValues}
      mode="create"
      onCancel={() => onDone()}
      onSaved={(data) => onDone(data as FormSelectOption | undefined)}
      onSubmit={async (values, submitContext) => {
        const signal = new AbortController().signal;
        const option = await create.onCreate?.(
          {
            label: String(values[titleField] ?? label),
            values,
          },
          submitContext,
          signal
        );
        return option
          ? { success: true, data: option }
          : { success: false, error: ux("formUx.createDenied") };
      }}
      presentation="drawer"
      quickFields={create.quickFields}
      title={ux("formUx.createTitle", { label: itemLabel })}
    />
  );
}
