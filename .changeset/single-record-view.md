---
"yayaw-table-workspace": minor
---

Record details become a single record view that reads, edits and deletes in one place (React and Vue).

- Each value edits where it is shown: hover shows a pencil, a click opens the field's own form control in place, Enter saves that field alone (a one-field patch), Escape cancels, and a toast "{field} saved" offers Undo. Empty values read "Add…". Fields the edit form does not edit (absent, read only, computed, disabled or hidden) stay read only. `details.editMode: "form"` keeps the former Edit button.
- "Edit all" (⌘E / Ctrl+E) and "Delete…" move to the ⋯ menu. "Edit all" opens the form in the same surface, under the record's title, and a form without its own sections or blocks follows the details' sections.
- `details.keyFields` (for example `["status"]`) shows key fields in the header, edited there, and not repeated in the body.
- Bulk edit lists up to 12 fields left to change, each with what it holds across the selection ("Several values (2)", the detail in a tooltip); more fields keep the searchable picker. A removed field returns to the list and takes the focus.
- "Create another" now reads "Continue with another record" ("Enchaîner une autre fiche"), with a hint saying a blank record opens after creation.
- Column headers no longer show a lock on columns that do not edit in place (`table.inlineEdit.readOnlyLock: true` brings it back); double-clicking such a cell says it is edited in the record. Resize handles only show while the header is hovered, focused or being resized.
