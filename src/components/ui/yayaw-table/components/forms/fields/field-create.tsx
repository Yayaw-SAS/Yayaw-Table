"use client";

import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";
import { toast } from "sonner";
import { persistedOption } from "../../../hooks/use-remote-option-search";
import { useTranslations } from "../../../providers/table-provider";
import { translationLookup } from "../../../utils/field-kit";
import {
  createPermission,
  createPrefill,
  type FieldCreateConfig,
  formUxLabel,
  hasExactOption,
  similarOptions,
} from "../../../utils/form-experience";
import type {
  AnyFieldDefinition,
  FormConfigContext,
  FormSelectOption,
} from "../types";

/**
 * Creation from the search of a select, multi-select, tag or linked-record
 * field (`field.create`), bound to its form. Filters and bulk editing never
 * provide it.
 */
export interface FieldCreateBinding {
  create: FieldCreateConfig<FormConfigContext>;
  context: FormConfigContext;
  /** The field's label, for the stacked panel's title and back button. */
  fieldLabel: string;
  /** Opens the stacked creation form; resolves with the new option, or nothing when cancelled. */
  openForm?: (label: string) => Promise<FormSelectOption | undefined>;
}

export const FieldCreateContext = createContext<FieldCreateBinding | undefined>(
  undefined
);

/** Renders the stacked creation form of a `field.create` with `mode: "form"`. */
export type CreatePanelRenderer = (props: {
  field: AnyFieldDefinition;
  label: string;
  context: FormConfigContext;
  onDone: (option?: FormSelectOption) => void;
}) => ReactNode;

export const CreatePanelContext = createContext<CreatePanelRenderer | undefined>(
  undefined
);

/** Asks the host for the new option: through the stacked form, or `create.onCreate` with the prefill. */
async function requestCreated(
  binding: FieldCreateBinding,
  text: string,
  signal: AbortSignal
): Promise<FormSelectOption | undefined> {
  const { create, context } = binding;
  if (create.mode === "form" && binding.openForm) {
    return await binding.openForm(text);
  }
  const created = await create.onCreate?.(
    { label: text, values: createPrefill(create, text, context) },
    context,
    signal
  );
  return created ?? undefined;
}

/** "Already exists?": the host's own lookup, debounced, or nothing. */
function useSimilarLookup(
  binding: FieldCreateBinding | undefined,
  text: string,
  open: boolean
): FormSelectOption[] | undefined {
  const [similar, setSimilar] = useState<FormSelectOption[]>([]);
  const findSimilar = binding?.create.findSimilar;
  const context = binding?.context;
  useEffect(() => {
    if (!(findSimilar && context && open && text)) {
      setSimilar([]);
      return;
    }
    const request = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const found = await findSimilar(text, context, request.signal);
        if (!request.signal.aborted) {
          setSimilar(found);
        }
      } catch {
        if (!request.signal.aborted) {
          setSimilar([]);
        }
      }
    }, SIMILAR_LOOKUP_DELAY);
    return () => {
      clearTimeout(timer);
      request.abort();
    };
  }, [findSimilar, context, open, text]);
  return findSimilar ? similar : undefined;
}

const SIMILAR_LOOKUP_DELAY = 250;

/**
 * Creation from a field's search (`field.create`): who may create, the
 * similar items, and the create action with its Undo toast.
 */
export function useFieldCreate({
  text,
  known,
  open,
  searching,
  busy,
  begin,
  finish,
  choose,
  unchoose,
}: {
  text: string;
  known: readonly FormSelectOption[];
  open: boolean;
  /** The server is still searching: creation waits, so Enter picks a result rather than a new record. */
  searching?: boolean;
  busy: boolean;
  /** Starts a request (busy state, cleared error). */
  begin: () => AbortController;
  /** Ends it, with the error when it failed. */
  finish: (request: AbortController, error?: string) => void;
  choose: (option: FormSelectOption) => void;
  unchoose: (option: FormSelectOption) => void;
}) {
  const binding = useContext(FieldCreateContext);
  const { locale = "en", translations } = useTranslations();
  const translate = translationLookup(translations);
  const permission = binding
    ? createPermission(binding.create, binding.context)
    : "none";
  const offered =
    text.length > 0 && !searching && !hasExactOption(text, known);
  const allowed = permission === "allowed" && offered;
  const lookedUp = useSimilarLookup(binding, text, open);
  const similar = lookedUp ?? similarOptions(text, known);
  const create = async () => {
    if (!(binding && allowed) || busy) {
      return;
    }
    const request = begin();
    try {
      const created = await requestCreated(binding, text, request.signal);
      if (request.signal.aborted || !created) {
        finish(request);
        return;
      }
      const option = persistedOption(created);
      choose(option);
      finish(request);
      const { onUndo } = binding.create;
      toast.success(
        formUxLabel("formUx.created", locale, translate, {
          label: option.label,
        }),
        {
          action: onUndo
            ? {
                label: formUxLabel("formUx.undo", locale, translate),
                onClick: async () => {
                  unchoose(option);
                  await onUndo(option, binding.context);
                },
              }
            : undefined,
        }
      );
    } catch (cause) {
      finish(request, cause instanceof Error ? cause.message : String(cause));
    }
  };
  return {
    binding,
    permission,
    allowed,
    denied: permission === "denied" && offered,
    similar,
    create,
  };
}
