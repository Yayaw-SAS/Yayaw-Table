"use client";

import {
  Bold,
  Braces,
  Italic,
  Link2,
  List,
  ListOrdered,
  Plus,
  Trash2,
  Underline,
} from "lucide-react";
import {
  type ClipboardEvent,
  type KeyboardEvent,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  insertAtCursor,
  KEY_VALUE_KINDS,
  type KeyValueEntry,
  type KeyValueKind,
  keyValueEntries,
  keyValueRecord,
  newKeyValueEntry,
  parsePastedList,
  renderTemplate,
  templateToken,
} from "../../../utils/field-types/collections";
import {
  colorCss,
  colorName,
  colorSwatches,
  normalizeHexColor,
} from "../../../utils/field-types/registry";
import {
  escapeHtml,
  richTextHtml,
  richTextPlain,
  richTextValue,
  safeLinkHref,
  sanitizeRichText,
} from "../../../utils/field-types/rich-text";
import {
  type FieldTypeEditorBaseProps,
  useFieldTypeLabel,
} from "./use-field-type";

/** Theme swatches first, then any `#rrggbb` color. */
export function ColorEditor(props: FieldTypeEditorBaseProps) {
  const { options, value, onValueChange } = props;
  const label = useFieldTypeLabel();
  const current = typeof value === "string" ? value : "";
  const [hex, setHex] = useState(() => normalizeHexColor(current) ?? "");
  useEffect(() => {
    const next = normalizeHexColor(current);
    if (next) {
      setHex(next);
    }
  }, [current]);
  const custom = options.allowCustom !== false;
  return (
    <div
      className="flex flex-col gap-2"
      data-field-type="color"
      data-slot="field-type-editor"
    >
      <fieldset
        aria-describedby={props.describedBy}
        className="flex flex-wrap gap-1.5"
      >
        <legend className="sr-only">
          {props.label} – {label("types.themeColors")}
        </legend>
        {colorSwatches(options).map((swatch) => (
          <button
            aria-label={colorName(swatch, label)}
            aria-pressed={current === swatch}
            className={cn(
              "size-8 rounded-full border-2 border-transparent outline-none ring-offset-2 ring-offset-background focus-visible:ring-2 focus-visible:ring-ring max-sm:size-11",
              current === swatch && "border-foreground"
            )}
            data-color-swatch={swatch}
            disabled={props.disabled}
            key={swatch}
            onClick={() => onValueChange(current === swatch ? null : swatch)}
            style={{ background: colorCss(swatch) }}
            type="button"
          />
        ))}
      </fieldset>
      {custom ? (
        <div className="flex items-center gap-2">
          <input
            aria-label={`${props.label} – ${label("types.customColor")}`}
            className="h-9 w-12 shrink-0 cursor-pointer rounded-md border bg-transparent p-1"
            disabled={props.disabled}
            key={normalizeHexColor(hex) ? "picked" : "empty"}
            // Uncontrolled (browser default) until the hex is valid; the key remounts it.
            onChange={(event) => {
              setHex(event.target.value);
              onValueChange(event.target.value);
            }}
            type="color"
            value={normalizeHexColor(hex)}
          />
          <Input
            aria-describedby={props.describedBy}
            aria-invalid={
              props.invalid ||
              (hex !== "" && !normalizeHexColor(hex)) ||
              undefined
            }
            aria-label={`${props.label} – ${label("types.hex")}`}
            className="w-32 font-mono"
            disabled={props.disabled}
            id={props.id}
            onChange={(event) => {
              const text = event.target.value.trim();
              setHex(text);
              const next = normalizeHexColor(
                text.startsWith("#") ? text : `#${text}`
              );
              if (next) {
                onValueChange(next);
              } else if (!text) {
                onValueChange(null);
              }
            }}
            placeholder="#RRGGBB"
            value={hex}
          />
        </div>
      ) : null}
    </div>
  );
}

const TOOLBAR = [
  { command: "bold", key: "b", icon: Bold, label: "types.bold" },
  { command: "italic", key: "i", icon: Italic, label: "types.italic" },
  { command: "underline", key: "u", icon: Underline, label: "types.underline" },
  {
    command: "insertUnorderedList",
    key: "",
    icon: List,
    label: "types.bulletList",
  },
  {
    command: "insertOrderedList",
    key: "",
    icon: ListOrdered,
    label: "types.numberedList",
  },
] as const;

/**
 * A light rich text editor: bold, italic, underline, lists and links with
 * the toolbar or the usual shortcuts. Pastes and output are sanitized; the
 * value is HTML or Markdown (`typeOptions.format`).
 */
export function RichTextEditor(props: FieldTypeEditorBaseProps) {
  const { options, value, onValueChange } = props;
  const label = useFieldTypeLabel();
  const editor = useRef<HTMLDivElement>(null);
  const lastValue = useRef<unknown>(undefined);
  useEffect(() => {
    const node = editor.current;
    if (node && !Object.is(value, lastValue.current)) {
      lastValue.current = value;
      const html = richTextHtml(value, options.format);
      if (sanitizeRichText(node.innerHTML) !== html) {
        node.innerHTML = html;
      }
    }
  }, [options.format, value]);
  const emit = () => {
    const node = editor.current;
    if (!node) {
      return;
    }
    const next = richTextValue(node.innerHTML, options.format);
    const stored = richTextPlain(richTextHtml(next, options.format))
      ? next
      : null;
    lastValue.current = stored;
    onValueChange(stored);
  };
  const run = (command: string, argument?: string) => {
    editor.current?.focus();
    document.execCommand(command, false, argument);
    emit();
  };
  const addLink = () => {
    // biome-ignore lint/suspicious/noAlert: a native prompt keeps the editor dependency-free and keyboard accessible.
    const answer = window.prompt(label("types.linkPrompt"), "https://");
    const href = safeLinkHref(answer ?? "");
    if (href) {
      run("createLink", href);
    }
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!(event.metaKey || event.ctrlKey)) {
      return;
    }
    const key = event.key.toLowerCase();
    const tool = TOOLBAR.find((item) => item.key && item.key === key);
    if (tool) {
      event.preventDefault();
      run(tool.command);
    } else if (key === "k") {
      event.preventDefault();
      addLink();
    }
  };
  const onPaste = (event: ClipboardEvent<HTMLDivElement>) => {
    event.preventDefault();
    const html = event.clipboardData.getData("text/html");
    const text = event.clipboardData.getData("text/plain");
    const safe = html
      ? sanitizeRichText(html)
      : escapeHtml(text).replaceAll("\n", "<br>");
    document.execCommand("insertHTML", false, safe);
    emit();
  };
  const length = richTextPlain(richTextHtml(value, options.format)).length;
  return (
    <div
      className="flex flex-col rounded-md border focus-within:ring-3 focus-within:ring-ring/50"
      data-field-type="richText"
      data-slot="field-type-editor"
    >
      <div
        aria-label={`${props.label} – ${label("types.formatting")}`}
        className="flex flex-wrap gap-0.5 border-b p-1"
        role="toolbar"
      >
        {TOOLBAR.map((tool) => (
          <Button
            aria-label={label(tool.label)}
            className="size-8 max-sm:size-11"
            data-rich-command={tool.command}
            disabled={props.disabled}
            key={tool.command}
            onClick={() => run(tool.command)}
            onMouseDown={(event) => event.preventDefault()}
            size="icon"
            type="button"
            variant="ghost"
          >
            <tool.icon aria-hidden="true" />
          </Button>
        ))}
        <Button
          aria-label={label("types.link")}
          className="size-8 max-sm:size-11"
          disabled={props.disabled}
          onClick={addLink}
          onMouseDown={(event) => event.preventDefault()}
          size="icon"
          type="button"
          variant="ghost"
        >
          <Link2 aria-hidden="true" />
        </Button>
      </div>
      {/* biome-ignore lint/a11y/useSemanticElements: an editable rich text area has no native element. */}
      <div
        aria-describedby={props.describedBy}
        aria-invalid={props.invalid || undefined}
        aria-label={props.label}
        aria-multiline="true"
        aria-required={props.required || undefined}
        className="prose-sm min-h-24 px-3 py-2 text-sm outline-none [&_a]:underline [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5"
        contentEditable={!props.disabled}
        data-rich-text-input=""
        id={props.id}
        onBlur={emit}
        onInput={emit}
        onKeyDown={onKeyDown}
        onPaste={onPaste}
        ref={editor}
        role="textbox"
        suppressContentEditableWarning
        tabIndex={0}
      />
      {options.maxLength === undefined ? null : (
        <p
          className={cn(
            "border-t px-3 py-1 text-right text-muted-foreground text-xs",
            length > options.maxLength && "text-destructive"
          )}
        >
          {length} / {options.maxLength}
        </p>
      )}
    </div>
  );
}

/** A text with the host's variables, inserted at the caret, and its preview. */
export function TemplateTextEditor(props: FieldTypeEditorBaseProps) {
  const { options, value, onValueChange } = props;
  const label = useFieldTypeLabel();
  const area = useRef<HTMLTextAreaElement>(null);
  const previewId = useId();
  const text = typeof value === "string" ? value : "";
  const variables = options.variables ?? [];
  const insert = (key: string) => {
    const node = area.current;
    const result = insertAtCursor(
      text,
      templateToken(key),
      node?.selectionStart ?? text.length,
      node?.selectionEnd ?? text.length
    );
    onValueChange(result.text);
    requestAnimationFrame(() => {
      node?.focus();
      node?.setSelectionRange(result.caret, result.caret);
    });
  };
  const parts = renderTemplate(text, variables, {
    ...props.row,
    ...props.values,
  });
  return (
    <div
      className="flex flex-col gap-2"
      data-field-type="templateText"
      data-slot="field-type-editor"
    >
      {variables.length ? (
        <div
          aria-label={label("types.insertVariable")}
          className="flex flex-wrap gap-1"
          role="toolbar"
        >
          {variables.map((variable) => (
            <Button
              className="h-7 gap-1 px-2 text-xs max-sm:h-11"
              data-template-variable={variable.key}
              disabled={props.disabled}
              key={variable.key}
              onClick={() => insert(variable.key)}
              onMouseDown={(event) => event.preventDefault()}
              size="sm"
              type="button"
              variant="outline"
            >
              <Braces aria-hidden="true" className="size-3" />
              {variable.label}
            </Button>
          ))}
        </div>
      ) : null}
      <Textarea
        aria-describedby={[props.describedBy, previewId]
          .filter(Boolean)
          .join(" ")}
        aria-invalid={props.invalid || undefined}
        aria-label={props.label}
        aria-required={props.required || undefined}
        disabled={props.disabled}
        id={props.id}
        onChange={(event) => onValueChange(event.target.value || null)}
        ref={area}
        rows={4}
        value={text}
      />
      <div
        className="rounded-md bg-muted/50 p-2 text-sm"
        data-template-preview=""
        id={previewId}
      >
        <p className="mb-1 font-medium text-muted-foreground text-xs">
          {label("types.preview")}
        </p>
        <p className="whitespace-pre-wrap">
          {parts.map((part, index) =>
            part.kind === "text" ? (
              part.text
            ) : (
              <mark
                className={cn(
                  "rounded bg-accent px-0.5 text-accent-foreground",
                  !part.known && "bg-destructive/10 text-destructive"
                )}
                key={`${part.key}-${index}`}
              >
                {part.text}
              </mark>
            )
          )}
        </p>
      </div>
    </div>
  );
}

const listText = (value: unknown) => {
  if (Array.isArray(value)) {
    return value.join("\n");
  }
  return typeof value === "string" ? value : "";
};

/** A pasted list of links or keys: one item per line, duplicates removed, counted. */
export function PastedListEditor(props: FieldTypeEditorBaseProps) {
  const { options, value, onValueChange } = props;
  const label = useFieldTypeLabel();
  const [text, setText] = useState(() => listText(value));
  const [removed, setRemoved] = useState(0);
  const lastEmitted = useRef<unknown>(value);
  const statusId = useId();
  useEffect(() => {
    if (!Object.is(value, lastEmitted.current)) {
      lastEmitted.current = value;
      setText(listText(value));
    }
  }, [value]);
  const result = parsePastedList(text, options);
  const update = (next: string) => {
    setText(next);
    const parsed = parsePastedList(next, options);
    setRemoved(parsed.duplicates);
    const stored = parsed.items.length ? parsed.items : null;
    lastEmitted.current = stored;
    onValueChange(stored);
  };
  const count = result.items.length;
  return (
    <div
      className="flex flex-col gap-1"
      data-field-type="pastedList"
      data-slot="field-type-editor"
    >
      <Textarea
        aria-describedby={[props.describedBy, statusId]
          .filter(Boolean)
          .join(" ")}
        aria-invalid={props.invalid || result.invalid.length > 0 || undefined}
        aria-label={props.label}
        aria-required={props.required || undefined}
        className="font-mono text-xs"
        disabled={props.disabled}
        id={props.id}
        onBlur={() => setText(result.items.join("\n"))}
        onChange={(event) => update(event.target.value)}
        placeholder={label("types.pasteHint")}
        rows={5}
        value={text}
      />
      <p
        aria-live="polite"
        className="text-muted-foreground text-xs"
        data-pasted-count={count}
        id={statusId}
      >
        {count === 1
          ? label("types.itemCountOne")
          : label("types.itemCount", { count })}
        {removed > 0
          ? ` · ${label("types.duplicatesRemoved", { count: removed })}`
          : ""}
        {result.invalid.length > 0 ? (
          <span className="text-destructive">
            {" · "}
            {label("types.invalidItems", {
              items: result.invalid.slice(0, 3).join(", "),
            })}
          </span>
        ) : null}
      </p>
    </div>
  );
}

const kindLabelKey = (kind: KeyValueKind) => `types.kind.${kind}` as const;

/** The value control of one free field: a checkbox for yes / no, a text box otherwise. */
function KeyValueEntryValue({
  entry,
  invalid,
  disabled,
  onValue,
}: {
  entry: KeyValueEntry;
  invalid: boolean;
  disabled?: boolean;
  onValue: (value: unknown) => void;
}) {
  const label = useFieldTypeLabel();
  if (entry.kind === "boolean") {
    return (
      <label className="flex items-center gap-2 text-sm">
        <input
          checked={entry.value === true}
          disabled={disabled}
          onChange={(event) => onValue(event.target.checked)}
          type="checkbox"
        />
        {label("types.yes")}
      </label>
    );
  }
  return (
    <Input
      aria-invalid={invalid || undefined}
      aria-label={`${entry.key || label("types.key")} – ${label("types.value")}`}
      className="min-w-32 flex-1"
      disabled={disabled}
      inputMode={entry.kind === "number" ? "decimal" : undefined}
      onChange={(event) => onValue(event.target.value)}
      placeholder={entry.kind === "date" ? "2027-03-15" : undefined}
      type={entry.kind === "url" ? "url" : "text"}
      value={
        entry.value === null || entry.value === undefined
          ? ""
          : String(entry.value)
      }
    />
  );
}

/** Free fields: keys with a typed value each (text, number, yes / no, date, link). */
export function KeyValueEditor(props: FieldTypeEditorBaseProps) {
  const { options, value, onValueChange } = props;
  const label = useFieldTypeLabel();
  const listId = useId();
  const [entries, setEntries] = useState<KeyValueEntry[]>(() =>
    keyValueEntries(value)
  );
  const lastEmitted = useRef<unknown>(value);
  useEffect(() => {
    if (!Object.is(value, lastEmitted.current)) {
      lastEmitted.current = value;
      setEntries(keyValueEntries(value));
    }
  }, [value]);
  const kinds = options.kinds ?? KEY_VALUE_KINDS;
  const update = (next: KeyValueEntry[]) => {
    setEntries(next);
    const result = keyValueRecord(next);
    const stored = Object.keys(result.value).length ? result.value : null;
    lastEmitted.current = stored;
    onValueChange(stored);
  };
  const change = (id: string, patch: Partial<KeyValueEntry>) =>
    update(
      entries.map((entry) => (entry.id === id ? { ...entry, ...patch } : entry))
    );
  const problems = keyValueRecord(entries);
  return (
    <div
      className="flex flex-col gap-2"
      data-field-type="keyValue"
      data-slot="field-type-editor"
    >
      {options.keys?.length ? (
        <datalist id={listId}>
          {options.keys.map((key) => (
            <option key={key} value={key} />
          ))}
        </datalist>
      ) : null}
      {entries.map((entry) => (
        <fieldset
          className="flex flex-wrap items-center gap-2"
          data-key-value-entry=""
          key={entry.id}
        >
          <legend className="sr-only">{entry.key || label("types.key")}</legend>
          <Input
            aria-invalid={
              problems.duplicates.includes(entry.key.trim()) || undefined
            }
            aria-label={label("types.key")}
            className="w-36"
            disabled={props.disabled}
            list={options.keys?.length ? listId : undefined}
            onChange={(event) => change(entry.id, { key: event.target.value })}
            placeholder={label("types.key")}
            value={entry.key}
          />
          <NativeSelect
            aria-label={label("types.type")}
            className="w-32"
            disabled={props.disabled}
            onChange={(event) =>
              change(entry.id, {
                kind: event.target.value as KeyValueKind,
                value: event.target.value === "boolean" ? false : "",
              })
            }
            value={entry.kind}
          >
            {kinds.map((kind) => (
              <NativeSelectOption key={kind} value={kind}>
                {label(kindLabelKey(kind))}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <KeyValueEntryValue
            disabled={props.disabled}
            entry={entry}
            invalid={problems.invalid.includes(entry.key.trim())}
            onValue={(next) => change(entry.id, { value: next })}
          />
          <Button
            aria-label={label("types.removeItem", {
              item: entry.key || label("types.key"),
            })}
            className="max-sm:size-11"
            disabled={props.disabled}
            onClick={() =>
              update(entries.filter((item) => item.id !== entry.id))
            }
            size="icon"
            type="button"
            variant="ghost"
          >
            <Trash2 aria-hidden="true" />
          </Button>
        </fieldset>
      ))}
      <div>
        <Button
          className="gap-1"
          data-key-value-add=""
          disabled={props.disabled}
          onClick={() => update([...entries, newKeyValueEntry(kinds[0])])}
          size="sm"
          type="button"
          variant="outline"
        >
          <Plus aria-hidden="true" />
          {label("types.addEntry")}
        </Button>
      </div>
      {problems.duplicates.length ? (
        <p className="text-destructive text-xs" role="alert">
          {label("types.duplicateKey", { key: problems.duplicates[0] })}
        </p>
      ) : null}
    </div>
  );
}
