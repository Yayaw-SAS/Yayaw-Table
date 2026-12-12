"use client";

import { useOptionalTranslations } from "../../providers/table-provider";
import { bulkEditorMessages } from "../../utils/bulk-editor";
import { bulkEditorWords } from "../../utils/bulk-operations";

/** Bulk edit and bulk action words in the table's language, host overrides (`bulk.editor`) first. */
export function useBulkWords() {
  const context = useOptionalTranslations();
  const locale = context?.locale ?? "en";
  return {
    ...bulkEditorWords(locale),
    ...bulkEditorMessages(locale),
    ...context?.translations.bulk?.editor,
  };
}

export type BulkWords = ReturnType<typeof useBulkWords>;
