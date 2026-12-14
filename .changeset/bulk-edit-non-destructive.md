---
"yayaw-table-workspace": minor
---

Bulk edit changes fields without overwriting them. Multi-relations picked in a table (`tablePicker`, multiple by default) now offer Add, Remove and Replace a value instead of only Replace and Clear. New operations: "Find and replace" on text (every match, case ignored unless "Match case") and "Replace a value" on lists and single choices (only rows holding the ticked values change, other items are kept). Money, measures and price-or-percentage fields increase their number and keep their currency or unit; date ranges and zoned date-times shift by days. List items match by record id, so adding or removing a relation never duplicates or misses it. A relative change on a field that no selected row holds now refuses the rows ("Current value unknown") instead of overwriting them from an empty value. New shared helpers: `bulkOperationFieldOf`, `bulkItemCounts`, `bulkFindReplaceOf`, `bulkSwapOf`, `sameBulkItem`.
