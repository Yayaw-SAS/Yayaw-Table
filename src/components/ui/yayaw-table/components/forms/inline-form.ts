import type { InlineEditCommitResult } from "../../hooks/use-inline-edit-runtime";
import { translationLookup } from "../../utils/field-kit";
import { inlineLabel } from "../../utils/inline-edit";
import {
  fieldIsDisabled,
  fieldIsHidden,
  validateForm,
  withFormRules,
} from "./form-runtime";
import type {
  AnyFieldDefinition,
  FormConfig,
  FormConfigContext,
} from "./types";

/** Options of the inline eligibility rule. */
export interface InlineFormFieldOptions {
  /**
   * The column brings its own inline editor (`inlineEdit.component`): a
   * custom, collection or picker field then edits in the cell too.
   */
  columnEditor?: boolean;
}

const FULL_FORM_FIELD_TYPES = ["collection", "custom", "tablePicker"];

/** Advanced pickers and collections use the full catalogue editor, unless the column brings its own. */
export function canEditInlineFormField(
  config: FormConfig | undefined,
  field: AnyFieldDefinition | undefined,
  context: FormConfigContext,
  options: InlineFormFieldOptions = {}
): boolean {
  if (!config) {
    return true;
  }
  const ruled = withFormRules(config, context);
  return Boolean(
    field &&
      !fieldIsHidden(field, ruled) &&
      !fieldIsDisabled(field, context) &&
      (options.columnEditor ||
        (!FULL_FORM_FIELD_TYPES.includes(field.type) &&
          // Select fields search the server in the inline editor; other searched fields keep the full form.
          (!field.searchOptions ||
            field.type === "select" ||
            field.type === "multiSelect") &&
          typeof field.options !== "function"))
  );
}

/** Apply field and root schemas once, including asynchronous refinements and transforms. */
export async function validateInlineFormValue(
  config: FormConfig | undefined,
  name: string,
  value: unknown,
  context: FormConfigContext,
  options: InlineFormFieldOptions = {}
): Promise<InlineEditCommitResult> {
  const field = config?.fields.find((candidate) => candidate.name === name);
  if (!canEditInlineFormField(config, field, context, options)) {
    return {
      success: false,
      errorMessage: inlineLabel(
        "inline.not_editable",
        context.locale,
        translationLookup(context.translations)
      ),
    };
  }
  if (!config) {
    return { success: true, committedValue: value };
  }
  const values = { ...context.values, [name]: value };
  const result = await validateForm(
    { ...config, fields: field ? [field] : [] },
    values,
    withFormRules(config, { ...context, values })
  );
  const errors = Object.values(result.errors);
  return errors.length
    ? { success: false, errorMessage: errors.join("; ") }
    : { success: true, committedValue: result.values[name] };
}
