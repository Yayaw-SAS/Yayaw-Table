import { bulkEditorMessages } from "./bulk-editor";
import { bulkEditorWords } from "./bulk-operations";

/** Bulk edit and bulk action words in the table's language, host overrides (`bulk.editor.<key>`) first. */
export function bulkWords(
  locale: string | undefined,
  translations: Record<string, unknown> = {}
) {
  const words: Record<string, string> = {
    ...bulkEditorWords(locale),
    ...bulkEditorMessages(locale),
  };
  for (const key of Object.keys(words)) {
    const override = translations[`bulk.editor.${key}`];
    if (typeof override === "string") {
      words[key] = override;
    }
  }
  return words as ReturnType<typeof bulkEditorWords> &
    ReturnType<typeof bulkEditorMessages>;
}

export type BulkWords = ReturnType<typeof bulkWords>;

/** Scroll a row into view and focus it, wherever the table shows it. */
export function revealBulkRow(id: string): void {
  if (typeof document === "undefined") {
    return;
  }
  const element = document.querySelector<HTMLElement>(
    `[data-row-id="${CSS.escape(id)}"]`
  );
  if (!element) {
    return;
  }
  element.scrollIntoView({ block: "center" });
  const focusable = element.matches("[tabindex], a, button, input")
    ? element
    : element.querySelector<HTMLElement>("[tabindex], a, button, input");
  focusable?.focus({ preventScroll: true });
}
