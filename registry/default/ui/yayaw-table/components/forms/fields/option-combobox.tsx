"use client";

import { ChevronsUpDown, X } from "lucide-react";
import {
  type KeyboardEvent,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { OptionIcon } from "../../option-icon";
import "../../../utils/form-experience.css";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverTrigger } from "@/components/ui/popover";
import {
  persistedOption,
  RemoteOptionSearchContext,
  rememberOptions,
  useRemoteOptionSearch,
} from "../../../hooks/use-remote-option-search";
import { useTranslations } from "../../../providers/table-provider";
import { translationLookup } from "../../../utils/field-kit";
import { filterMenuText } from "../../../utils/filter-menu";
import {
  createShortcut,
  formUxLabel,
  remoteSearchHint,
} from "../../../utils/form-experience";
import { formLabel } from "../../../utils/form-view";
import { limitOptions, optionControlKey } from "../../../utils/table-contracts";
import { PopoverContent } from "../../layers/layered-content";
import type { FormSelectOption } from "../types";
import { useFieldCreate } from "./field-create";

type OptionValue = FormSelectOption["value"];

const folded = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

function matchingOptions(
  options: FormSelectOption[],
  query: string,
  remote: { minLength: number } | undefined,
  matched: Set<string> | undefined
) {
  if (remote && query.trim().length >= Math.max(1, remote.minLength)) {
    const known = new Map(
      options.map((option) => [optionControlKey(option.value), option])
    );
    return [...(matched ?? [])].flatMap((key) => {
      const option = known.get(key);
      return option ? [option] : [];
    });
  }
  const text = folded(query.trim());
  return text
    ? options.filter((option) => folded(option.label).includes(text))
    : options;
}

function OptionSearchStatus({
  error,
  loading,
  locale,
  retry,
}: {
  error?: string;
  loading: boolean;
  locale: string;
  retry: () => void;
}) {
  if (error) {
    return (
      <div className="px-2 py-2 text-destructive text-sm" role="alert">
        {error}{" "}
        <button onClick={retry} type="button">
          {locale.startsWith("fr") ? "Réessayer" : "Retry"}
        </button>
      </div>
    );
  }
  if (loading) {
    return (
      <output className="block px-2 py-2 text-muted-foreground text-sm">
        {formLabel("loading", locale)}
      </output>
    );
  }
  return <CommandEmpty>{formLabel("noMatchingOption", locale)}</CommandEmpty>;
}

/** "Type N characters" while a remote search is shorter than its minimum. */
function shortSearchHint(
  minLength: number | undefined,
  search: string,
  locale: string,
  translate: ReturnType<typeof translationLookup>
): string | undefined {
  if (!minLength || minLength <= 1 || search.trim().length >= minLength) {
    return;
  }
  return remoteSearchHint(minLength, locale, translate);
}

/** Rows of a field's search for creating: similar items, "+ Create", the denied note and the search hint. */
function FieldCreateRows({
  allowed,
  creating,
  denied,
  hint,
  onCreate,
  onPickSimilar,
  similar,
  text,
}: {
  allowed: boolean;
  creating: boolean;
  denied: boolean;
  hint?: string;
  onCreate: () => Promise<void>;
  onPickSimilar: (option: FormSelectOption) => void;
  similar: FormSelectOption[];
  text: string;
}) {
  const { locale = "en", translations } = useTranslations();
  const translate = translationLookup(translations);
  return (
    <>
      {similar.length > 0 && allowed ? (
        <>
          <div className="yayaw-fx-similar">
            {formUxLabel("formUx.similar", locale, translate)}
          </div>
          {similar.map((option) => (
            <CommandItem
              key={`similar-${optionControlKey(option.value)}`}
              onSelect={() => onPickSimilar(option)}
              value={`similar-${optionControlKey(option.value)}`}
            >
              <OptionIcon option={option} />
              {option.label}
            </CommandItem>
          ))}
        </>
      ) : null}
      {allowed ? (
        <CommandItem
          className="yayaw-fx-create-row"
          data-create-option=""
          disabled={creating}
          onSelect={async () => {
            await onCreate();
          }}
          value="__yayaw-create-from-search__"
        >
          {creating
            ? formLabel("loading", locale)
            : formUxLabel("formUx.createOption", locale, translate, {
                label: text,
              })}
        </CommandItem>
      ) : null}
      {denied ? (
        <output className="yayaw-fx-denied">
          {formUxLabel("formUx.createDenied", locale, translate)}
        </output>
      ) : null}
      {hint ? <output className="yayaw-fx-similar">{hint}</output> : null}
    </>
  );
}

/** What the button says: the pick, nothing over several (they are chips), undefined without any. */
const chosenText = (
  selected: OptionValue[],
  multiple: boolean | undefined,
  labelOf: (value: OptionValue) => string
): string | undefined => {
  const [first] = selected;
  if (first === undefined) {
    return;
  }
  return multiple ? "" : labelOf(first);
};

/** The picks of a multiple field: removable chips over the button that opens the list. */
function PickedOptions({
  picked,
  optionOf,
  disabled,
  locale,
  onRemove,
}: {
  picked: OptionValue[];
  optionOf: (value: OptionValue) => FormSelectOption | undefined;
  disabled?: boolean;
  locale: string;
  onRemove: (value: OptionValue) => void;
}) {
  return (
    <ul className="yayaw-fx-picks-list">
      {picked.map((value) => {
        const option = optionOf(value);
        const label = option?.label ?? String(value);
        return (
          <li className="yayaw-fx-pick" key={optionControlKey(value)}>
            <OptionIcon option={option} />
            {label}
            <button
              aria-label={formLabel("removeOption", locale, undefined, {
                label,
              })}
              disabled={disabled}
              onClick={() => onRemove(value)}
              type="button"
            >
              <X aria-hidden="true" className="size-3" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * A `searchable` select or multiSelect field: a button opening a list that
 * filters as you type. Several picks show as removable chips in it.
 */
export function OptionCombobox({
  id,
  label,
  options,
  value,
  multiple,
  disabled,
  invalid,
  placeholder,
  onChange,
  onBlur,
  describedBy,
  required,
}: {
  describedBy?: string;
  required?: boolean;
  id: string;
  label: string;
  options: readonly FormSelectOption[];
  /** One value, or a list when `multiple`. */
  value: unknown;
  multiple: boolean;
  disabled?: boolean;
  invalid?: boolean;
  placeholder?: string;
  onChange: (value: OptionValue | OptionValue[] | null) => void;
  onBlur?: () => void;
}) {
  const { locale = "en", t, translations } = useTranslations();
  const translate = translationLookup(translations);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const remote = useContext(RemoteOptionSearchContext);
  const [created, setCreated] = useState<FormSelectOption[]>([]);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string>();
  const createRequest = useRef<AbortController | undefined>(undefined);
  const input = useRef<HTMLInputElement | null>(null);
  // Set when a typed character opens the list: the search then takes the focus with the caret after it.
  const typedOpen = useRef(false);
  useEffect(() => {
    if (disabled) {
      createRequest.current?.abort();
      setCreating(false);
    }
    return () => createRequest.current?.abort();
  }, [disabled]);
  const selected = (multiple && Array.isArray(value) ? value : [value]).filter(
    (item) => item != null && item !== ""
  ) as OptionValue[];
  const latestSelection = useRef(selected);
  useLayoutEffect(() => {
    latestSelection.current = selected;
  });
  const remoteState = useRemoteOptionSearch(
    remote,
    !disabled,
    open ? search : "",
    selected
  );
  const known = rememberOptions(
    [...options, ...created],
    remoteState.remembered
  );
  const isSelected = (option: OptionValue) =>
    selected.some((item) => Object.is(item, option));
  const optionOf = (value: OptionValue) =>
    known.find((item) => Object.is(item.value, value));
  const labelOf = (value: OptionValue) =>
    optionOf(value)?.label ?? String(value);
  // Several picks are chips drawn over the button: it has no text of its own then.
  const picked = multiple ? selected : [];
  const pick = (option: OptionValue) => {
    // The next search starts empty, so several picks can be typed in a row.
    setSearch("");
    if (!multiple) {
      onChange(option);
      setOpen(false);
      return;
    }
    onChange(
      isSelected(option)
        ? selected.filter((item) => !Object.is(item, option))
        : [...selected, option]
    );
  };
  const choose = placeholder ?? formLabel("choose", locale);
  const triggerText = chosenText(selected, multiple, labelOf) ?? choose;
  // The label contains the search, ignoring case and accents, as in Vue (not cmdk's fuzzy match).
  // Only the first matches are drawn: a list of thousands stays instant.
  const available = matchingOptions(known, search, remote, remoteState.matched);
  const { shown, hidden } = limitOptions(
    remoteState.searching ? [] : available
  );
  const createText = search.trim();
  const shownKeys = new Set(
    shown.map((option) => optionControlKey(option.value))
  );
  const chooseCreated = (option: FormSelectOption) => {
    setCreated((previous) => rememberOptions(previous, [option]));
    setSearch("");
    onChange(
      multiple
        ? [
            ...latestSelection.current.filter(
              (value) => !Object.is(value, option.value)
            ),
            option.value,
          ]
        : option.value
    );
    if (!multiple) {
      setOpen(false);
    }
    input.current?.focus();
  };
  const fieldCreate = useFieldCreate({
    text: createText,
    known,
    open,
    searching: remoteState.searching,
    busy: creating,
    begin: () => {
      const request = new AbortController();
      createRequest.current = request;
      setCreating(true);
      setCreateError(undefined);
      return request;
    },
    finish: (request, failure) => {
      if (request.signal.aborted) {
        return;
      }
      setCreating(false);
      setCreateError(failure);
    },
    choose: chooseCreated,
    unchoose: (option) =>
      onChange(
        multiple
          ? latestSelection.current.filter(
              (value) => !Object.is(value, option.value)
            )
          : null
      ),
  });
  const canCreateFromConfig = fieldCreate.allowed;
  const createDenied = fieldCreate.denied;
  const createFromConfig = fieldCreate.create;
  const similarShown = fieldCreate.similar.filter(
    (option) => !shownKeys.has(optionControlKey(option.value))
  );
  const canCreate =
    !fieldCreate.allowed &&
    fieldCreate.permission === "none" &&
    Boolean(remote?.create) &&
    createText.length > 0 &&
    !remoteState.searching &&
    !remoteState.error &&
    !known.some(
      (option) =>
        option.label.trim().toLocaleLowerCase() ===
        createText.toLocaleLowerCase()
    );
  const create = async () => {
    if (!(remote?.create && canCreate) || creating) {
      return;
    }
    const request = new AbortController();
    createRequest.current = request;
    setCreating(true);
    setCreateError(undefined);
    try {
      const option = persistedOption(
        await remote.create(createText, request.signal)
      );
      if (!request.signal.aborted) {
        chooseCreated(option);
      }
    } catch (cause) {
      if (!request.signal.aborted) {
        setCreateError(cause instanceof Error ? cause.message : String(cause));
      }
    } finally {
      if (!request.signal.aborted) {
        setCreating(false);
      }
    }
  };
  /**
   * Type to search: a printable key on the closed button (reached with Tab) opens the list and starts its search with
   * that character, as in Vue. Space, Enter and the arrows keep their behavior; shortcuts and IME composition too.
   */
  const typeToSearch = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (
      open ||
      disabled ||
      event.nativeEvent.isComposing ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.key.length !== 1 ||
      event.key === " "
    ) {
      return;
    }
    event.preventDefault();
    typedOpen.current = true;
    setSearch(event.key);
    setCreateError(undefined);
    setOpen(true);
  };
  const focusTypedSearch = (element: HTMLInputElement | null) => {
    input.current = element;
    if (!(element && typedOpen.current)) {
      return;
    }
    typedOpen.current = false;
    element.focus();
    element.setSelectionRange(element.value.length, element.value.length);
  };
  const error = createError ?? remoteState.error;
  const loading = remoteState.loading || remoteState.searching || creating;
  return (
    <div className="space-y-2">
      <div
        className={
          picked.length > 0 ? "yayaw-fx-picks" : "flex items-center gap-1"
        }
      >
        <Popover
          onOpenChange={(next) => {
            if (!next && creating) {
              return;
            }
            setOpen(next);
            if (!next) {
              setSearch("");
              onBlur?.();
            }
          }}
          open={open && !disabled}
        >
          <PopoverTrigger
            render={
              <Button
                aria-describedby={describedBy}
                aria-expanded={open}
                aria-invalid={invalid || undefined}
                aria-label={label}
                aria-required={required || undefined}
                className="w-full justify-between font-normal"
                data-searchable-field=""
                disabled={disabled}
                id={id}
                onKeyDown={typeToSearch}
                role="combobox"
                type="button"
                variant="outline"
              >
                <span className="truncate">
                  {!multiple && selected.length > 0 && (
                    <OptionIcon
                      className="me-1.5"
                      option={optionOf(selected[0])}
                    />
                  )}
                  {triggerText}
                </span>
                <ChevronsUpDown aria-hidden="true" className="opacity-50" />
              </Button>
            }
          />
          <PopoverContent
            align="start"
            className="w-(--anchor-width) min-w-[min(18rem,calc(100vw-2rem))] gap-0 p-0"
          >
            <Command shouldFilter={false}>
              <CommandInput
                aria-label={`${label} ${formLabel("searchOptions", locale)}`}
                onKeyDown={(event) => {
                  // Cmd/Ctrl+Enter in the search (portaled, outside the form) closes the list and hands the
                  // shortcut to the field, inside the form: the form saves as it does from any field.
                  const { nativeEvent } = event;
                  if (
                    canCreateFromConfig &&
                    !nativeEvent.isComposing &&
                    (event.metaKey || event.ctrlKey) &&
                    createShortcut({
                      key: event.key,
                      metaKey: event.metaKey,
                      ctrlKey: event.ctrlKey,
                      matches: shown.length,
                      text: createText,
                    })
                  ) {
                    event.preventDefault();
                    createFromConfig();
                    return;
                  }
                  if (
                    event.key !== "Enter" ||
                    !(event.metaKey || event.ctrlKey) ||
                    event.altKey ||
                    event.shiftKey ||
                    nativeEvent.isComposing
                  ) {
                    return;
                  }
                  const trigger = document.getElementById(id);
                  if (!trigger) {
                    return;
                  }
                  event.preventDefault();
                  setOpen(false);
                  setSearch("");
                  trigger.dispatchEvent(
                    new KeyboardEvent("keydown", {
                      bubbles: true,
                      cancelable: true,
                      ctrlKey: event.ctrlKey,
                      key: "Enter",
                      metaKey: event.metaKey,
                    })
                  );
                }}
                onValueChange={(value) => {
                  setSearch(value);
                  setCreateError(undefined);
                }}
                placeholder={formLabel("searchOptions", locale)}
                ref={focusTypedSearch}
                value={search}
              />
              <CommandList className="max-h-[min(16rem,40dvh)]">
                <OptionSearchStatus
                  error={error}
                  loading={loading}
                  locale={locale}
                  retry={() => {
                    setCreateError(undefined);
                    remoteState.retry();
                  }}
                />
                {shown.map((option) => (
                  <CommandItem
                    className="min-h-11 md:min-h-8"
                    data-checked={isSelected(option.value)}
                    disabled={option.disabled}
                    key={optionControlKey(option.value)}
                    keywords={[option.label]}
                    onSelect={() => pick(option.value)}
                    value={optionControlKey(option.value)}
                  >
                    <OptionIcon option={option} />
                    {option.label}
                  </CommandItem>
                ))}
                {canCreate && (
                  <CommandItem
                    disabled={creating}
                    onSelect={async () => {
                      await create();
                    }}
                    value="__yayaw-create-option__"
                  >
                    {creating
                      ? formLabel("loading", locale)
                      : t("inline.create_option", { label: createText })}
                  </CommandItem>
                )}
                <FieldCreateRows
                  allowed={canCreateFromConfig}
                  creating={creating}
                  denied={createDenied}
                  hint={shortSearchHint(
                    remote?.minLength,
                    search,
                    locale,
                    translate
                  )}
                  onCreate={createFromConfig}
                  onPickSimilar={(option) => {
                    setCreated((previous) =>
                      rememberOptions(previous, [option])
                    );
                    pick(option.value);
                  }}
                  similar={similarShown}
                  text={createText}
                />
                {hidden > 0 && (
                  <output className="block px-2 py-1.5 text-muted-foreground text-xs">
                    {filterMenuText("moreOptions", locale).replace(
                      "{count}",
                      String(hidden)
                    )}
                  </output>
                )}
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
        {!multiple && selected.length > 0 && (
          <Button
            aria-label={formLabel("removeOption", locale, undefined, {
              label: labelOf(selected[0]),
            })}
            disabled={disabled}
            onClick={() => onChange(null)}
            size="icon-sm"
            type="button"
            variant="ghost"
          >
            <X aria-hidden="true" />
          </Button>
        )}
        {picked.length > 0 && (
          <PickedOptions
            disabled={disabled}
            locale={locale}
            onRemove={(option) =>
              onChange(selected.filter((item) => !Object.is(item, option)))
            }
            optionOf={optionOf}
            picked={picked}
          />
        )}
      </div>
    </div>
  );
}
