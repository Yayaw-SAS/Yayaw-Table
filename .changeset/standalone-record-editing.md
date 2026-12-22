---
"yayaw-table-workspace": minor
---

Records edit in place outside a table, and Vue catches up with React.

- `RecordDetails` takes the record's `form` and a save callback (React `onSavePatch`, Vue `savePatch`): values edit in place and "Edit all" opens the whole form in the same surface, without a `DataTable`. `onSaved` (Vue `@saved`) gives the host the saved values, and those of an undo.
- `RecordForm` can be `embedded` in a surface that is already there, and its `config` can be a function of the values being edited, as in a table.
- Vue `RecordForm` folds and describes sections, prefills after a choice (`afterChange`), shows rule hints, density and blocks, and validates the fields the person left, as the table's form does. Both forms now draw the same component.
- Vue keeps the host's `#detail-<id>` and `#detail-field` rendering on values that edit in place.
- Vue `DataTable` accepts `activeRowId`, `closeOnError` and `showDefaultToastsForCustomHandlers`, and the `#table-title` and `#table-description` slots.
- Vue table forms lay their fields out on the 6-column grid again, and opening an edit form no longer runs `afterChange`.
- React: the error summary focuses a field placed by `blocks`.
- A value edited in place saves with it what its own control set beside it (`form.setFieldValue`) and what its `afterChange` prefills, in tables too; the undo restores them all.
- Vue: an inline record surface no longer mismatches the server's HTML when a server-rendered page hydrates.
- Record sections accept `column: "aside"`: they form a second column when the record is wide enough, and follow the others otherwise.
- `details.header: "page"` leaves the title and the close button of an inline record to the page around it: key fields lead the sections, and the actions sit beside the tabs or in the page's own element (`actionsTarget`).
- `details.editAll: false` leaves out "Edit all" and its shortcut for records whose every value changes in place.
- `details.activityTab: false` leaves the history to the page around the record, without tabs.
- Form fields show their help under the control, several picks of a searchable field are chips inside it, and a foldable section reads on one line, its description beside its title.
- Choice fields accept `control: "pills"`: rounded choices with the options' `iconUrl`, over several lines if needed. `hideLabel` keeps the label of a segmented, cards or pills field for assistive technology.
- Record fields accept `hideLabel` (the value takes the whole row), and field and custom sections an `action`: a button under the section, handled by `details.onSectionAction`.
- Vue: an inline record surface follows the page when it changes theme, instead of keeping the colors it opened with.
