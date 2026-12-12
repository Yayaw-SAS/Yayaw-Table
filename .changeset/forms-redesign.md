---
"yayaw-table-workspace": minor
---

Redesign record forms in React and Vue, with the same shared engine (`utils/form-experience`) and French and English labels.

- Layout: sections from `field.section` or a column's `group`, a 6-column grid (`field.width`), anchors from three sections or tabs (`sectionNav`), collapsible sections with error counts, `density`, required or optional markers (`requiredMarker`) and rule hints.
- Errors: an error summary whose links focus the field, focus on the first faulty field after a failed save, server `fieldErrors` on their fields, errors shown once a field is left (default), as it changes or after a save attempt (`validateOn`: `touched`, `change`, `submit`).
- Session: changed fields marked with Revert, a status line, a Ctrl/⌘+Enter shortcut, a session draft (`draft: "session"`), "Create another" (`createAnother`), steps (`steps`), automatic or immediate saving of edit forms (`saveMode`, `autoSaveDelay`), uncertain saves that lock instead of resending, and sub-objects saved apart (`field.saveSeparately`).
- Fields: choice controls (`control`: select, combobox, segmented, cards, radio), date shortcuts, follow-up fields (`followUp`), computed and read-only values (`compute`, `readOnly`, shown but not sent), prefill after a choice (`afterChange`), autocomplete and virtual keyboard hints, `optionsPreset` (countries, languages), linked records for table pickers, and inline collection tables with totals, uniqueness, a primary item, templates and reordering.
- Create from a field's search (`field.create`): similar records first, permission (`canCreate`, "ask a manager"), inline creation or a stacked form, undo.
- `RecordForm` draws the same form outside a table (React `onSubmit`, Vue `submit`); `useFormSession`, `useFieldCreate` and `useFormUx` (Vue) are exported, with the shared helpers.

Default changes: closing a changed form (Escape, the close button, an outside click) asks before discarding (`confirmDiscard: false` restores the old behavior; the Cancel button still discards); a create form's primary action says "Create"; a select with more than 7 options, or searchable, opens a search; multi-selects always show chips; table pickers show linked records (`display: "table"` keeps the embedded table); a collection without `columns` whose items are simple fields edits in an inline table (`collectionMode: "dialog"` keeps the dialog). Segmented controls and `requireChanges` (Save inactive until a change) are opt-in.
