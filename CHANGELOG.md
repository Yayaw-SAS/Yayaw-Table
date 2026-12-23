# Changelog

## 3.58.1

### Patch Changes

- 406ef2f: "+ Create" (`field.create`) waits for the server's answer in a field with `searchOptions`: the first result comes first, so typing a name then Enter picks it instead of creating a duplicate.

## 3.58.0

### Minor Changes

- 6ed8973: Records edit in place outside a table, and Vue catches up with React.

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

## 3.57.0

### Minor Changes

- 98282a4: Record details become a single record view that reads, edits and deletes in one place (React and Vue).

  - Each value edits where it is shown: hover shows a pencil, a click opens the field's own form control in place, Enter saves that field alone (a one-field patch), Escape cancels, and a toast "{field} saved" offers Undo. Empty values read "Add…". Fields the edit form does not edit (absent, read only, computed, disabled or hidden) stay read only. `details.editMode: "form"` keeps the former Edit button.
  - "Edit all" (⌘E / Ctrl+E) and "Delete…" move to the ⋯ menu. "Edit all" opens the form in the same surface, under the record's title, and a form without its own sections or blocks follows the details' sections.
  - `details.keyFields` (for example `["status"]`) shows key fields in the header, edited there, and not repeated in the body.
  - Bulk edit lists up to 12 fields left to change, each with what it holds across the selection ("Several values (2)", the detail in a tooltip); more fields keep the searchable picker. A removed field returns to the list and takes the focus.
  - "Create another" now reads "Continue with another record" ("Enchaîner une autre fiche"), with a hint saying a blank record opens after creation.
  - Column headers no longer show a lock on columns that do not edit in place (`table.inlineEdit.readOnlyLock: true` brings it back); double-clicking such a cell says it is edited in the record. Resize handles only show while the header is hovered, focused or being resized.

## 3.56.1

### Patch Changes

- f0e605f: Resizable columns keep their automatic width until the user pulls one: only resized columns are fixed (width, min and max, content clipped), so turning `table.enableColumnResizing` on no longer forces every column to its configured size, widens the table or makes it scroll. A first pull, or arrow key on the handle, starts from the width the column shows. "Reset width" and double-click return the column to automatic. Vue: releasing a pull inside the header no longer sorts the column; the read-only lock no longer covers the previous column's resize edge in tight densities.

## 3.56.0

### Minor Changes

- 8fb7319: Resizable columns (`table.enableColumnResizing`): the column menu offers "Reset width" once a column was resized, as the discoverable twin of double-clicking the handle; the width is removed from the current view like any other view change. Vue: pulling a resize handle no longer starts a column drag of its (draggable) header, which stopped the resize after a few pixels in real browsers; a widened column keeps its label at the start instead of centring it.

## 3.55.0

### Minor Changes

- 9f80652: Connectors can read a target's children apart: with `connector.children(targetId, context)`, `targets` may list spreadsheets without their tabs, and the tabs of the chosen one are read when it is chosen ("Loading…", an error with "Refresh list" to try again). A spreadsheet with several tabs then waits for the person to choose one ("Choose…") instead of opening on the first; with one tab it opens on it. "Refresh list" also reads the chosen spreadsheet's tabs again. Connectors without `children` behave as before.
- faed6f5: Beta `table.simpleConnectors` (default false): the connector screen of a push sends the view's visible columns, in its order, under their own names. The per-column mapping and the Columns select give way to one "Values" choice (as displayed or raw) for spreadsheets, and Send adds missing columns to the target instead of asking to fix them first; a blocking issue is still shown. Pull and two-way keep the full screen.

### Patch Changes

- b5c6a11: Changing the connector's spreadsheet starts on that spreadsheet's own first tab: the tab chosen in the previous one is never carried over, even when a tab of the new one has the same id (every Google spreadsheet has a sheet 0). The Vue select also shows the label of its current options when the value stays the same, so the screen no longer names a tab that is not the one sent to.

## 3.54.0

### Minor Changes

- adc8793: Bulk edit changes fields without overwriting them. Multi-relations picked in a table (`tablePicker`, multiple by default) now offer Add, Remove and Replace a value instead of only Replace and Clear. New operations: "Find and replace" on text (every match, case ignored unless "Match case") and "Replace a value" on lists and single choices (only rows holding the ticked values change, other items are kept). Money, measures and price-or-percentage fields increase their number and keep their currency or unit; date ranges and zoned date-times shift by days. List items match by record id, so adding or removing a relation never duplicates or misses it. A relative change on a field that no selected row holds now refuses the rows ("Current value unknown") instead of overwriting them from an empty value. New shared helpers: `bulkOperationFieldOf`, `bulkItemCounts`, `bulkFindReplaceOf`, `bulkSwapOf`, `sameBulkItem`.

## 3.53.3

### Patch Changes

- 91a867b: Write a search or filter still waiting in its URL pause (React 150 ms, Vue 40 ms) before a pointer press or Enter/Space. A record opened right after typing no longer leaves the last keystrokes out of the list's history entry, so Back returns to the full search. Other keys keep the pause, and a pending write is still dropped when the table unmounts.

## 3.53.2

### Patch Changes

- b8ea9ab: Keep a host router's location in step with the table's URL writes. Vue Router rewrites the current history entry from `history.state.current` before pushing a new page, so a table URL written with the History API was lost: Back from a record opened from a filtered list returned to the list without its search, filters or page. The table, file tree and dashboard filters now write through a shared `history-url.ts` helper that mirrors the new query into that key when the state holds one for the page. Other routers' states are left unchanged.

## 3.53.1

### Patch Changes

- dbf31a7: Connectors: a column mapped after the first sync is now written to the target even when the target does not have it yet (a Google Sheets or Excel header that does not exist), instead of being ignored on every later sync. The header is added on write; Notion reports `property_missing` until "Prepare" creates the property.

## 3.53.0

### Minor Changes

- fac977a: Kanban boards support Ctrl/Cmd+Z: it takes back the newest card move, and
  Ctrl/Cmd+Shift+Z (or Ctrl+Y) moves the card again, in React and Vue, on local
  and server boards. Each step goes through the same update action as a drag and
  shows "Move undone" / "Move redone" (French: "Déplacement annulé" /
  "Déplacement rétabli"). Other shortcuts, and the table's own undo when the
  board has no move to take back, keep working.

### Patch Changes

- d92e884: Forms, inline editing and bulk editing follow-up after v3.51.0:

  - Record form validation messages (`… est obligatoire`) and the switch state (Activé / Désactivé) follow the table's locale; `getFormConfig` receives `locale` and `translations` in its context.
  - The form footer and banners read the theme tokens when they sit outside the form (a drawer's footer): the primary button keeps its background.
  - The error summary no longer repeats the field's name when the message already names it.
  - An inline select opens its list under the whole editor, so the field and its keyboard hint stay visible.
  - New default labels: `table.default_title`, `table.default_description` (French in Vue), `calculations.selection`, `calculations.page`, `calculations.all`; the Data menu never shows a raw key.
  - Vue: the read-only lock of the first column follows its label instead of being clipped.

## 3.52.0

### Minor Changes

- a8c583f: Color Kanban lanes like Notion's boards: each lane is tinted with its value's
  color, its title is a colored pill with a dot, its count is tinted and cards
  keep the card surface with an edge of the lane's color. Colors come from a
  per-lane choice (`kanban.lanes[column].colors`), `kanban.groups[].color`, the
  option's `color`, else an automatic palette color; the lane without a value is
  gray. `kanban.laneColors: false` turns it off; the Kanban settings add a
  "Color lanes" checkbox and a color picker per lane, saved with the view, in
  React and Vue, local and server boards. Tag colors are now theme tokens: the
  palette reads `--yayaw-tag-<name>` (hex fallbacks), and values without a color
  take one of those tokens instead of a hue, so a theme recolors tags, options
  and lanes. Lane tints read `--yayaw-kanban-lane-tint`,
  `--yayaw-kanban-lane-tint-dark`, `--yayaw-kanban-lane-border-tint` and
  `--yayaw-kanban-card-surface`.

## 3.51.0

### Minor Changes

- 122d991: Add per-row record subtitle tones, record detail header actions, and optional saved-view count badges to React and Vue.
- b201390: Redesign bulk edit and actions in React and Vue. An added field now starts on "Keep" and changes nothing until an operation is chosen, so adding a field without a value no longer clears it; clearing is an explicit operation. Each field shows a summary of its current values and offers operations by type (`field.bulk.ops`: replace, clear, add/remove on multi-values, add a value or a percentage on numbers, shift dates by N days, append to text), computed on each row's stored value. A preview lists every changed row before applying, a strong confirmation guards large (`table.bulkEdit.confirmAbove`, default 50), clearing and irreversible edits, and the result names refused rows with their reason, a link to the row and "Retry the refused rows". A successful edit offers a grouped undo for 10 seconds (`table.bulkEdit.undo`). Fields with `bulk: false`, `unique` or `readOnly` are left out, and rules reading a field that differs across the selection say which field to choose first. `actions.onBulkUpdate(changes)` saves the batch in one request with a patch per row; `bulkUpdate` and `update` keep working. The bulk bar shows action labels and "Select the N matching the filter" under a search or filter. Bulk actions accept `params` (a form of the same engine) and `check` (ready and blocked rows with their reason, `readyRows` / `readyIds` for the handler, per-row results with retry); row actions accept `confirm` and `params` (`onClick(row, params)`). Shared helpers (`planBulkEdit`, `applyBulkOperation`, `runBulkChanges`, `bulkPrecheck`, ...) and `ActionRunDialog` are exported. Labels are in English and French and overridable through `bulk.editor`.
- e5b6e0f: Include newly visible columns in saved connector mappings and choose raw or displayed values per column in spreadsheet pushes.
- c3acd39: Redesign record forms in React and Vue, with the same shared engine (`utils/form-experience`) and French and English labels.

  - Layout: sections from `field.section` or a column's `group`, a 6-column grid (`field.width`), anchors from three sections or tabs (`sectionNav`), collapsible sections with error counts, `density`, required or optional markers (`requiredMarker`) and rule hints.
  - Errors: an error summary whose links focus the field, focus on the first faulty field after a failed save, server `fieldErrors` on their fields, errors shown once a field is left (default), as it changes or after a save attempt (`validateOn`: `touched`, `change`, `submit`).
  - Session: changed fields marked with Revert, a status line, a Ctrl/⌘+Enter shortcut, a session draft (`draft: "session"`), "Create another" (`createAnother`), steps (`steps`), automatic or immediate saving of edit forms (`saveMode`, `autoSaveDelay`), uncertain saves that lock instead of resending, and sub-objects saved apart (`field.saveSeparately`).
  - Fields: choice controls (`control`: select, combobox, segmented, cards, radio), date shortcuts, follow-up fields (`followUp`), computed and read-only values (`compute`, `readOnly`, shown but not sent), prefill after a choice (`afterChange`), autocomplete and virtual keyboard hints, `optionsPreset` (countries, languages), linked records for table pickers, and inline collection tables with totals, uniqueness, a primary item, templates and reordering.
  - Create from a field's search (`field.create`): similar records first, permission (`canCreate`, "ask a manager"), inline creation or a stacked form, undo.
  - `RecordForm` draws the same form outside a table (React `onSubmit`, Vue `submit`); `useFormSession`, `useFieldCreate` and `useFormUx` (Vue) are exported, with the shared helpers.

  Default changes: closing a changed form (Escape, the close button, an outside click) asks before discarding (`confirmDiscard: false` restores the old behavior; the Cancel button still discards); a create form's primary action says "Create"; a select with more than 7 options, or searchable, opens a search; multi-selects always show chips; table pickers show linked records (`display: "table"` keeps the embedded table); a collection without `columns` whose items are simple fields edits in an inline table (`collectionMode: "dialog"` keeps the dialog). Segmented controls and `requireChanges` (Save inactive until a change) are opt-in.

- 06110c3: Redesign inline editing in React and Vue. Cells now edit in a panel anchored over the cell (`inlineEdit.surface: "popover"`, the default; `"cell"` keeps the former in-cell editor), at least 280 px wide and larger for long text, JSON and custom editors, so rows keep their size. A spreadsheet keyboard moves between cells with the arrows, opens with Enter, F2 or a typed key, saves with Enter, saves and moves with Tab, and cancels with Escape. Booleans flip and save in one click, with no switch left open. Refused values, including the host update's `fieldErrors` (a 422), show a precise, translated message in the panel, block Enter and keep the input. Read-only columns get a lock in the header, and `inlineEdit.hint: "always"` shows the outline at rest. A saved cell lights up, a toast offers Undo (Ctrl/⌘+Z), and slow saves show "Sending…". Pasting a spreadsheet column, dragging the fill handle, or pressing Shift+↓ then Ctrl/⌘+D show a preview ("N values will change") before anything is saved.

  New column options: `inlineEdit.surface`, `hint`, `saveMode` (`"debounce"` or `"confirm"`), `paste`, `fill`, `canEdit(row)`, `validate(value, row)`, `component` (a custom type's own editor, `InlineCustomEditorProps` in React), `onCreateOption(label, { row, signal })` (create an option from a select cell, standing in for a field-level creation hook) and `primary` (the main item of a multi-select). The table options `table.inlineEdit.surface`, `hint`, `saveMode`, `paste`, `fill` and `undo` set the defaults. `InlineEditField` renders the same editor outside a table (record sheet, card). Shared helpers are exported: `resolveInlineEditBehavior`, `inlineCellKeyAction`, `inlineEditorKeyAction`, `parseClipboardColumn`, `parseInlineText`, `summarizeInlineBatch`, `createInlineUndoStack`, `inlineLabel`, `planInlinePaste`, `planInlineFill`, `adjacentInlineCell` and `INLINE_PANEL_MIN_WIDTH`.

  Behavior change: tests or hosts that look for the inline editor inside the row must look in the page, since the editor now opens in the panel; set `surface: "cell"` to keep the former layout.

- bfc05dd: Add a shared layer stack (`--z-*` levels, `LayerProvider`, `useLayerContainer`) so lists, calendars, menus and tooltips open above nested modals, drawers and panels and Escape closes one layer at a time; a value format contract (`defineValueFormat`, `resolveValueFormat`, table `formats` defaults, export and import round trip); and a field kit (`useFieldEditor`, `FormattedInput`, `DateInput`) used by forms and inline editing for locale-formatted numbers and dates, with French and English labels in React and Vue.
- d18e769: Add field types declared once for forms, cells, bulk editing, filters, exports and imports, in React and Vue: amounts with a fixed, per-row or picked currency (`money`), ranges (`range`), a price or a percentage (`priceOrPercent`), numbers in a per-row unit (`measure`), times (`time`), date ranges in one calendar (`dateRange`), dates and times in a zone with clock changes handled (`zonedDateTime`), searchable time zones (`timeZone`), theme or hex colors (`color`), files and images with checks, previews and the host's upload and library hooks (`file`, `image`), sanitized rich text (`richText`), templates with the host's variables (`templateText`), pasted lists (`pastedList`) and free keys with typed values (`keyValue`). Select fields gain ordered choices with a primary one and rich options (flag, avatar, detail), and URL fields can fill other fields with the host's `infer` hook. Options go in `typeOptions`; labels are in English and French.

### Patch Changes

- e6e0d51: Ctrl/⌘+Z in a field, an editor or an open dialog, menu or list no longer undoes the last inline change; those keep their own undo.

## 3.50.0

### Minor Changes

- c0510ca: Add display limits to Gallery, Feed, Map, and File tree, and apply conservative property defaults when saving new List views. Gallery supports separate mobile limits and reveals additional groups on demand.
- 0a8ca25: Name records the way a contact list does, in React and Vue. A column accepts `subtitleColumn` (the value of another column as a second, quieter line) and, outside image columns, `avatar` (the image of `imageColumn`, else initials of the value) before its value. `table.notice` shows one dismissible line above the records with an optional action. Record details accept `suggestion` and `onSuggestion` (found data to apply or dismiss above the fields) and `emptyAction` (empty fields offer an action such as "Add" instead of the empty mark).

## 3.49.0

### Minor Changes

- a6b5503: Support creating tabs in a selected spreadsheet or workbook through the connector's `createChild` callback.

## 3.48.1

### Patch Changes

- 229ace0: Center the fallback icon for missing or broken images in Vue table cells.

## 3.48.0

### Minor Changes

- b0772a8: Add per-view display limits for charts, Kanban, and Calendar, with safe starting values for newly saved views. Report chart category overflow, keep additional Kanban statuses reachable, and load remote lanes only as needed when a lane limit is active.

## 3.47.5

### Patch Changes

- ef41782: Keep bulk action buttons fixed and show their labels after 150 ms of pointer hover. Keep clicks and keyboard focus immediate.

## 3.47.4

### Patch Changes

- ef2eae4: Hide technical columns from the column visibility picker when the host never offers them in the table.

## 3.47.3

### Patch Changes

- f68aab6: Alphabetize filter, sort, grouping and visibility choices once they exceed 12 fields. Configure a different threshold or choose an explicit order with `table.fieldChoiceOrder`. Preserve table order in drag-to-reorder lists and retain the priority of active rules.

## 3.47.2

### Patch Changes

- 22fbeed: Preserve numeric cells in formatted Excel downloads and apply native number formats, including per-row currencies. Allow columns to opt out of raw file exports with `enableRawExport: false`.

## 3.47.1

### Patch Changes

- ba11ec2: Long option lists are searchable sooner and show more options, in both editions. A `select` or `multiSelect` with more than 100 options (`LONG_OPTION_LIST`, was 200) opens the searchable list without `searchable: true`, and every searchable list and quick-filter picker draws its first 300 matches (`OPTION_RENDER_LIMIT`, was 100) before asking to type.

## 3.47.0

### Minor Changes

- 773200d: Connectors can write in a chosen language. A Connect destination's `connector` accepts `languages` (`ConnectorLanguages`: `options`, optional `default` and `headers(locale)`); with two or more options the connector screen shows a "Language" select ("Langue") next to the columns choice, in React and Vue. The choice is saved and sent as the new `ConnectorSettings.locale` to `save`, `push`, `preview` and `sync` (the saved locale when still offered, else `default`, else the first option). Columns that become new target fields, including the columns of a target created with "Create one from this table’s columns…", are proposed under `headers(locale)[column.id]` instead of the interface header; changing the language renames only proposed names the target does not have yet, never its own fields or names chosen otherwise. Connectors without `languages` are unchanged. New label key: `language`.
- 4afc499: Customize built-in row and selection bar actions in React and Vue with `table.rowActionAppearance` and `table.bulkActionAppearance`. Each override can change its label, icon, color, and variant, plus the title, description, and button label for existing confirmations. Application-defined row and bulk actions also accept a CSS color.
- 04b334c: Set `spreadsheetNumberFormat` on a column to write native custom cell number formats without changing numeric values. A string applies to Excel and Google Sheets, or use `{ excel, sheets }` for provider-specific codes. The built-in formatted .xlsx export and the one-way Sheets and Excel connectors apply the format to numeric cells. Excel server export requests and connector push contexts carry the column metadata.

## 3.46.1

### Patch Changes

- bf97b05: In forms, a letter or other printable character typed on the closed button of a searchable select or multiSelect (including one with `searchOptions`) now opens its list with the search started with that character, the search focused and the caret after it, so typing goes on there; before, the list opened with an empty search and the character was lost. Space, Enter and the arrows keep their behavior, and Ctrl, Cmd and Alt shortcuts, IME composition and disabled fields are left alone. In the Vue edition, Tab now also reaches the button of a searchable field, which Reka's combobox had left out of the Tab order.

## 3.46.0

### Minor Changes

- 6cd58a6: Forms save with Cmd+Enter on macOS or Ctrl+Enter elsewhere, from any field, as their save button does, including from the search of a select whose options are open. Enter alone and other modifier combinations keep their usual behavior, and a form that cannot be saved yet (loading, load error, submission in progress) ignores the shortcut. In the Vue edition, Tab in a select's search now goes on to the next field (Shift+Tab back to the select) instead of leaving the form, as the React edition already did.

## 3.45.1

### Patch Changes

- ad7b37b: Save inline multi-select edits when Enter confirms a highlighted option in React and Vue. If Enter creates an option, wait for creation before saving the cell.

## 3.45.0

### Minor Changes

- d5445f8: Add optional monochrome `iconUrl` icons to select options in inline editors, forms, and filters in React and Vue.

### Patch Changes

- f32d2d3: Keep automatic page size stable in scrolling dialogs in React and Vue.

## 3.44.1

### Patch Changes

- 72d96c6: Filter static option labels locally when a column also has an optionsLoader, in quick filters and advanced filters in React and Vue. Keep server results unchanged so searches on other fields still work, and preserve selected values and their labels.

## 3.44.0

### Minor Changes

- c376d83: Add per-tag action menus in React and Vue through `tagActions`. Tags support click, context menu, keyboard and touch activation, with conditional visibility, disabled actions and destructive actions grouped last. Existing `onTagClick` callbacks keep their primary-click behavior when a menu is also configured.

## 3.43.1

### Patch Changes

- 50c8c65: Vue: an inline select with nothing chosen (an empty cell) now saves its first pick, server-searched or not. It closed on the pick without saving it. The React edition already did; both editions now test it.

## 3.43.0

### Minor Changes

- 440a4f9: Show select and multiSelect form fields with searchOptions in a server-backed combobox in React and Vue. Share remote option search with inline editors, respect searchMinLength and searchDebounceMs, resolve selected labels, support option creation, and show loading, empty and error states inside the list.

## 3.42.1

### Patch Changes

- b67e92b: Vue: searchable select lists (form selects of more than 200 options, server-searched selects) open above record drawers and dialogs instead of underneath them.

## 3.42.0

### Minor Changes

- dd34ac0: Add `exportMaxRows` to cap the Export screen in both editions. An export of more matching or selected records stops before any file is written and asks to narrow the filters.

## 3.41.0

### Minor Changes

- 37ef850: Long option lists stay instant in both editions. A `select` or `multiSelect` with more than 200 options opens the searchable list without `searchable: true` (catalogue forms and the inline single-select editor), and every searchable list and quick-filter picker draws its first 100 matches with a line saying how many more typing can reach. New shared exports: `LONG_OPTION_LIST`, `OPTION_RENDER_LIMIT`, `limitOptions()`.
- 057f20d: Add `selectAllMaxRows` to cap "Select all" in both editions. Past the limit, the action stays visible but disabled and asks to narrow the filters, so a table never loads its whole dataset into the browser.

## 3.40.0

### Minor Changes

- 251eaae: Add `onCreate` (React and Vue, `@create` in Vue): the create button and the views' new-row clicks open the host's own create flow (a dialog, a wizard, a page) instead of the built-in form. The button shows without `actions.create`; `table.allowCreate: false` still hides it, and Import keeps `actions.create`.

## 3.39.0

### Minor Changes

- f34f127: Add `table.viewResetPlacement` (React and Vue). The default `"menu"` keeps the Reset view icon in the View settings header; `"toolbar"` shows it as an outline icon button beside the View settings button, at the same level as the other toolbar icons. Phones keep it in the settings sheet.

## 3.38.0

### Minor Changes

- 4a043f5: Quick filters can be a single choice: set `filterSelection: "single"` on a column listed in `table.filterBarColumns`. Its menu offers "All" then the options, stores the chosen value alone (not in an array) and shows it on the trigger ("Status: Sent"). Active quick filters now take the muted background. React and Vue.

## 3.37.2

### Patch Changes

- 9446883: The table's first download is lighter: the bulk actions menu and bulk editor,
  the connector, import, export and schedule panels, and the File tree and Form
  views now load the first time they open. The row actions menu no longer pulls
  an animation library for its icons.
- 29cb386: Quick filters in the filter bar now search a column's `optionsLoader` on the
  server, as the filter menu does: they honour `optionsSearchMinLength` and
  `optionsSearchDebounceMs`, request nothing while closed, show the loading,
  error and minimum-length states, and keep the labels of selected choices.
  Before, such a filter only listed its static options and showed "No results".

## 3.37.1

### Patch Changes

- f3e1e2e: Bulk action feedback (delete, copy, edit, export, select all) now follows the table locale in React and Vue, with French copy and singular/plural forms. Hosts can override each message through `translations.bulk.feedback` (React) or `bulk.feedback.<key>` (Vue). The Vue edition now confirms a library-run bulk delete, as React does.

## 3.37.0

### Minor Changes

- a3747da: Selected and strong surfaces follow the theme in both editions.

  - A linked number that is pressed (`kpiLinks`) is drawn on the theme's `accent` surface with `accent-foreground`, inside a `primary` outline, instead of a 5% tint of `primary`.
  - The selected view tab uses `accent` / `accent-foreground`, and selected rows a softened `accent`, so every selected thing shares one theme surface. With shadcn's neutral theme, where `accent` equals `secondary` and `muted`, they look as before.
  - The bulk action bar is a floating pill on `primary` with `primary-foreground`; its destructive action mixes `destructive` toward `primary-foreground` to stay readable on any primary.
  - Tags: new `info` tone (`--yayaw-info`, else the theme's `--primary`); the `danger` tone follows the theme's `--destructive` when `--yayaw-danger` is not set; tinted tags keep a 4.5:1 text contrast with pale theme colors; `--yayaw-tag-radius` (for pills: `9999px`) and `--yayaw-tag-font-weight` shape every tag.

## 3.36.1

### Patch Changes

- e25955e: Dashboards (`kpiLinks`): a click on the pressed number returns the full-page
  table to its widget's own view (its inline `view`, or the saved view it
  names) instead of clearing every filter: that view's filters after a number's
  filters, the whole view after a number's saved view. A table widget without a
  view of its own still shows no filter. `dashboardKpiLinkRequest` takes the
  view to return to as an optional third argument, given by the new
  `dashboardKpiLinkBase`. React and Vue behave the same.

## 3.36.0

### Minor Changes

- 66a2ea4: Tables show their display modes as a segmented control beside the filter
  chips (two modes or more; `table.displayModeSwitch: false` hides it), and
  `table.createLabel` names the create button, which stays labelled among icon
  actions. `viewRequest` asks a mounted table to show a view.

  Dashboards: edit mode opens with a banner ("Draft", add a widget or a
  section, save) that also offers the host's `onHistory`, `onResetToDefault`
  and `onPublish`; section bars read "Section n · layout". Opt-in:
  `periodInHeader` puts the screen's period beside "Refresh all", and
  `kpiLinks` makes a filtered number toggle its records in the source's
  full-page table.

  Theme: the table, dashboard, calendar, chart and map components read the
  theme's tokens for every state colour. Statuses no token names read
  `--yayaw-success`, `--yayaw-warning`, `--yayaw-highlight` and `--yayaw-file-*`
  (each with a fallback). React and Vue behave the same.

## 3.35.3

### Patch Changes

- 762d8aa: The Vue calculation row now uses the table background on every cell, pinned select and action columns included, instead of a muted band that stopped at the pinned columns, matching React.
- 2d22658: Vue server rendering asks the host for its actions (`getTableActions`) once, in setup. The `serverPrefetch` load no longer evaluates them again after its own awaits, where a host getter built on its framework's context (a Nuxt computed reading the session) has lost it. The browser still follows the getter.

## 3.35.2

### Patch Changes

- 0a8dde8: Keep React column-header menus on the parent table query when tableId differs from tableType, preventing an empty header query from replacing loaded rows.

## 3.35.1

### Patch Changes

- 5a9981f: Long cell text now wraps within a 480px cap instead of widening its column, so sorting or paging no longer pushes the other columns or makes the table overflow, in React and Vue.

## 3.35.0

### Minor Changes

- 4ed100f: Use the themed Select for Vue local inline choices and sort/group property settings instead of operating-system menus. Preserve typed option values, immediate opening, keyboard dismissal and inline validation without new dependencies.

## 3.34.0

### Minor Changes

- 462c312: Restore the active saved view (or configured default) from a reset button beside the view settings close button. Show complete active filter-rule counts beside properties in the filter picker. React and Vue share both behaviors.

  Name List view settings for the displayed properties in English and French.

### Patch Changes

- a69fb1e: Vue forms: the built-in validation messages (required, invalid, min, max) come from the table translations (`form.required`, `form.invalid`, `form.min`, `form.max`), translated in French, instead of fixed English text.

  Keep read-only image previews open while keyboard-focused when a delayed pointer leave fires; Escape and blur still dismiss them.

## 3.33.0

### Minor Changes

- 2598d42: Add `table.groupingScope` to group every row matching the current search, filters and sort instead of only the page shown. With `groupingScope: "all"`, an active grouping loads all matching rows through `actions.list` (100 per request, up to `table.groupingMaxRows`, default 2000), shows them on one page without pagination, and says when the groups stop at the cap. The default `"page"` keeps today's behavior. React and Vue behave alike.
- 8b41949: Make the first column filter directly accessible, keep active filter summaries and their clear action visible, and provide a grouping reset in both editions. Name chart settings correctly in English and French.

  Preview image cells on hover, with keyboard focus and click access for read-only cells, while preserving inline URL editing and missing-image fallbacks. Keep native select options readable in dark themes. React and Vue share the behavior and regression coverage, including deletion of an active saved view and restoration of catalogue defaults.

## 3.32.1

### Patch Changes

- 3d4c4f1: An inline multi-select stays open while its `createOption` runs: moving the focus to a form the host opens from `createOption` no longer commits and closes the editor, which aborted the creation. Once the option is added, the search field takes the focus back.

## 3.32.0

### Minor Changes

- 41f223b: Inline searched `select` and `multiSelect` editors now offer the field's `createOption`: when the search names no existing option, the list ends with "Create "{label}"" (`inline.create_option`). A multi-select adds the created option to the selection; a single select saves it as the whole edit. Failures show in the list and keep the editor open.

## 3.31.2

### Patch Changes

- 6085ba6: Ctrl/Cmd+A selects the rows when the focus is on a row checkbox or radio, in React and Vue: these inputs are selection controls, not editors, so the browser no longer selects the whole page after a click on a Vue row checkbox.
- 545937f: Vue: a record form in a drawer or modal no longer jumps back to its top when a select opens in it, and the select can be used. The dialog appended its form again on each render, which detached it and reset its scroll; it is now attached once. React keeps the form in its dialog and was not affected.

## 3.31.1

### Patch Changes

- c947823: The view settings badge no longer counts the filters and sort of the default view, in React and Vue: a table showing its default view (`table.defaultView` over the catalogue's defaults) has no badge, and the badge counts only the filters and sorts added or changed over it. `viewSettingsBadgeCount` is exported from the table contracts.

## 3.31.0

### Minor Changes

- 05e7e4a: Inline editing: `select` and `multiSelect` form fields with `searchOptions` now edit in the cell, in React and Vue. The editor searches the server as you type (`searchMinLength`, `searchDebounceMs`), keeps the labels of searched choices, labels missing values with `resolveOptions`, and shows search failures in its list. Other field types with `searchOptions` still open the full form.

### Patch Changes

- 3562108: CI, release and registry workflows now run on Node 26, and the dev typings use `@types/node` 26. The Vue test runner disables Node's built-in `localStorage` (on by default since Node 25) so the tests keep using jsdom's storage. No change to the React or Vue components.

## 3.30.0

### Minor Changes

- 1923b02: Add `table.defaultView`: the settings the built-in "Default view" shows over the catalogue's defaults, such as filters on the signed-in user's records. Choosing the default view, resetting it and deleting the active view apply them in React and Vue, and the table starts from them when no link or view sets its state.
- 32820ee: Catalogue form `select` and `multiSelect` fields take `searchable: true`, in React and Vue: a button opens a list that filters as you type (case and accents ignored), one pick shows on the button and several as removable chips. Long option lists such as countries no longer need a custom field. Without the flag, fields render as before.

### Patch Changes

- b708279: Footer calculations no longer load more than 10,000 matching rows in the browser when `actions.aggregate` cannot calculate them, in React and Vue: past that, the list fallback stops after its first page and the footers stay empty. `fetchAllContractRows` takes an optional `maxRows`, and `MAX_CALCULATION_ROWS` is exported from the table contracts.
- b78c80c: Vue: the inline multi-select editor and its list now span the whole cell instead of shrinking to their content.
- 4ec86db: Vue: applying a saved view whose `columnVisibility` does not mention a column now keeps that column's default visibility (`columns.visible`), as React already did. A view saved before a column existed, or listing only some columns, no longer shows columns hidden by default, such as filter-only columns that cannot be hidden from the columns menu.

## 3.29.0

### Minor Changes

- 61cdd31: Enable Notion-style filters by default with a hidden filter row when no rules are present. Replace the legacy native filter controls and support remote option searches in the native rule editor.

### Patch Changes

- 6f891ec: Keep Connect open while external provider pickers or account popups take focus, in React and Vue. Use ID as the default record key while preserving saved key fields.

## 3.28.0

### Minor Changes

- 8ff841b: Support permission-aware server Kanban card moves through the native update action in React and Vue. Retain cards on failed writes, reload authoritative counts and lane pages on success, and offer adjacent-lane keyboard controls. Whole-card mode hides redundant visible grips while retaining keyboard movement. Inline-only tables may move cards through explicitly editable single-value grouping columns, preserving accessor keys and typed option values.

### Patch Changes

- 7e3bdfb: Remove visible card-move arrows from local Vue and remote React/Vue Kanban boards. Focused cards retain keyboard movement through Alt+Shift+Left/Right, and whole-card dragging keeps the board free of redundant grip controls.
- c90448d: Keep Ctrl/Cmd+A on the displayed page without fetching other pages. Resolve shortcuts from page controls while preserving editor and overlay shortcuts.

## 3.27.0

### Minor Changes

- c9104af: Boolean columns take `displayVariant: "switch"` in React and Vue: the cell draws a switch instead of the checkbox mark, an empty value draws it off, and a click on the cell flips and saves it. In Vue the switch stays a switch while the value saves, instead of the checkbox editor appearing for a moment.

## 3.26.0

### Minor Changes

- 8481658: The filter column picker now lives in the view settings' Filter screen: the separate toolbar Filter button is gone, and column menus still open a rule's chip. The date rule editor is redesigned after Notion: a segmented Relative / Exact date / Date range choice, "This / Past / Next" and unit lists for relative periods, and a month calendar that shows the period and picks days. The density picker is a real segmented radio group with arrow-key navigation. The former filter components (`AdvancedFilterPanel`, `EnhancedFilterChip`, `FilterPresetsPanel`, `ModernAddFilterDropdown`, the per-type filters, `useFilterPresets`) are removed; saved views replace presets. React and Vue.

## 3.25.0

### Minor Changes

- c6d3900: Cell actions accept `placement: "start"` to draw before the cell's value, in React and Vue.
- 37f1131: A `date` column listed in `table.filterBarColumns` now gets a period filter in the filter bar, in React and Vue: any date, the relative choices of date rules (this month, last 30 days…), or days from / to. The period is kept as one advanced filter rule, so it also filters charts, calendars and the other display modes that have no column headers, and hosts receive it as any date rule.
- 745cb7d: Footer calculations are read-only until the viewer turns on the new View settings switch "Edit calculations" (not saved, off on each visit), which replaces the "Footer calculations" shown/hidden toggle: off, the footer shows each column's calculation as plain text and no "Calculate" button. Developers can freeze calculations with `lockCalculation` on a column or `table.lockCalculations` for every column. New translation keys: React `menu.edit_calculations`, `menu.edit_calculations_on`, `menu.edit_calculations_off`; Vue `editCalculations`, `editCalculationsOn`, `editCalculationsOff`. React and Vue.
- 0768f1c: The display mode is now chosen as in Notion, in the view menu and the view settings, in React and Vue: a "Display mode" row showing the current mode opens a screen of layout tiles, three per row, the mode's icon over its name, the current one marked. Wide screens used to show a dropdown, which hid the available layouts behind a click; touch drawers already had buttons and now get the same tiles.
- 70f8478: The filter menu now works like Notion's, in React and Vue. A **Filter** button in the toolbar adds a rule from a searchable list of columns; each rule shows as a chip under the toolbar with its own editor (operators by column type, then the value), and an advanced filter combines rules with And / Or. Date rules offer relative periods (today, this week, last 30 days…), rolling periods such as `$last2Weeks` or `$next3Months`, an exact day or a range. `table.toolbarDateFilter: "<dateColumn>"` keeps one date column's period in the toolbar, with the days it covers today ("This month · Oct 1 – Oct 31"). Typed text and numbers filter once typing pauses, on Enter or on leaving the field. Incomplete rules stay as chips but never reach the query or a saved view. New translation keys live under `filters.menu.*` and `filters.menu.operators.*`. Vue's `AdvancedFilters` and `FilterRule` components are replaced by the new menu.

### Patch Changes

- 6c888ab: Table view: the planning button after the first cell, which opens the task dialog, only shows when the planning allows date, hierarchy or dependency edits. A read-only planning no longer shows a button that opens a dialog with nothing to edit. In Vue, the button is now the Gantt icon with a "Planning" tooltip, on the cell's line, as in React.

## 3.24.0

### Minor Changes

- fae27f9: Footer calculations now follow the selection, in React and Vue: while rows are selected, each footer shows its calculation over the selected rows, labelled with their number ("Sum · Selection (2)"), per currency as before. The result's tooltip gives the other scopes: the page shown when the matching rows span several pages, and every matching row under a selection. New translation keys: `calculations.selection`, `calculations.page` and `calculations.all` (React `calcSelection`, `calcPage`, `calcAllRows`).
- 8420838: The calendar and map modes are no longer offered on a table without a `date` (calendar) or `location` (map) column, in React and Vue. They used to open on an empty view; a host can now list every display mode on every table and let each table offer only the modes its columns can feed. A saved view or URL asking for a withheld mode falls back to the default mode, as for any mode the table does not offer.

### Patch Changes

- cdfdd84: An editable boolean cell now toggles on its first click, in React and Vue. The click used to open the editor without changing the value, so a second click was needed; the new value is saved as any inline edit (React keeps the switch open with its autosave delay, Vue saves at once as its checkbox does).

  In Vue, the click that opens a cell editor no longer reaches the row: with `rowClickMode: "activate"`, clicking a boolean mark used to open the record over the editor, because the editor replaced the clicked mark before the row's guard saw it.

## 3.23.0

### Minor Changes

- f25b002: Add `tagItem` and `onTagClick` to React and Vue tag columns. `tagItem(value, row)` gives each tag its label, a semantic tone (`neutral`, `success`, `warning`, `danger`, from the theme's `--yayaw-success`/`--yayaw-warning`/`--yayaw-danger`), an icon and a tooltip from the row's data, and values may be records. `onTagClick(value, row)` draws each tag as a button whose clicks never reach the row, inline editing or drag. Hosts no longer need a `cellRenderer` for data-driven tags.

## 3.22.0

### Minor Changes

- 14e45b8: Calendar events can show more than their title, in React and Vue. `calendar.cardColumnIds` lists the columns shown under the title, one line each, formatted as the table shows them (option labels, currencies, dates), and `calendar.showCardLabels` prefixes each line with its column label. Users choose both in the calendar's view settings ("Fields" and "Show labels", as on Kanban cards), and saved views keep them. Without `cardColumnIds`, events keep their one-line title.
- 91fea3d: `displayVariant: "avatars"` shows the values of a `select` or `multiSelect` column as people, in React and Vue: each option's new `image` (a photo), or its initials, overlapping, with the option's label in a tooltip and for screen readers. Past four people, three show and "+N" names the others.

### Patch Changes

- 495e55e: The multi-selection action bar always floats over the page, at the bottom of the viewport (or at its top with `table.bulkActionsPosition: "top"`), and no longer drops under the table or into the pagination footer when the table's end is in view. React and Vue.
- 23a169e: The connector screen keeps a long "Connected as …" account name on one cut line, with the full name on hover, instead of widening the screen past its menu (React and Vue).

## 3.21.0

### Minor Changes

- 2330884: Connector screens can work with the person's own account and the provider's picker, in React and Vue. `connector.account` (`status`, `connect`, `disconnect?`) shows "Connect your account" until the account is connected, then "Connected as …" with Disconnect; `connector.pickTarget` adds a "Browse…" button whose picker returns the target. Both are optional; existing connectors are unchanged.

### Patch Changes

- 948a2d6: Exports write the value of a column's `accessorFn` instead of the row field named after the column, in React and Vue. Server exports (`actions.exportFile`) still receive only the column's serializable settings.

## 3.20.4

### Patch Changes

- 0ddff9d: Add `table.bulkActionsPosition: "bottom" | "top"` (default `"bottom"`) and `table.bulkActionsTopOffset` (px, default 24) in React and Vue. With `"top"`, the multi-selection action bar is pinned to the top of the screen instead of under the table or at the bottom of the screen, for short screens where the bottom bar gets cut off; the offset clears a fixed application header.
- 570ac6c: Show a tooltip on every icon-only toolbar control in React and Vue: Vue's View settings and Data menus, the view tabs' New view and View actions buttons, and the compact search, facets, view and add-item buttons now name themselves on hover and keyboard focus.

## 3.20.3

### Patch Changes

- ef8992d: Automatic page size no longer stops at the rows above an unusually tall row: a row counts for at most twice the median row height, and the rest scrolls inside the table (React and Vue).

## 3.20.2

### Patch Changes

- 4c66b73: Vue: starting an inline edit no longer references the `HTMLSelectElement` global, so it also runs where no DOM globals exist (Node tests, server-side contract checks).

## 3.20.1

### Patch Changes

- e294308: Vue: clicking an inline-editable single select cell now opens its option list right away, like the React edition, instead of needing a second click.
- 1d65790: Vue: number columns are end-aligned in the header, the cells (custom cell renderers included) and the footer, matching the React edition.

## 3.20.0

### Minor Changes

- 2b8acca: Inline-editable cells now start editing on a single click anywhere in the cell, show a pointer cursor, and show a hover icon named after their editor (pencil, chevron, checklist, tag, `#`, calendar, link, pin, braces) in a small chip floating over the cell's end, so the cell never resizes. Boolean cells show no icon. React and Vue, with the shared `inlineEditorIcon` contract.

### Patch Changes

- fc306dc: Center the select-all checkbox in the selection column header. It sat 2px low and touched the header's bottom border in 2XS. React and Vue.

## 3.19.0

### Minor Changes

- f08a3c5: Date and time columns: set `withTime: true` on a `date` column (or a form field) to hold ISO 8601 instants. Cells show the date and time in the locale (the `dateTime` preset unless the column sets its own), forms and inline edits use a date and time input in the column's `timeZone` and save the instant in UTC, sorting compares instants, filters compare the instant's day in that zone, and exports keep the time.

  Relative date filters: a date rule's value can be `$today`, `$yesterday`, `$tomorrow`, `$thisWeek`, `$lastWeek`, `$nextWeek`, `$thisMonth`, `$lastMonth`, `$nextMonth`, `$thisYear`, `$lastNDays` or `$nextNDays` (for example `{ "columnId": "due", "operator": "between", "values": "$thisWeek" }`), with "before today" and "after today" through `before` / `after` and `$today`. The filter menus offer them by name, saved views, links and `table.defaultFilters` keep them as tokens, and the table resolves them to days in `table.timeZone` before calling `list`, `aggregate` or facet counts. Weeks start on the new `table.weekStartsOn` (0 to 6), else on the locale's first day. Servers that run saved queries later can call `resolveFilterTokens()`.

  Viewer filter: a rule whose value is `$viewer` matches the new `table.viewerId` set by the host (for example "assigned to me"); without it, `$viewer` reaches the server unchanged for it to replace with the signed-in user.

- 27eec6a: Two instances of one table on a page (`instanceId`) no longer share state:

  - Saved views: each instance starts from its own `initialViews`, active view and default view (`initialFavoriteViewId`, `initialActiveViewId`) instead of the first instance's, while both still list the table's saved views; a view saved, updated, deleted or moved in one instance shows in the other. Without `instanceId`, nothing changes.
  - File tree: the open folder is kept under `<instanceId>-folder` instead of `<tableId>-folder`, so each instance opens and links its own folder.

- 2648f74: Record details and deletions, in React and Vue:

  - Typed delete confirmation: `table.deleteConfirmation: { type: "typed", match?: "title" | "column" | "text", column?, text?, bulkMatch?: "count" | "text", caseSensitive? }` keeps the row, bulk and record Delete buttons disabled until the user types the record's title, a column's value, a fixed word or the number of selected records. `details.deleteConfirmation` overrides it for the record view.
  - Related lists: `details.sections` accepts `{ kind: "related", source, foreignKey, localKey?, columns, sort?, limit?, empty?, rows?, open?, add?, collapsed? }`. Records come from static `rows` or the host's `details.loadRelated(section, row, query)`, loaded once the section is open and visible; "Open" and "Add" call `details.onRelatedAction`.
  - Host extensions: `details.renderField` and `details.renderSection` (React) and the `#detail-field` and `#record-section-<id>` slots (Vue) render host-defined fields and `{ kind: "custom" }` sections, e.g. custom fields stored in a JSON column.

- ee98b24: Calendar events can end after a duration instead of an end column: the calendar view settings accept `durationColumn` (a number in `durationUnit`, `"minutes"` by default, `"hours"` or `"days"`, or an ISO 8601 duration such as `"PT1H30M"`) and `defaultDuration`. Moving an event keeps its duration; stretching it writes the duration back, never an end.

  Amounts in several currencies are no longer summed together: `numberFormat.currencyColumn` names the field holding each row's currency, cells read in their row's currency, and footer calculations (and React group subtotals) show one total per currency, such as "€1,200.00 · $300.00". `numberFormat.currencyConversion` (`{ currency, rates, convert?, display? }`) shows a single converted total, and `actions.aggregate` receives `currencyColumns` and may answer `byCurrency` amounts.

- ad24395: Kanban lanes per view: `kanban.lanes` keeps the lane order and hidden lanes of each grouping column (`{ "status": { "order": ["won", "lead"], "hidden": ["lost"] } }`). Saved views carry it, so switching views switches lanes; `table.kanban.lanes` sets the default. The Kanban settings show, hide, reorder and reset the lanes, and server boards arrange their lanes the same way. React and Vue.

  Initials avatars: `avatar` (`true` or `{ nameColumn, imageColumn, shape }`) shows initials with a stable color where a record has no image, on image columns (table cells and card properties), before Kanban and List titles (with the record's image when it has one), and on Gallery cards without an image. Decorative beside a shown name, labelled with the name in cells. React and Vue.

## 3.18.0

### Minor Changes

- 3f53466: Add the Microsoft Excel connector (`yayaw-table-connector-microsoft-excel` and its Vue copy): push and two-way sync with a worksheet of an `.xlsx` workbook in OneDrive or SharePoint through Microsoft Graph. The host owns the Microsoft sign-in and passes an access token or a refresh function.

## 3.17.0

### Minor Changes

- 09ed712: Add cell actions to React and Vue columns. `cellActions` draws small controls after a cell's value (an icon or a label, an optional count, a link or a click handler, revealed always or on hover) and `copyable` adds a copy action. They take the density's control size and text in the grid, List, Kanban and Gallery views, and keep their clicks away from the row, inline editing and drag. Hosts no longer need buttons in a `cellRenderer`, which ignored the density.
- 3d408d8: Show which cells edit in place, in React and Vue. Hovering an inline-editable cell now draws a field (page background and a thin inset border); cells that pick a value (select, multi-select, date, location) also show a chevron. Vue cells gain the "Double-click or press Enter to edit" hint React already had (`inline.edit_hint`, with a French label). Read-only cells look unchanged.

## 3.16.0

### Minor Changes

- 30ec337: Data › Import reads JSON as well as CSV, in React and Vue: a `.json`, `.jsonl` or `.ndjson` file or pasted text holding an array of objects, an object with one list of objects (`{ "records": [...] }`), or JSON Lines. Nested objects become dot-path columns (`address.city`), lists of plain values join with ", ", and invalid JSON shows a translated error with its line (and column when available). Host sources may also answer JSON text. The "CSV file" labels now read "CSV or JSON file"; hosts overriding `import.sourceCsv`, `import.dropHint`, `import.sourceCsvHint` or `import.pasteLabel` keep their text. New label keys: `jsonError`, `jsonErrorLine`, `jsonErrorAt`, `jsonNotRecords`.

### Patch Changes

- 5b8168d: List view (React and Vue): the line title now keeps priority over its properties. On narrow screens a long property such as an email truncates first instead of squeezing the title to a few letters: the title keeps its natural width, properties shrink three times faster and never take more than 60% of the line. Start-aligned properties still follow the title.

## 3.15.0

### Minor Changes

- c02c2da: Widen the table density scale and make text follow it. A new 2XS density (`extra-extra-small`) joins the toolbar, and rows now span 20px (2XS) to 72px (2XL) instead of 28px to 64px. Cell, header, group, editor, and list text steps from 10px to 18px with the density; M is unchanged. Saved views using XS, S, L, XL, or 2XL keep their density value but render with the new sizes.

## 3.14.0

### Minor Changes

- 23b1f43: Saved views (React and Vue): the view menu starts with the current view's display mode, so an existing view's layout changes from its chevron menu. The change marks the view modified, and **Save changes** keeps it. With URL sync, choosing a view or **Reset view** now adds a browser history entry when it changes the URL: Back returns to the filters, sort and columns it replaced. Other table writes still replace the current entry. Vue's `applyView` and `reset` accept `{ history: "push" }` for the same behavior from host code.

### Patch Changes

- ca7b06e: URL sync (React and Vue): the URL now carries only what differs from the table's defaults.

  - Column visibility only lists the columns shown or hidden differently, and a link's visibility is merged over the defaults.
  - Order and pinning leave out the locked `select` and `actions` columns.
  - The page size is not written while it is automatic.

  Before this, every change wrote the whole column state, about 1.5 kB of JSON. Pages send their URL as the Referer of every request, and a host's WAF read `"select"` … `"accountManagers"` in it as SQL injection and banned users' IPs. Old full links still read, and React rewrites them in the compact form.

## 3.13.0

### Minor Changes

- 1a33720: Vue: URL state for server-rendered tables. With `syncUrl`, the table now reads the URL during setup instead of on mount. The new `urlSearch` prop carries the request's query string to the server (in Nuxt: `useRequestURL().search`). The server then renders and prefetches the link's state, and the browser hydrates that same state without loading the page again. Without `urlSearch`, behavior is unchanged except that the browser applies the link's state before its first render. React already reads the URL on the server through nuqs. With URL sync on, Vue also starts from `initialView` when the URL carries none of the table's state: a host's default view and a link's state both render on the server. React still ignores `initialView` with URL sync on.

## 3.12.0

### Minor Changes

- b51ccad: The record's activity in the edit form (React and Vue). When `details` supplies `activity` or `history`, editing a record shows the record view's **Details | Activity** tabs. The fields and footer sit on the first tab and stay mounted while the activity shows. The timeline on the second tab has the same undo buttons as the record view. After a successful undo, the table refreshes and the fields reload from the refreshed row. Creating, bulk editing and tables without an activity log keep the plain form.

  The timeline is now one shared component (`RecordActivity`) used by both the record view and the form. A tab panel kept mounted while hidden stays hidden whatever its own display.

### Patch Changes

- ccc3a25: Keyboard shortcuts (React and Vue): a table rendered inside a dialog now handles Ctrl/Cmd+A, Z, Shift+Z, Y and D. The dialog that hosts the table counts as its page. Any other overlay still keeps its own shortcuts: an edit form, a menu or a listbox, whether inside the table or portaled above it.

## 3.11.0

### Minor Changes

- 9154b61: Export improvements, in React and Vue alike.

  - **`enableExport: false` (column)** keeps a column in the table: it never appears in the Export screen's Visible, All and "Choose columns" lists, the `actions.exportFile` request, the bulk CSV, the `columns` a Connect destination receives, or the connector screen's Visible and All mapping lists. It used to be ignored.
  - **Choose columns**: the Export screen's Columns setting offers a third choice, a checklist of the exportable columns in display order, checked for the visible ones, with "Select all" and "Select none". The CSV, the printed PDF and the `exportFile` request write exactly the checked columns in that order (`ExportSettings.columns: "custom"` with `columnIds`). Export stays disabled, with an announced hint, while no column is checked.
  - **French labels**: every Export screen label (`exportScreen.*`, now with `columnsCustom`, `columnsChoice`, `columnsSelectAll`, `columnsSelectNone`, `columnsEmpty`, `records`, `recordsOne`, `yes`, `no`) has a built-in French version (`exportLabels`), and the PDF subtitle counts records with the locale's plural rule ("1 record", "0 enregistrement", "12 enregistrements"). Host translations keep overriding them.
  - **Yes and No**: as displayed (and in the PDF), boolean columns read "Yes"/"No" ("Oui"/"Non"), overridable with `exportScreen.yes` and `exportScreen.no`; a boolean column with `options` keeps their labels, and Raw keeps `true`/`false`.
  - **Safe CSV**: both browser CSV writers (the Export screen and the bulk CSV) put an apostrophe before text starting with `=`, `+`, `-`, `@`, a tab or a carriage return, so spreadsheets do not run it as a formula. Numbers are left alone: number values, numeric text in `number` columns and their displayed text ("-12", "1 234,5"). The Vue bulk CSV now starts with the UTF-8 BOM, as the other writers do.
  - **`table.exportCsvSeparator`** (`","` by default, `";"` for French Excel, or `"\t"`) separates the cells of both browser CSV writers.
  - **The default file name includes the active saved view** in both editions (`projects-active-items-2026-10-02`), as `defaultExportFileName` documented.

  **Migration.** None required. Exported text that starts with `=`, `+`, `-`, `@`, a tab or a carriage return now begins with an apostrophe; hosts parsing the browser CSV should expect it.

- d6367a9: Add the optional Excel items, `yayaw-table-excel` (React) and `yayaw-table-vue-excel` (Vue): a dependency-free `.xlsx` writer, `writeXlsx`, for `table.excelWriter`. With it, the Export screen offers Excel without `actions.exportFile` and writes the file in the browser from the same cells as the CSV (as displayed or raw, the chosen columns): one worksheet named after the table, a bold header row, numbers as numeric cells, other values as text, in a store-only ZIP. `actions.exportFile`, when provided, still builds every format on the server.

  ```ts
  import { writeXlsx } from "@/components/ui/yayaw-table-excel/xlsx-writer"; // Vue: @/components/ui/yayaw-table-vue/excel/xlsx-writer

  table: {
    excelWriter: writeXlsx;
  }
  ```

- 763a3ba: Record activity undo and redo (React and Vue):
  - a newer change that was undone since no longer blocks undoing an older change of the same fields, so repeated Ctrl/Cmd+Z walks a field back one change at a time;
  - Ctrl/Cmd+Shift+Z and Ctrl+Y redo the newest undo through the new opt-in `onRedoActivity(row, undoEvent)` handler. A redo appends an event with `redoes: undoEvent.id` (new optional `DetailActivity.redoes`); new labels `redoSuccess`, `redoError` and `redoUnavailable`.

## 3.10.0

### Minor Changes

- f89fc9a: Group the Gantt timeline by one column in React and Vue. The view's first grouping level (from the view menu, saved views, URLs or the host's default) heads each group with the column's value as the table shows it, a task count and a read-only bar spanning its scheduled tasks; groups collapse independently of parent tasks. With `planning.hierarchy`, root tasks are grouped and their descendants stay under them; dependencies to tasks in a collapsed group are hidden like those of collapsed children.
- a00e3ea: Add `table.kanban.dragFromCard` (default `false`) to React and Vue. With `allowDragUpdate`, a mouse or touch press anywhere on a Kanban card starts a drag, not only on its grip handle; a short click or tap still opens the record, and checkboxes, links and menus inside the card keep their own behavior. React keeps keyboard dragging on the handle; Vue keeps its move buttons.

  Vue Kanban cards now show a grip handle and, by default, drag only from it, like React. Set `dragFromCard: true` to restore the previous whole-card drag.

- f0ed9cf: Add validated display-only metric conversions for saved charts and dashboard KPIs in React and Vue. Configure a positive scale, optional offset, literal unit and precision with `valueFormat`, or `lineValueFormat` for a combo chart's second metric. Values remain raw in storage, queries, filters, sorting, shares and comparisons; editors preserve conversions when changing other settings.
- 7266501: Server rendering in any starting state, the same view, page and date contracts in React and Vue.

  - **Vue `serverPrefetch`**: the table loads its first page during the server rendering (`onServerPrefetch`), with its tag catalogs, in the state it starts from (the default view or `initialView`), and renders the rows. Pass the request's `queryClient` and dehydrate it into the page: the browser hydrates the rows without a second `list` while the client's `staleTime` holds them fresh. A server failure renders the loading state and the browser loads the page. Without `serverPrefetch`, the server renders the loading state and requests nothing (rows, footers, facets, tags, folders, server boards and renderer modes used to start requests nobody awaited).
  - **A fresh starting page in the `queryClient` is current (Vue)**: a table whose client holds its starting page fresh (its `staleTime`, 0 by default, so nothing changes by default) shows it without a request, as React's `useQuery` does.
  - **`initialFavoriteViewId` and `initialViewsLoaded` (React and Vue)**: the host's views and favorite are the whole list; the view manager starts loaded and asks neither `views.list` nor `views.getFavorite` on mount. A view the table already shows is not selected again (Vue loaded its rows twice).
  - **`initialView.pageIndex` (React and Vue)** opens another page than the first.
  - **`table.timeZone` (React and Vue)**: date columns without a `timeZone` of their own take the table's, so the server and the browser show the same times.
  - **A smaller first page without a request (React and Vue)**: on the first page, a smaller page size of the same query (automatic page size measuring fewer rows than were rendered) shows the first rows already loaded; a larger one loads.
  - **Vue reads browser state on mount**: the column drag preference (with the view order and the favorite fallback, already read on mount), and mounts renderer display modes (Feed, Calendar, Chart, Map, File tree, Form) right after hydration.
  - **Vue hydration**: the empty header of the actions column no longer breaks the hydration of the column menus.

  **Migration.** None required. Nuxt hosts register the table in a universal plugin (not `.client`) to render it on the server; see the Vue README's server rendering section.

## 3.9.4

### Patch Changes

- 3dcfc0a: Align dashboard widgets and editors with the shared settings hierarchy in React and Vue. Simplify card surfaces, preserve long titles in narrow layouts, prioritize KPI figures over optional sparklines in narrow cards, group widget settings after the title, use the shared checkbox controls, and keep dialog headings and actions visible while fields scroll. Saved dashboard documents remain compatible.

## 3.9.3

### Patch Changes

- b1747ce: Keep invalid and incomplete location drafts in React and Vue validation state so record forms, public forms and inline edits cannot save an older valid location. Preserve drafts during navigation, apply controlled resets, normalize pasted coordinates into their visible inputs, and retain optional/required Clear behavior.

## 3.9.2

### Patch Changes

- 0d225ed: React starts a table in its configured `columns.order`, as Vue does, and writes nothing to the URL until the user changes something.

  - **The configured column order (React).** The table showed its columns in definition order and ignored `columns.order`. It now shows the listed columns first, in that order, then the others in definition order, with the selection column first and the actions column last. The Properties menu and the bulk export follow the same order.
  - **Favorite and default views on arrival (React).** Right after mounting, the table wrote its column order to the URL (`<tableId>-order`). When `columns.order` differed from the definitions, that write looked like a change by the user, so the favorite or default view never applied. The table now writes its column order only once the user moves a column.
  - **Back and forward (React)** show the column order each URL names. Before, the table wrote its previous order back to the URL.
  - **Applying a saved view or hiding a column no longer remounts the React table.**

- 6153acc: Vue sets only what the URL changed on back and forward, as React does, so the same query no longer loads the rows and the display modes again.

  Reading the URL on back or forward set every value again, as new objects, even when the URL had not changed or only the column order had. The table then loaded its page again, and the File tree, Feed, Calendar, Chart and Map reloaded with the new rows: a File tree listed its root and every open folder again. A value now changes only when it differs from the current one, compared as JSON once read the way the table keeps it. On arrival the table still writes its whole state to the URL once.

## 3.9.1

### Patch Changes

- afe71e0: React follows the page rules Vue already had, and a query that does not change keeps its page in both editions.

  - **A new query starts on the first page (React).** A search, a column or advanced filter, or a sort changed in the table now returns to the first page, written in the same URL update as the new query. Before, a search from the second page showed an empty table and kept `<tableId>-page` in the URL. A link's page is still kept on arrival and on back and forward.
  - **A page past the last one moves to the last page (React)** once `list` answers, whether it comes from an old link or rows were removed since. The table shows as loading until then. Before, it showed an empty page without pagination.
  - **Repeating the current query keeps the page (React and Vue).** Choosing the current sort again (the column menu's "Ascending" on an ascending column) or a search that differs only by surrounding spaces no longer returns Vue to the first page.
  - With a table id containing `sort` or `filters`, React wrote the search or the sort to the wrong URL key. Each now goes to its own key.

  **Hosts.** Answer a `page` past the last one with `meta.totalCount` and `meta.pageCount` and no rows, not an error. Both editions then move to the last page those counts give and ask `list` for it.

- ac5802f: React display modes keep the same page rows until the data changes, as in Vue.

  - **No reload without new data** (React): the page rows the table hands display modes (`context.rows`) were a new array at many renders: every render while no page was loaded, and every time the column order (`<tableId>-order`) was written or read again, which the table does itself after mounting. Each new array moved `context.revision`, so the File tree, Feed, Calendar, Chart and Map loaded their records again (the File tree: one list call per loaded folder, or every row when the host ignores scopes). The rows are now the page the query returned, the same array until the data changes.
  - **Row order** (React): the table sorted the page rows by `<tableId>-order`, which holds column ids, so a row whose id equals a column id moved to the top. Rows keep the order `list` returns, as in Vue; a manual row order stays a sort (`__manual`).
  - The `getRowId` option of `useTableUrlData` (React) is deprecated and ignored: rows are no longer sorted.

- 2664d40: A table requests its first page once and mounts its view once, in both editions.

  - **React mounts the view once, with the first page.** React derived its filters with an asynchronous query, so the page query started one render late: the first render showed an empty table that the loading state then replaced, and every view mounted twice. The File tree listed its root and each folder it opens twice at load, and the renderer context's `revision` started over. The table now shows its loading state from the first render until the first page answers, then mounts the view with the rows. Without `initialData`, the server renders that loading state too, instead of the empty state.
  - **Vue views load their data once at load, and once per search.** The renderer context's `revision` moved when the first page arrived and when the URL read on mount set equal values, so the File tree listed its root three times and each folder it opens twice, and loaded a search's matches twice. `revision` now moves for a new query or list, and for new rows of the query shown (a mutation, a form submit, another page).

  **Custom renderers.** Load at mount, then again when `revision` or the query in `listParams` changes. In Vue, `revision` no longer moves while the first page loads.

- fbb49b6: Vue keeps the page a link opens on, as React does. A link such as `?<tableId>-page=1` showed the first page and lost the key from the URL, because reading the link's search, filters and sort counted as a new query; back and forward returned to the first page too. A search, filter or sort changed in the table, a saved view, clearing the filters and resetting the view still start on the first page.

## 3.9.0

### Minor Changes

- fabea4c: Dashboards get their screen editor, the same in React and Vue, and tables report their view.

  - **Tables report their view**: React `DataTable` takes `onViewConfigChange(config)`; Vue `YayawDataTable` emits `view-config-change` and exposes `getViewConfig()`; `ToolbarActionContext.getViewConfig()` in both. The config is `canonicalViewConfig()` (new in `view-config.ts`): saved-view settings sanitized like `sanitizeViewConfig`, without the `select` and `actions` columns, keys in one order. It is reported when the table starts and after each change, once per distinct view.
  - **Sections**: "Add section" (a grid of cards, full width). In edit mode each section has a bar with its title and a menu (Move up, Move down, "Add widget here", Remove, confirmed when the section holds widgets). Widgets move to another section from their menu ("Move to section").
  - **The widget dialog** replaces the add-widget dialog, to add and to edit, in three steps: what (a number, a view, a table page, a note, the host's blocks by group and placement), the source (the host's catalogue from `sources.list()`, searched and grouped, unavailable sources disabled with their reason), the settings (the default, a saved or a custom view; the number and overflow fields; the title; a block's `settings` component, or its props as JSON checked by the block's `validateProps`).
  - **"Edit view…"**: a near full-screen dialog whose editor is the source's live table (toolbar, filters, sort, columns, every mode's settings; no URL sync, saved views, selection or writes). "Apply" stores its last report, sanitized, in `widget.view`, without the page size unless it changed; closing with changes asks first.
  - **"Use a copy of this view"** turns a saved view into the widget's inline view; **"Make the current view the screen default"** stores a full-page table's current view.
  - **Saving**: "Done" checks the document with `validateDashboard` and the host's blocks. Errors keep edit mode and are listed by widget, section or filter; nothing is saved.
  - **Loading**: the editor is a chunk of its own, imported when edit mode starts; readers never download it.
  - The rules are pure, in the new server-safe `dashboard-editor-model.ts` (synced to Vue). `dashboard-schema.ts` adds `checkDashboardBlockProps` and exports `dashboardAcceptedSections`; `addDashboardWidget` and `moveWidgetToSection` take `blocks`. EN/FR labels for the editor.
  - The React item now needs shadcn `alert-dialog` and `command`.

  **Migration.** React's `AddWidgetDialog` (`dashboard-dialogs.tsx`) and Vue's `DashboardAddWidget.vue` are replaced by the widget dialog. `ToolbarActionContext` has `getViewConfig()`: code that builds the context itself (tests) adds it. See `docs/DASHBOARD-SCREENS.md`.

- 3ad81b9: A facet panel beside the records, "New folder" and a folder filter in every view, and blocks that set a screen's filters, the same in React and Vue.

  - **Facet panel** (`table.facets`): `{ columns, position?: "left" | "right", defaultOpen?, limit?, showCounts?, showZero?, width? }`, a column being an id or `{ id, label?, limit?, sort?, showEmpty? }`. Select and tag columns, multi-select and tags columns, booleans and a file tree's parent column (folders, with "Root") list their values with their numbers of records, in every display mode but the Form view. A click writes the rule the filter menus write (`isAnyOf`; `contains` for lists; `isEmpty` alone for "No value"), ANDed with the others: it is view state, in the URL and saved views, listed in the filter menus. "Clear" per facet, "Clear all", "Show N more", a search past the limit, arrow keys; a toolbar button hides and shows the panel, which phones open as a sheet. While a view matches any rule (OR), the facets say so and leave it alone. Tables with facets show the advanced filter menu.
  - **Counts** ask `actions.aggregate` as charts do (`groupBy: [{ columnId }]`, `metrics: [{ fn: "count" }]`), for the view's search and filters without the facet's own rule; without it, the rows `list` returns (2,000 at most, with a notice beyond), or the table's own rows (Vue `data`). The rules are pure, in the new server-safe `utils/facets-model.ts` (synced to Vue); `aggregateFacetRows()` answers facet requests in memory.
  - **Folders in every view**: a table whose rows form a file tree gets "New folder" in the toolbar of its other views (not the File tree, the Form view or Gantt): a name and a searchable parent folder (the root first, each folder with its location), through `actions.tree.createFolder`, else `create`, with the File tree's naming rules and `canCreateFolder`. Its parent column filters with a folder picker in the filter menus: folders (`isAnyOf` with their ids) or the root (`isEmpty`). `table.filetree.newFolderAction: false` and `folderFilter: false` turn them off. Folders load once with `list({ scope: { kind: "subtree", parentId: null } })` (and a kind rule), else the capped all-rows loader. Shared rules: the new server-safe `utils/folder-directory.ts`.
  - **Blocks set screen filters**: dashboard block props gain `setFilter(filterId, value)`, which changes a filter exactly as the filter bar does and answers `{ ok: true, value }` or `{ ok: false, code: "unknownFilter" | "invalidValue", message }` (a select value among the filter's options, days in order or a known preset for a date range), and `filterRules(tableId, { exclude? })`, the rules the screen's filters give a source. Pure helpers: `checkDashboardFilterValue`, `dashboardSourceFilterRules`.
  - **Facet list block**: `createFacetBlock({ filterId, tableId, column, actions?, label?, layout? })` (React `dashboard-facet-block.tsx`, Vue `dashboard/dashboard-facet-block.ts`) lists a column's values with their numbers of records under the screen's other filters; a click sets the select filter, "All" clears it. Shared rules in `dashboard-facets.ts`.
  - **Demos**: `?example=products` (facets on category and tags), the assets demo (facets on folders and kinds, closed at first; "New folder" and the folder filter in the gallery and the table), and `?example=screen` (a "Sections" facet list driving the Pages table through a "Section" filter).
  - **Translations**: facets read `facets.<key>` (English and French built in); the folder dialog and picker read `filetree.<key>` (new: `rootFolder`, `parentFolder`, `inFolder`, `noFolders`, `createFailed`); the facet list block's labels are in the dashboard's English and French labels.

  **Migration.** None required. `DashboardBlockProps` has two new members (`setFilter`, `filterRules`): code that renders block components itself (tests) passes them.

- 408e711: Tags columns backed by the host's tag catalog, the same in React and Vue.

  - **Tags columns**: `tags: true` (or `{ create?, manage?, bulk? }`) on a `multiSelect` (a list of tag ids) or `select` (one id) column. With the new optional `actions.tags` (`list`, `create`, `update`, `merge`, `remove`, each called with `{ tableId, tableType, columnId }`), the column's options are the host's catalog, loaded once per table and column and cached: cells, cards, the Feed, filters, grouping and the record view show the tags' names and colors. Without `actions.tags`, static `options` work as before.
  - **Create on the fly**: the tag picker (inline cells, record form fields bound to a tags column, bulk dialogs) searches names without case or accents and offers "Create “name”", which creates, selects and caches the tag. Colored chips, full keyboard support.
  - **Bulk "Add tags" and "Remove tags"** in the bulk bar (tags columns holding lists, with `allowBulkEdit` and `bulkUpdate` or `update`): an optimistic patch of the selection; rows that fail are restored and stay selected. `bulkUpdate` receives each group of rows' resulting lists by default, or one `{ [field]: { add, remove } }` patch with `tags: { bulk: "patch" }`, applied on the server with `applyTagPatch()`.
  - **"Manage tags"** in the column menu: rename, recolor from a palette (`TAG_COLOR_NAMES`; hosts may store any CSS color), merge into another tag, delete with the number of records using the tag (one `aggregate` call grouped by the column). `table.canManageTags: false` or `tags: { manage: false }` hide it.
  - Tag colors: `tagAppearance()` takes a tag's own color (a palette name or a CSS color) over `tagColorMap` and the automatic hue; filter menus show tag swatches.
  - Facets: a tags column in `table.facets` lists the catalog's tag names, each counted once per record, and a click filters with `contains`. The Assets demo adds a Tags facet.
  - The shared, server-safe `tag-catalog.ts` (synced to Vue) holds the contract types and helpers (`resolveTagColumn`, `tagColumnsOf`, `normalizeTagList`, `tagOptions`, `applyTagPatch`, `isTagPatch`, `mergeTagValue`, `removeTagValue`, `tagUsageRequest`, `tagUsageCounts`, `tagLabels`), exported by both editions. EN/FR labels, overridable with `tags.<key>` translations.
  - Vue editable cells no longer open the record view on a single click, as in React: double-click or Enter edits them.
  - The React item's `useBulkActions().completeBulkEdit` takes the targets whose rows it deselects (optional).
  - File tree: when the host ignores the tree's scopes, the tree built in the browser no longer stays on "Loading…" if new page rows arrive during its first load (React and Vue share the fix).

- 5bdb9c6: Each user orders their saved views, and the tabs' overflow is an icon, the same in React and Vue.

  - **Move left, Move right**: the view menu moves the current saved view one step ("Move up" and "Move down" where the menu lists the views: phones, `viewTabs: false`). At an end an action stays focusable but inactive, so the focus stays on it, and each move is announced to screen readers ("View “Sales” moved to position 3 of 6"). The order applies to the tabs, the "…" list and the view menu. System views and the default view (`isDefault`, such as a dashboard screen's default) stay first; views the order does not name (new ones) come last.
  - **Contract**: optional `actions.views.setOrder({ tableId, tableType, viewIds })` → `{ success, data: { viewIds } }`, with every view the user orders, first to last. `list` answers `order` (the ids `setOrder` last received) or lists the views in that order. Without `setOrder`, the order stays in localStorage under `yayaw-table-view-order:<JSON [tableType, tableId]>`, like the favorite.
  - The rules are pure, in the new server-safe `utils/view-order.ts` (synced to Vue): `orderViews(views, order)` sorts views the table's way, also on a host's server. New types: `SetTableViewOrderInput`, `TableViewListResult` (`{ data, order? }`) and `LocalTableViewActions`.
  - **"…" instead of "More ⌄"**: the overflow is an icon-only button (Lucide `Ellipsis`) named "More views" ("Plus de vues"), with the same tooltip, next to the chevron that opens the view menu. Its menu shows full view names.
  - **Phones**: the Vue view menu's rows are 44px touch targets, as in React.
  - **Translations**: `views.more` (Vue `moreViews`) is now "More views" / "Plus de vues", the button's name. New keys, English and French in Vue: React `views.moveLeft`, `views.moveRight`, `views.moveUp`, `views.moveDown`, `views.moved` (`{name}`, `{position}`, `{count}`), `views.orderError`; Vue `moveViewLeft`, `moveViewRight`, `moveViewUp`, `moveViewDown`, `viewMoved`, `viewOrderError`. React falls back to English when a host's translations lack them.

  **Migration.** None required. Hosts that translate `views.more` (Vue `moreViews`) translate it as "More views": it now names an icon button. `createLocalTableViewActions()` returns `LocalTableViewActions` (without `setOrder`); code typing it `Required<TableViewActions>` uses the new type.

## 3.8.0

### Minor Changes

- 514c324: Dashboards become screens: JSON version 2, its validator and the tools hosts need on their servers, in React and Vue.

  - **Grammar** (`dashboard-schema.ts`, shared and server-safe): `{ version: 2, id, name, description?, sections, widgets, filters }`. Sections are grids of cards (`{ type: "grid", layout }`, the version 1 grid) or full-width flows (`{ type: "flow", widgetIds }`); widgets are `view`, `kpi`, `note`, `table` (flows only) or `block` (a host block with JSON `props`); a widget's inline `view` (a saved view's config) can replace its `viewId`; names, titles and filter labels are a text or `{ en, fr }`, like form texts.
  - **Validation**: `validateDashboard(input, { limits?, blocks? })` reads versions 0, 1 and 2, writes version 2, never throws, and returns `{ dashboard, issues, ok, migratedFrom }`; each issue has a code, a severity (errors lost something, warnings are repairs) and a JSON path. It drops unknown widget types (a new widget or section type bumps the version), refuses newer versions, removes unknown keys, caps sizes (`DASHBOARD_LIMITS`: 12 sections, 50 widgets, 12 filters, 256 KB), slugifies invalid ids and remaps their references, moves orphan and misplaced widgets, prefers inline views to saved ones, and deep-copies block props before the host's `validateProps`. `normalizeDashboard` stays the lenient reading.
  - **Tools**: `checkDashboardReferences` (sources, views, columns, display modes and blocks against what the user may see), `dashboardJsonSchema` (a JSON Schema for AI tool inputs, with the host's sources and blocks), `canonicalDashboardJson` and `dashboardFingerprint` (SHA-256, synchronous, in browsers and on servers), and builders (`createDashboard`, `addDashboardSection`, `addDashboardWidget`, `removeDashboardWidget`, `moveWidgetToSection`, `moveDashboardWidget`, `resizeDashboardWidget`, `applyDashboardSectionLayout`).
  - **Sources** (`dashboard-sources.ts`): source summaries, the lazy `DashboardSources` contract and `createDashboardSourceLoader` (cached, shared concurrent loads, unavailable sources kept, failed ones retried, `tables` first).
  - **View settings** (`utils/view-config.ts` in the table): `sanitizeViewConfig` strictly sanitizes saved-view settings (unknown keys removed at every level, sizes capped, values type-checked before each mode's normalizer, hostile JSON harmless).
  - **Rendering**: `YayawDashboard` renders sections in order: a grid section is its own gridstack grid; a flow section stacks widgets at full width and their natural height (record views keep their pagination, charts take a 16:10 body). Inline views, localized titles and section titles render in both editions; `table` and `block` widgets show "Not available yet" (`dashboard.notAvailableYet`) until the next release. "Done" saves version 2.
  - Grid layout helpers moved to `dashboard-layout.ts`; `dashboard-model.ts` still exports them.

  **Migration.** `Dashboard` is now version 2. Type version 1 literals as `DashboardV1` (or `unknown` when read from storage); `dashboard.layout` is now a grid section's `layout`. `applyGridLayout(section, items)` takes a section: use `applyDashboardSectionLayout(dashboard, sectionId, items)` for a document. Hosts storing dashboards receive version 2 on save and must upgrade every reader first: version 3.7 refuses version 2 documents. See `docs/DASHBOARD-SCREENS.md`.

- 999ed28: Dashboards render admin screens, in React and Vue: sources loaded on demand, host blocks and full-page tables.

  - **`sources`**: a lazy catalogue (`list`, `load`) read through `createDashboardSourceLoader`; `tables` stays and wins. Only the sources the screen's widgets read load. Widgets show "Loading…", an error with Retry, a muted notice for an unavailable source (the host's message, else its reason: forbidden, not configured, not found) or "Unavailable block" for a block key the host lacks; these widgets stay in the document and in edit mode, and are saved as they are. `unavailableWidgets: "hide"` leaves them out of the view, grids closing their gaps, for display only.
  - **`blocks`**: the host's registry, `Record<key, DashboardBlock>`. `DashboardBlock` extends the pure `DashboardBlockSchema` (`label`, `description`, `group`, `placement`, `defaultSize`, `defaultProps`, `validateProps`, `propsSchema`) with `component` and an optional `settings` component. Blocks receive `{ widgetId, props, size?, editing, locale, revision, filters, refresh(tableId?), openView? }`; a failing block stays in its widget; a block rendering nothing collapses in a flow and stays an empty card in a grid.
  - **Full-page `table` widgets** render the source's `DataTable` / `YayawDataTable` with its toolbar, saved views, selection and URL sync, without a card (an edit bar in edit mode). `DashboardTableSource` gains `tableProps` and `renderTable(props)` (host code, never stored). The widget's inline view is a system default view `screen:<dashboardId>:<widgetId>` (`isDashboardViewId`), after the reader's favorite; the screen's first table keeps the list page's URL keys, the others use their widget id; screen filters reach it as `requiredFilters`.
  - **Refresh**: "Refresh all" reloads every widget (React invalidates full-page tables' queries; Vue's `YayawDataTable` now exposes `refresh()`); changes made in a full-page table (`withMutationSignal`) reload the other widgets of its source and the blocks.
  - **New props**: `dashboard` (a document to show; `actions` is then optional), `showTitle`, `syncUrl`, and `openView(tableId, viewId, context?: { view })`.
  - **Filters**: the values readers pick are view state, kept in the URL (`<dashboardId>.<filterId>`), never written to the document, whose `value` is the default; edit mode sets the defaults. Date ranges offer relative periods (last 7, 30 and 90 days, this month, last month, this year), stored as `{ preset }` and sent as days resolved in the reader's time zone.
  - **`meta.notice`**: a `list` or `aggregate` answer carrying `meta.notice` (`{ code?, message? }`) shows a muted notice instead of empty data.
  - Titles: `dashboardWidgetTitle` names full-page tables after their source and blocks after their label. Headings: the screen `h2`, sections `h3`, widgets `h3` or `h4`.
  - Demo `?example=screen` ("Content admin") in both editions.

  **Migration.** `DashboardBlockDefinition` (unreleased) is now `DashboardBlockSchema` (alias kept) and a block's `name` is its `label`. Filter values picked in view mode no longer change the document nor call `onChange`: they stay in the URL. The `dashboard.notAvailableYet` label is gone. See `docs/DASHBOARD-SCREENS.md`.

- 206e578: Date filters send calendar days (`YYYY-MM-DD`) instead of instants, in React and Vue.

  - **Values.** Every date operator compares whole days, so date rule values are days: one day, or `[first, last]` for `between` (ordered, both days included), for date and timestamp columns alike. React's date filter (calendar, compact chip, and the Today, Yesterday, Last 7 days, Last 30 days and This month shortcuts) now writes days, like Vue's native date inputs. It used to write the instant of the viewer's local midnight (`2026-09-24T22:00:00.000Z` for 25 September in Paris), which a server without the viewer's time zone read as the wrong day, and timestamp ranges lost their last day. `list`, `aggregate`, exports, URLs and saved views now carry days in both editions.
  - **Older links, saved views and presets** that hold instants keep filtering the same days: both editions read them as the viewer's days when they read a URL, apply a view or a preset, or commit a rule, and an older saved view is not marked modified.
  - **Local filtering** (Vue's `data`, client fallbacks, React's `clientFilterFunctions.date` and `useAdvancedFilters`) compares the record's day in the viewer's time zone with the rule's days. React's client date filter no longer drops the last day of a range or throws on day strings.
  - **Shared helpers** in `utils/date-filter-days.ts` (both registries, pure and safe on a server): `calendarDay`, `isCalendarDay`, `dateFilterDays`, `normalizeDateFilterRule`, `normalizeDateFilterRules` (options `timeZone` and `isDateColumn`), `todayCalendarDay`, `addCalendarDays` and `calendarDayToLocalDate`.

  **Migration.** Servers now receive `YYYY-MM-DD` values in date rules. Compare `date` fields with the day; on timestamp fields, cover `[start of the day, start of the next day)` in the zone you choose. Views saved by older versions keep their instants until they are saved again: code that reads them without a browser (MCP reads, scheduled connector pushes) should pass their rules through `normalizeDateFilterRules(rules, { timeZone })` with the zone of the person who saved them. React types: `FilterValues<"date">` is now `CalendarDay | [CalendarDay, CalendarDay]` (`CalendarDay` is a `YYYY-MM-DD` string); `DateFilter` and `CompactDateFilter` call `onValueChange` with days and still read older values; `DateRangeShortcuts` calls `onSelect` with days; `getDefaultFilterValue` returns today's day. Hosts that build date rules with `Date` objects should pass days instead (older `Date` values are still read as the viewer's days).

### Patch Changes

- 5c47ed1: React/Vue parity fixes for grouping and Gantt titles:

  - Table grouping by a date column now always groups by calendar month, headed with the month's name, in both editions — also when the column has an `accessorKey` or `accessorFn` (React grouped those by exact value, Vue always did).
  - Kanban lanes, Gallery sections and List sections head records without a value "No value" ("Aucune valeur" in French) in both editions; Vue Kanban and Gallery showed "Unassigned", and a Vue Kanban card moved to that lane now writes `""` like React instead of the string "Unassigned".
  - Without `gantt.titleColumn`, the Vue Gantt titles tasks with the first visible data column, like React, instead of the first column definition.

## 3.7.0

### Minor Changes

- 4283387: Add area, bars-and-line and funnel charts to the Chart view in React and Vue.

  - **Area** (`type: "area"`): one area per series, `stacking: "stacked"` (default), `"percent"` (shares of 100 %, ticks 0–100 %, tables and tooltips show "2 (50%)") or `"none"` (overlapping); date buckets, cumulative totals, sort and top N as for lines. `curve: "smooth" | "linear"` (default smooth) applies to lines, areas and the combo's line.
  - **Bars and line** (`type: "combo"`): bars for `metric`/`metricColumn` and a line for the new `lineMetric`/`lineMetricColumn` (default count) over a category or date x axis, with a legend for both. When the two metrics have different units (from their columns' number formats: count, currency, percent, unit, number) the line gets a right axis with the same number of steps as the left one. `actions.aggregate` receives both metrics in one request (`metrics: [bars, line]`); hosts answering fewer values than metrics fall back to the rows `list` returns, like hosts without `aggregate`.
  - **Funnel** (`type: "funnel"`): one stage per value of a select column in option order, overridable with `stageOrder` (drag a stage, or its arrows, in the settings panel); each stage shows its value (count or metric), its share of the first stage and its conversion from the previous one. The same SVG in both editions, from the shared `chartFunnelLayout` geometry: stages side by side on wide charts, stacked from top to bottom on narrow ones (phones, small dashboard widgets). A button over each stage shows its records; "Show as table" lists stage, value, % of first and conversion.
  - Settings are saved with views and in `<tableId>-chart` like the other chart settings; views saved before keep their charts. New labels (`chart.typeArea`, `chart.typeCombo`, `chart.typeFunnel`, `chart.stacking…`, `chart.curve…`, `chart.barMetric…`, `chart.lineMetric…`, `chart.comboOf`, `chart.stageOrder…`, `chart.moveStageUp`/`Down`, `chart.stage`, `chart.shareOfFirst`, `chart.conversion`, `chart.ofFirst`, `chart.fromPrevious`, `chart.funnelHint`) have English and French defaults.
  - **Click to filter** writes the rules the filter menus write for the column: yes/no groups are select rules on `true`/`false` (they were `isTrue`/`isFalse` rules of a `boolean` type that hosts and saved views could drop), email and link groups text rules, empty groups `isEmpty` of the column's filter type. React's filter menus show yes/no and number values of such rules as their choices. Clicking anywhere in a category's band selects it in areas and bars-and-line charts; React reads the category under a tap or a quick click.
  - Vue charts now shrink with their container (dashboard widgets, phones).
  - On narrow charts, line and area x labels that would overlap are skipped (React) or hidden (Vue), and horizontal bars keep room past the longest bar for its value label (`chartBarLabelRoom`), in both editions.

- 43eb678: Dashboards avoid inner scrollbars in React and Vue: widgets show what fits their height, charts fill their widget and numbers compare periods.

  - View widgets take `settings.overflow`: `"fit"` (default) or `"scroll"`. Fit tables, lists, galleries, boards and feeds have no pagination, load enough records to fill the widget (`dashboardFitPageSize`, or the view's own page size) and hide the records, board lanes and table columns that do not fit (shared `dashboard-fit.ts`, re-run on resize and content changes); a footer reads "+N more · View all" (`dashboard.moreCount`, `dashboard.viewAll`) and opens the full view through `openView`. Scroll keeps the view's pagination inside a scrolling widget. Widgets never show row selection; only scrolling record widgets keep pagination.
  - Table rows, list lines, gallery and board cards now carry `data-row-id` (as feed posts did), board lanes `data-kanban-lane` and boards `data-kanban-board`, in both editions. React's `KanbanBoard` passes extra attributes to its lane and `KanbanCard` takes `itemAttributes`.
  - Charts get a `fill` setting (dashboards set it on their widgets): the chart takes its size container's height, drops its title, table toggle and hint, and `chartFillLayout` (shared) places the legend beside, under or out of the chart, keeps data labels and the value axis only when they fit and thins category labels.
  - Number widgets are drawn by the dashboard (no chart renderer needed) and take `dateColumn`, `compare: { period: "previous", days?, better? }` and `sparkline: { bucket?, buckets? }`: "+12% vs previous period" with an up/down tone (the dashboard's date range on the date column sets the period, else the last `days` days), and a trend line over the last buckets, in the column's number format. The widget picker offers them (with whether a rise or a fall is good), and "Records that do not fit" for views.
  - New widgets take a size by type and display mode (numbers 1×1, notes 1×2, tables, lists, charts and maps 2×2, boards, galleries, calendars, feeds and forms 2×3, file trees 1×3, Gantt 4×3); phones stack widgets: numbers and notes take their content's height, charts a 16:10 body from the phone's width, record widgets keep their rows' height. Number cards are compact so a row's figures line up; outside edit mode filters are compact buttons naming their filter.
  - `YayawDashboard` takes `tableTranslations` (the page's table labels) and passes it, with `locale`, to every widget, so a French page no longer shows English pagination in its widgets.
  - The "Projects overview" demo is rebuilt on its own data (dates follow today): four numbers (revenue with comparison and trend, projects, needs attention, due this week), revenue by month, revenue by category, projects by status, top projects and open tasks, without a scrollbar at 1280×800; `?lang=fr` shows it in French.

- c33f3a2: Lazy loading for the Feed view in React and Vue.

  - **Infinite scroll by default**: `infiniteScroll` now defaults to `true` (a table's `table.feed` or a view sets it to `false` to keep "Load more"). The next page from `actions.list` loads when the end of the feed comes within one screen of the viewport, or of the nearest scrolling ancestor such as a dashboard widget. Pages load one request at a time and stop at the last one ("You're all caught up"). A failed page keeps the posts shown, says so and pauses loading until "Retry". The "Load more" button stays as the accessible fallback: in the tab order and shown when focused, visible without IntersectionObserver, with `infiniteScroll` off and after an error. A polite live region announces each page ("10 more posts loaded, 30 shown."). When the last page removes the button, focus moves to the first new post. With `prefers-reduced-motion` nothing animates. Views saved with `infiniteScroll: false` keep the button; hosts relying on the old default add `infiniteScroll: false` to `table.feed`.
  - **Lazy media**: images use `loading="lazy"`, `decoding="async"`, `width`/`height` and fixed-ratio boxes, so nothing shifts when they load. Media items follow the gallery media contract (`{ url, type, mimeType, poster, alt, tracks }`): videos show their poster with native controls, never autoplay and load nothing before they play (`preload="none"` with a poster, `"metadata"` without), with caption tracks. When `table.gallery.media.enabled` covers the feed's media column, the source it resolves is used (`getMedia`, type, MIME type and poster columns).
  - **Windowing for long feeds**: past 60 loaded posts, only the posts near the viewport render; the others keep their measured height (cached per record), so the scroll position holds and `aria-posinset`/`aria-setsize` keep the order. The focused post and posts playing a video stay rendered, and "Show more" is kept per record. `table.feed.windowing` sets another threshold, or `false` renders every post (e.g. for the browser's find in page). `aria-setsize` uses the host's `totalCount` while pages remain.
  - **Code splitting**: the Feed view loads with the first feed shown (React `lazy` + `Suspense`, Vue `defineAsyncComponent`), with the feed's skeleton as the fallback, like the Chart and Map views.
  - Shared `utils/feed-controller.ts` (the pages store both editions subscribe to) and `utils/feed-dom.ts` (scroll root, end observer, window tracker), synced to Vue. New labels `feed.loadMoreError`, `feed.loadedOne`, `feed.loadedMany` and `feed.video` (English and French).
  - React: the table's pagination is hidden in Feed mode, as in Vue, and the table no longer fails without IntersectionObserver.
  - Both demos add `?example=feed`: 120 posts loaded as you scroll (`&fail-page=N`, `&delay=ms` to try errors and loading states).

- 283593b: Form views are edited in a near full-screen form builder, in React and Vue, and forms no longer ask system or read-only columns.

  - **Form builder**: "Edit form" above the Form view (or in View settings → Form, now a summary of the form) opens a dialog with the form's outline on the left (questions, sections, consents, hidden fields and the columns not asked; drag the grip or press Alt + ↑ / ↓ to reorder, "Add" for a column, a section, a consent or a hidden field), a live preview in the middle in the language and layout being edited (nothing is sent; "Show as closed" previews the closed message), and the selected item's properties on the right, a question's conditions included. The top bar has the layout, the languages ("Editing", "Add language"), the form's settings, "Share form" and Save. Changes stay in the builder until Save; closing with unsaved changes asks first. On phones the builder fills the screen with Questions, Preview and Properties tabs. A view's `editButton: false` hides "Edit form" above its form.
  - **Columns a form may ask**: forms never ask columns a host flags `form: false`, `readonly`, `readOnly`, `editable: false`, `computed`, `system` or `hidden`, nor the metadata ids tables commonly carry (`id`, `createdAt`, `updatedBy`…); `form: true` opts a column in. When the host declares the table's create form (`getFormConfig`), forms ask only its fields (`formFields` in the renderer contexts). Saved questions on other columns are no longer asked, and public snapshots built on the server leave them out too.
  - The side panel's conditions dialog is gone: conditions are edited in the builder's properties.

- 9db1944: Forms in several languages, with a GDPR consent question and hidden context fields, in React and Vue.

  - **Localized texts**: every form text (title, description, question label, help, placeholder and the new option labels, section texts, submit label, success message and the new closed message) is a plain string, as before, or one string per language (`{ en: "Name", fr: "Nom" }`). `YayawTableForm`'s `locale` picks the version: the exact locale, its language, the form's `defaultLocale`, then the text's own default (the column name, a built-in label) or else the first version available. Plain strings stay valid; nothing is migrated. `table.form.locales` lists the host's languages. Form settings gain an "Editing" language switcher with "Add language" and "Default language", and every text shows "Missing translation" while it is not translated; the Form view can preview each language.
  - **Consent**: a `consent` question (bound to no column) is a required checkbox whose statement may carry one link (`{link}`, e.g. the privacy policy) and a `version`. An unchecked box blocks the response; rules cannot hide it; in steps it shows where it is placed or on the last step (the review). Accepted consents reach the host as `metadata.consents` (`id`, `version`, the statement in the response's language, `acceptedAt` set by the server).
  - **Hidden fields**: `hidden` questions read a URL parameter (`utm_source`…), the page address, the referrer, the language or a fixed text, into a column (checked by its type) or `metadata.context`. The server treats them as untrusted: only the snapshot's sources, text only, capped; page and referrer addresses are kept without their query and fragment.
  - **Server contract**: `onSubmit(values, meta)` now receives `meta.consents`, `meta.fields`, `meta.locale` and `meta.metadata`; hosts pass the first three to `acceptPublicFormResponse(snapshot, values, meta)`, which also returns `metadata`, and may add what their server knows with `withFormServerContext(accepted, { pageId, revision, formToken })`. Snapshots keep hidden field columns and fixed texts server-side (`hiddenFields`, `hiddenColumns`).
  - **Types**: `FormItem` also covers consents and hidden fields (narrow with `isFormQuestion`), `ResolvedFormItem` gains a consent kind and `FormStep` its `consents`. Public forms whose settings add a consent need the host to forward `meta.consents`.

- 3506394: A format set on a column now applies wherever the field shows, in React and Vue alike.

  - **Everywhere**: footer calculations (sums, averages, medians, extremes and ranges keep the column's format; counts and `percent_*` shares stay plain), table and card group headings, Kanban lane titles, calendar event titles, Gantt bars and the planning dialog, chart day and week buckets and number groups, dashboard date chips, feed titles, dates and group headings, map marker titles and popups (with `hour12`), file tree date and number columns, the record view (every field, activity included), filter chips and the date filter button, Form view dates, the Import preview (now "as the table will show them"), Export "as displayed" (option labels of `tag` columns, dynamic types, `hour12`) and connector previews and conflicts (option labels, number and date formats, places instead of "[object Object]").
  - **React table cells** honour a date column's `dateFormat` (a pattern wins over the preset, as in Vue) and its `timeZone` and `hour12`; date columns without a preset take `table.dateDisplayPreset`, as Vue's `defineTableConfig` did. An empty number cell shows "-" instead of 0.
  - **One precedence rule** for both editions and every surface: a column's `dateFormat` pattern wins over its `dateDisplayPreset`, which wins over `table.dateDisplayPreset`; the column's `timeZone` and `hour12` apply to all of them.
  - **Dates**: `timeZone` applies to `dateFormat` patterns too, date-only values are calendar days that no zone shifts, an unknown zone shows local time and an invalid pattern falls back to the preset. The `"locale"` number preset keeps two decimals at most on every surface; a `prefix`, `suffix` or separator keeps its spaces as stored (`" kg"`).
  - **New shared helpers**: `formatColumnNumber`, `formatColumnDate`, `formatColumnDay`, `formatColumnValue`, `formatColumnCalculation`, `columnDateFormat`, `columnDayFormat`, `datePartOfPattern` (`value-format`), `fieldText` (`table-contracts`) and `planningFormatters` (`planning/format`, passed as `PlanningSurfaceOptions.formatters`). `calendarEvents`, `mapMarkers`, `groupFeedRows`, `chartBucketLabel`, `formatRelativeDate` and `dashboardDateRangeText` take the columns (and locale) as new optional arguments; `DetailField.format`, `ColumnFilterConfig.numberFormat`, `EnhancedFilterChip`'s `config` and the column formats of `ExportColumn`, `ConnectorColumn`, `ImportColumn`, `FormColumn` and `DashboardColumn` are new optional fields.
  - **Server contracts stay raw**: `actions.exportFile` requests now also carry each column's type, options and formats and the table `locale`, so a file built "as displayed" can match the table. React footers accept primitive `aggregate` results (formatted with the column) besides `{ raw, label }`, like Vue.
  - **Visible changes**: chart day/week labels and dashboard date chips read the date column's format (the table default is the short date, e.g. "Week of 8/31/26"); record details, footers and Kanban lanes show currencies, percents and units; Vue footers round shares ("33%") and date footers show the column's format. The list fallback of React footers reads the column's accessor.

### Patch Changes

- 9840456: Show a host's initial rows at once when the table starts from `columns.sort`.

  - **Initial rows under the configured sort** (React regression from 3.6.1): since React starts from `columns.sort`, a table given both `columns.sort` and `initialData` (a server-rendered first page) ignored those rows, because they were used only when no sort was set. The server rendered no rows and the client showed skeletons until its first request. The configured sort now counts as the table's default state: the rows render on the server and in the first client render, then the first page loads again once on mount in that sort, as in Vue.
  - **`initialDataSort`** (React and Vue, optional): the sort the host produced `initialData` with. When it is `columns.sort` (`[]` for a table without one) and the table starts there, the rows are current and neither edition requests that page on mount. Hosts that order their first page by `columns.sort` can pass it to skip that request.

- f42b3c7: A view named by the host or by a link opens on arrival without waiting for the favorite.

  - **`initialActiveViewId`** (React and Vue): the view is applied once the saved views are loaded, without waiting for `actions.views.getFavorite`. In React, the column order the table writes to the URL right after mounting (`<tableId>-order`) used to count as "URL state" and cancel the initial view whenever the favorite answered later, which was every remote favorite. React now reads the incoming URL once on mount, as Vue does.
  - **`?view=<id>` links** (React): a link that names only a saved view now applies that view's settings (display mode, filters, sort…), as Vue already did. It used to select the view's tab while the table kept its default settings.

- 611d80f: Pinned optional items install the core of the same version.

  - **Versioned registry snapshots**: optional items (calendar, chart, dashboard and map, React and Vue) declared the table through its latest URL, even inside `r/vX.Y.Z/`. Installing a pinned optional item therefore also pulled the latest core and could overwrite a pinned core with another version. Snapshots now pin those dependencies to their own version (`r/vX.Y.Z/yayaw-table.json`, `r/vX.Y.Z/yayaw-table-vue.json`). Latest files and each item's `meta.registryUrl` are unchanged, and `release:verify` checks the pinned snapshot. Published snapshots up to v3.6.1 keep their previous content.

- d72fa4f: React's bulk Copy calls the host's `actions.bulkCopy`, as Vue does.

  - **Bulk Copy** (React): without `onBulkCopy`, Copy now sends the selected ids to `actions.bulkCopy(ids)` and refreshes the table after a success. It previously ignored that action and always copied the rows as JSON to the clipboard, so hosts that duplicate records server-side (like Vue users of the same host) got a clipboard copy instead. The JSON clipboard copy remains the fallback when neither `onBulkCopy` nor `actions.bulkCopy` exists; Vue hides Copy in that case.

- d9b253c: Install every shadcn component the React table uses.

  - **Missing registry dependencies** (React registry): the table imports shadcn's `card` (Kanban cards) and `combobox` (inline cell editing) but its registry item did not declare them, so a clean `shadcn add` of the table did not install them and the project did not compile until they were added by hand. Both are now declared.
  - **Inline type imports** (React registry): two type annotations still imported the table through the `@/components/ui/yayaw-table` alias. They now use relative paths like every other import, so projects with other aliases type-check.
  - **Build guard**: the registry build now fails when an item imports a shadcn component it does not declare, so this cannot regress unnoticed.

- eb2ff48: Add an agent skill so coding agents (Claude Code, Codex) integrate YaYaw Table correctly. `skills/yayaw-table/SKILL.md` gives the decision guide (install, minimal React and Vue setup, `TableConfig`, display modes, server contracts, scopes, forms, connectors, parity) and routes to the installed types; `references/` covers install and pinned versions with SHA-256 verification, configuration, display modes and dashboards, every action contract with its fallback, forms and public form security, connectors and the sync engine, testing, and pitfalls. The README explains how to copy it into `.claude/skills/`, `~/.claude/skills/` or `.codex/skills/`.

  `bun run skill:check`, now part of `bun run check`, validates the skill against the code: frontmatter, relative and repository links, and tables that must list exactly the display modes, column types, filter operators, list scope kinds, registry items and action and connector contract members the code declares, plus the `actions.*` names, helpers, paths and imports it mentions. The table itself is unchanged.

## 3.6.1

### Patch Changes

- eb76d25: Start React tables from `columns.sort`, as Vue does, and document self-hosting MapLibre's worker with its shared file.

  - **Default sort parity**: React now starts from the configured `columns.sort` when neither the URL nor a view sets a sort, in every mode (table, Kanban, Gallery, Gantt…), and its reset returns to it, as Vue already did. It used to start with no sort, so a host that orders by id when nothing is sorted showed React by id and Vue by the configured column. Without `columns.sort` both editions send no sort and keep the order `list` returns (Feed still asks for its date column, newest first).
  - **Map worker**: MapLibre 6's `maplibre-gl-worker.mjs` imports `./maplibre-gl-shared.mjs` from its own folder. A self-hosted `table.map.workerUrl` needs both files from `node_modules/maplibre-gl/dist/` in the same folder; the README, registry notes and `workerUrl` docs say so.

## 3.6.0

### Minor Changes

- 7cd1676: Add Notion-like dashboards to React and Vue as optional registry items (`yayaw-table-dashboard`, `yayaw-table-vue-dashboard`): `YayawDashboard` shows widgets on a 4-column grid, each a saved view of any table in its display mode (table, list, board, gallery, calendar, chart, form), a number (a number chart over a table or a view) or a note (host `renderMarkdown`, plain text by default). Both editions use gridstack.js (the items list `gridstack`), loaded with the first desktop grid; phones stack the widgets in one column without drag.

  - Contract: `actions.dashboards` stores dashboards (`list`, `load`, `save`, `remove`); `tables: Record<tableId, { config, actions, views?, name? }>` lists the tables widgets can show. Dashboard JSON is `{ version: 1, id, name, layout: [{ widgetId, x, y, w, h }], widgets: [{ id, type, tableId?, viewId?, title?, settings }], filters }`; the shared `dashboard-model.ts` (synced to Vue) normalizes it, repairs layouts, migrates version-less JSON (react-grid-layout `i` keys) and refuses newer versions.
  - Edit mode (`canEdit`): drag and resize handles, a widget menu with keyboard alternatives (Move left/right/up/down, Wider/Narrower, Taller/Shorter, Remove), "Add widget" (a table's saved view, a number or a note), dashboard filters, rename; "Done" saves through `dashboards.save`. "Refresh all" reloads every widget; "Open full view" calls the host's `openView(tableId, viewId)`.
  - Dashboard filters (date range, select) apply per table column ("Applies to Projects › Due, Tasks › Deadline"). Each widget's `list` and `aggregate` requests receive the rules joined (AND) to the view's own filters, and alone as `requiredFilters`, which hosts must AND (views matching any rule keep their own `advancedFilters`).
  - Each widget is its own table instance: URL sync off, private state, compact chrome, its own loading, error (with Retry) and empty states. EN/FR labels, overridable as `dashboard.<key>`.
  - Tables gain two additive props in both editions: `instanceId` scopes an instance's URL keys (`<instanceId>-view`, `<instanceId>-historyIndex`, `<instanceId>-…` instead of `view`, `historyIndex` and `<tableId>-…`; in React also its atoms, in a store of its own) so several tables share a page, and `initialView` starts an instance with URL sync off from a saved view before its first request. Without them nothing changes.
  - Vue number charts now render (the figure and what it counts), as in React.
  - Dashboard filters use the library's controls: the Form view's popover calendar (range mode) for date ranges, and an option dropdown with "All" and the options as tags for select filters. The React item now also lists the shadcn `calendar` and `popover` components.
  - Both editions render booleans the same way: a checkbox-style mark (checked for true, empty for false) instead of React's green/red "True"/"False" badges and Vue's ✓/"—" chips. Compact board cards leave out blank properties, and Vue board cards default to the visible columns as React does. Vue card pagination appears when the rows outnumber a page even if the server reports one page, as in React.

- 716b6f7: Add a Feed display mode to React and Vue, like Notion's Feed: each record is a full-width post in a centered column (720px at most) with its title, author and date, a body, media and a row of properties. It ships in the table items (no new dependency): add `"feed"` to `displayModes`; `table.feed: false` turns it off.

  - Posts: the title opens the record view; the author reads text or person-like values (`{ name, avatarUrl }`, initials otherwise); dates are relative in the table locale ("3 hr. ago", "il y a 3 h") with the full date on hover, or absolute; the body is plain text, clamped to a number of lines with a keyboard-accessible "Show more" / "Show less" (`aria-expanded`). A host renders markdown or HTML with `table.feed.renderBody(value, row)` (React returns a node, Vue a VNode or string); nothing is injected as HTML by default. Media shows the first images of a media column (URLs, lists or `{ url, name, type }`), files as links; properties show as tags and formatted values, like List.
  - Settings per view, saved with views and in the `<tableId>-feed` URL key: `titleColumn`, `authorColumn`, `dateColumn`, `dateDisplay` (`relative` or `absolute`), `bodyColumn`, `mediaColumn` (each column may be `null` for none), `propertyColumnIds` (in order), `showPropertyLabels`, `bodyLines` (0 shows the full text), `density` (`comfortable` or `compact`), `pageSize` and `infiniteScroll`. `table.feed` sets table defaults; sensible columns are guessed when none are chosen.
  - Server first: pages come from `actions.list` (`page`, `pageSize`), with "Load more" and, when `infiniteScroll` is on, loading on scroll (the button stays as the accessible fallback). Without a sort of its own the feed asks for the date column, newest first. After a change, the pages shown are reloaded. A grouped view sections the posts under group headers.
  - Shared `utils/feed-view.ts` (synced to Vue): settings, defaults, list pages, relative dates, clamping, authors, media, property values, groups, EN/FR labels (`feed.<key>` overrides) and the settings panel.
  - `TableDisplayMode` gains `"feed"`: hosts with exhaustive `Record<TableDisplayMode, …>` tables add an entry. Renderer contexts gain `groupBy`.

- 94f1b8c: Add a File tree display mode to React and Vue, in the core items (no new dependency). Records linked by a parent column show as folders and files in a table-style tree (WAI-ARIA treegrid): a header with the root label and "6 folders · 15 files", breadcrumbs, New folder, Expand all, Collapse all and an optional, resizable details pane with the media preview. Add `"filetree"` to `displayModes`; the mode is offered when `table.filetree.parentColumn` is set or a column named `parentId`, `parent_id`, `parent`, `folderId`, `folder_id` or `folder` exists, and `table.filetree: false` turns it off.

  - Settings per view, saved with views and in the `<tableId>-filetree` URL key: `parentColumn`, `kindColumn`, `nameColumn`, `sizeColumn`, `updatedColumn`, `columns`, `showDetails`, `detailFields`, `foldersFirst`, `sort`, `defaultExpandedDepth` (0–2, default 1), `rootLabel`, `expanded`/`expandedAll`. The open folder is kept in `<tableId>-folder`, so links open it. `table.filetree` also takes the host hooks `isFolder`, `getIcon`, `renderDetails`, `onDropFiles` (the library ships no uploader), `canMove`, `canCreateFolder` and `canRename`.
  - Server first (additive): `list` receives `scope: { kind: "children", parentId }` (answer `meta.scope: "applied"`, `totalCount`, optional `childCounts` and `sizes`), `{ kind: "subtree", parentId }` for Expand all (`meta.truncated` when capped) and `{ kind: "tree-matches" }` while searching (`meta.ancestors`). New `actions.tree.path`, `actions.tree.move({ ids, parentId })` → `{ moved, failed }` and `actions.tree.createFolder({ parentId, name })`. Without them the tree loads rows through the capped all-rows loader and builds itself (records with unknown or cyclic parents go to "Unfiled"), moves with `update` of the parent column and creates folders with `create`. Folders load 200 children at a time ("Show more").
  - Interactions: click, Shift/Cmd selection, double click or Enter, arrows, `*`, Alt+Shift+↓/↑ (expand/collapse all), type-ahead, F2 rename (server errors stay on the row), Ctrl/Cmd+X then V, Delete with confirmation, drag and drop onto folders (600 ms hover expansion, auto-scroll, the reason for invalid targets), "Move to…" (searchable folder picker), optimistic moves with rollback and Undo (notification action and Ctrl/Cmd+Z), phone drill-down, windowed rendering above 150 rows. EN/FR labels, overridable with `filetree.<key>`.
  - Shared `utils/filetree-model.ts`, `filetree-controller.ts`, `filetree-dom.ts` and `filetree.css` (synced to Vue). Renderer contexts gain `title`, `tree`, `patchRow`, `deleteRow`, `canDeleteRow`, `media`, `imageColumn`, `selection`, `syncUrl` and `refresh`; `TableActions` gains `tree` and typed list `meta` fields.
  - `TableDisplayMode` gains `"filetree"`: hosts with exhaustive `Record<TableDisplayMode, …>` tables add an entry.
  - Fixes found on the way: React no longer shows the table's page pagination under the file tree, and Vue checked checkboxes keep their checked color in dark mode.

- 758f4ab: Add a `location` column type and a Map display mode to React and Vue.

  - **`location` columns** hold `{ lat, lng, label?, address? }` (also read from `latitude`/`longitude`, `lon`, GeoJSON points and "lat, lng" text). Cells show a pin and the label, else the address, else the coordinates. The editor (inline, record forms, the Form view) searches addresses with the new host action `actions.geocode(query, { locale, signal })` → `[{ lat, lng, label, address? }]` (debounced, at most 8 suggestions) and also takes a name and coordinates; without `geocode` it is a plain address/coordinates editor. `createLocationField` builds the form field. Filters: is empty, is not empty, within N km of a point (`values: [lat, lng, km]`) and within an area (`values: [west, south, east, north]`), in the shared filter engine (`matchesContractFilter`) and both filter UIs. CSV import reads "lat,lng" (also `;` or a space) and JSON places, and geocodes addresses with `actions.geocode` when the host has it (first suggestion); exports write the label (formatted) or "lat,lng" (raw). Notion and Google Sheets connectors write places as "lat, lng" text (a rich-text property, a text column) and compare them so; pulled text is read back as a place (the label is not kept). Record details show "label · address".
  - **Map mode** as optional registry items `yayaw-table-map` (React, [mapcn](https://www.mapcn.dev/) on MapLibre GL; the item depends on `https://mapcn.dev/r/map.json` and `maplibre-gl`) and `yayaw-table-vue-map` (Vue, MapLibre GL directly with the same visuals, since mapcn-vue needs Tailwind and shadcn-vue): pass `mapRenderer` to `displayModeRenderers` and add `"map"` to `displayModes`; MapLibre loads with the first map shown. Markers from the location column, MapLibre clusters (focusable counted markers that zoom in), marker color by a select column (option colors, else tag hues), a popup with the title, chosen properties and "Open" (the record view), fit to results, a list of the records in view beside the map (a bottom sheet on phones, collapsible, highlight synced with the markers), "N records without a location", keyboard-reachable markers (Enter opens the popup and moves focus into it, Escape closes it).
  - **Settings per view** (saved views and the `<tableId>-map` URL key): `locationColumn`, `titleColumn`, `colorColumn`, `popupColumns`, `showPopupLabels`, `cluster`, `style` (one of the host's basemaps), `initialView` (`fit` or `saved` with `center`/`zoom`, the current position when chosen), `searchOnMove`. `table.map` sets defaults and the host-only options: `style` (a style id, URL/object or `{ light, dark }`), `styles` (`[{ id, label, light, dark?, attribution? }]`), `attribution`, `maxRows` (default 2000) and `workerUrl` (MapLibre's worker, from unpkg by default as mapcn does). The library ships no tiles and no API keys: without a style the map has no basemap and says so. `table.map: false` turns the mode off.
  - **Area scope**: after the map moves, "Search this area" (or every move with `searchOnMove`) sends `scope: { kind: "bbox", field, west, south, east, north }` to `actions.list`, beside the usual query, like the calendar's `dateRange` scope. Hosts that filter by it answer `meta.scope: "applied"`; otherwise rows are filtered in the browser over the loaded records (capped, with a notice). `rowInScope` and `ListScope`/`BoundsScope` cover it; the list result types document `meta.scope`.
  - `TableDisplayMode` gains `"map"` and the column type union gains `"location"` (with `InlineEditEditor`, `FormFieldType` and the filter operators `withinDistance`/`withinBounds`): hosts with exhaustive `Record<…>` tables over these unions add an entry. Labels: `display.map`, `filters.operators.within_distance`/`within_bounds`, and `map.<key>` / `location.<key>` overrides of the built-in English and French texts.

### Patch Changes

- bb6e013: Fix two-way and pull syncs clearing table values when a column is mapped after a destination has synced, or when a target record is adopted by key. A column a record has never synced (a record adopted by key, or a linked record's column without a base value: mapped since the last run, or unknown on one side then) is no longer compared against a stale record hash: when only one side has a value, it fills the empty side whatever the conflict rule or ownership; when both sides hold different values, it is a conflict settled by `ownership`, `columnRules`, `resolveConflict` and `conflictRule`; when both are empty nothing happens. The column joins the link's `baseValues` once synced. A push or pull never clears such a column with an empty source. A column removed from the mapping is left alone on both sides, and a column unknown on one side (a sheet header not added yet, a partial Notion read) is no longer recorded as synced.

  Additive: `SyncPlan.initialized` lists the filled values and `summarizeSyncPlan` counts them (`initialized`); `toSyncPreview` returns `initialized` and the connector screen notes "N empty values will be filled in from the other side." (labels `filledNote`, `filledNoteOne`, English and French). Links without base values (`storeBaseValues: false`) store the columns their hashes cover in `SyncLink.columns`, so a later mapping change is detected; older links without it behave as before.

## 3.5.0

### Minor Changes

- 52dc04d: Add a Chart display mode to React and Vue as optional registry items (`yayaw-table-chart`, `yayaw-table-vue-chart`), like Notion charts: vertical and horizontal bars, line, donut and number. React renders with shadcn/ui charts (Recharts; the item lists the `chart` shadcn component and `recharts`), Vue with Unovis (`@unovis/vue`, `@unovis/ts`), both loaded only when a chart is shown and colored with the `--chart-1…5` tokens or the options' colors. Install the item, pass `displayModeRenderers={{ chart: chartRenderer }}` and add `"chart"` to `displayModes`.

  - Settings per view, saved with views and in the `<tableId>-chart` URL key: `type`, `xColumn` (+ `bucket`: day, week, month, quarter, year, and `weekStartsOn`), `metric` (count, sum, avg, min, max, countDistinct) and `metricColumn`, `seriesColumn` (stacked or grouped bars, one line per value) and `stacked`, `sort` (automatic, label, value, option order), `cumulative`, `hideEmpty`, `topN` (the rest become "Other"), `showDataLabels`, `showLegend`, `colors` (`options` or `palette`). `table.chart` sets table defaults; `table.chart: false` turns the mode off.
  - Server first: `actions.aggregate` receives `groupBy: [{ columnId, bucket? }]` (x axis, then series), `metrics`, `timeZone` and `weekStartsOn` beside the usual query (search, filters, advanced filters) and answers `{ groups: [{ keys, values }], truncated? }`; `calculations` is then empty. Hosts without `aggregate`, or answering only `results`, are aggregated in the browser over every row matching the query (capped, with a notice). The response type of `aggregate` now makes `results` optional and adds `groups`/`truncated`. The shared `utils/chart-model.ts` holds settings, bucketing in the column's time zone, the client aggregation (`aggregateChartRows`, usable as an in-memory host), sorting, cumulation, top N, labels, formats and EN/FR texts (`chart.<key>` overrides).
  - Clicking a bar, slice or point, or a group in the "Show as table" fallback, adds that group's rules to the view's advanced filters and opens the table (or the list). When the view's filters match any rule (OR), groups cannot be added and the chart says so.
  - `TableDisplayMode` gains `"chart"`: hosts with exhaustive `Record<TableDisplayMode, …>` tables add an entry. Renderer contexts gain `aggregate`, `advancedFilters` and `showRecords`.
  - React fixes found on the way: a table whose rows finished loading right after its filters changed could keep showing skeleton rows (the body read a loading ref one render late), and date-only advanced filter values from the URL are read as local days instead of UTC midnight (a day early west of Greenwich).

- 8165529: Keep connector targets healthy, additive and backward compatible. The new shared `utils/connector-schema.ts` (both editions, pure, safe on the server) holds the type compatibility matrix per direction (`typeCompatibility`: `ok`, `coerce`, `no`, `unsupported`, `read_only`), field resolution by stable id, then name, then shifted sheet position (`resolveMappedField`, `upgradeMapping`), and `checkTargetSchema({ columns, mapping, keyField, targetSchema, direction })`, which reports `missing_field`, `deleted_field`, `renamed_field`, `incompatible_type`, `coercible_type`, `unsupported_type`, `read_only_field`, `missing_options`, `missing_key`, `key_wrong_type`, `duplicate_mapping` and `title_unmapped` as blocking, fixable or warning issues with additive `fixes`; `schemaBlocksRun(report)` tells a worker to pause a schedule instead of failing row by row.

  Mapping entries gain optional `fieldId` and `fieldIndex`, settings `keyFieldId` and `keyFieldIndex`, `ConnectorMapping` `propertyIds` and `keyPropertyId`, `SyncField` `fieldId` and `SyncMapping` `keyFieldId`: Notion pushes, reads and sync targets find properties by id first, so a renamed property keeps its column; name-only mappings keep working and gain ids on their next save. Notion adds `notionTargetSchema`, `prepareNotionDatabase` (creates missing properties with the right type, "Yayaw ID" as text, and missing select and multi-select options with the table's colors in one PATCH; never deletes, renames or retypes), `planNotionPrepare`, `listNotionPages`, `createNotionDatabase` and `planNotionDatabase`, and reads formulas, created and edited times and unique ids. Google Sheets adds `sheetTargetSchema` and `getSheetTargetSchema` (header positions and sampled types), `prepareSheet` and `planSheetPrepare` (missing headers at the end, key first; never reorders or deletes). Sheet writes (`pushRowsToSheet` with `fieldIndexes` and `keyColumnIndex`, `createSheetSyncTarget`, `readSheetRows`, `prepareSheet`) find a renamed header at its saved position (`fieldIndex`, shifted like the key column, when the header there is mapped by nothing else) and write it in place instead of adding the old header again; when that position is unusable they write nothing and throw the new `field_missing` error code, which the check reports as a blocking `field_missing` issue (`resolveSheetColumns`, `planSheetHeader` hints).

  The React and Vue connector screens check the target on open and on every mapping change (from `describe`'s fields, or the connector's optional `checkSchema`), show "Target check" with issues grouped by severity, "Update mapping" for renamed fields, "Prepare Notion database" / "Prepare sheet" with a confirmation of the changes (the connector's optional `prepareTarget`), and disable Send, Sync and Preview with the reason while an issue blocks. Mapping choices list fields a column cannot fill as disabled with the reason (read-only, not supported yet, doesn't fit, used by another column), the Notion page title is the first row, the target list has "Refresh list", `help.missingTarget` and, with the optional `createTarget`, "Create one from this table’s columns…". `ConnectorField` gains `id` and `index`, `ConnectorSchema` `provider`, `ConnectorColumn` `options`, and choice options an optional `disabled` (React `ViewSettingField`, Vue settings panel and `TableSelect`). Labels are English and French, overridable with `connector.<key>`.

- 6278725: Form settings: the conditions of a question are edited in "Edit conditions", a centered dialog (a bottom drawer on phones) with room for the rules, while the side panel keeps the summary and the button. Each condition is a card that stacks question, comparison and value in narrow containers and lines them up when there is room; comparisons use short complete labels ("is", "is not", "before", "between", "in the last"…, overridable with `form.cmp*`); values use the table's controls (option tags, calendar, number input); a nested group is an indented card with an All/Any segmented control; problems are linked to the control they concern. Same behavior in React and Vue.

### Patch Changes

- 0487e69: Form sharing imports `buttonVariants` from the shadcn `button` component instead of a file that only exists in this repository, so installs of the registry item compile.

## 3.4.0

### Minor Changes

- c2cb50c: Add conditional logic and a step-by-step layout to forms, in React and Vue.

  A shared conditions engine (`utils/form-conditions.ts`, synced to Vue) evaluates rules `{ id, when, then }`: `when` is an AND/OR group of conditions (nested groups allowed) with operators per type (text: is, is not, contains, does not contain, starts with, empty; number: = ≠ < ≤ > ≥, between, empty; date: on, before, after, between, in the last/next N days, empty; select: is, is not, is any of, is none of; multi-select: contains any/all/none; checkbox: checked/unchecked), `then` shows, hides, requires or sets questions (`questionIds`) or fields (`fieldIds`). `evaluateForm` returns visible and required ids and `set` values; hidden answers never satisfy other conditions. `validateRules` reports unknown fields, operator/type mismatches, missing values, cycles and, in steps, `require`/`set` rules reading a later question; `normalizeRules` drops broken rules with their reason.

  - **Form view** (`form.rules`): per-question rule editor in Form settings ("Show this question when…", question/comparison/value rows, All/Any, one nested group, inline problems) with summaries such as "Shown when Category is Hardware and Budget > 1000". Hidden answers are removed from the response; `acceptPublicFormResponse` applies the same rules on the server (required if visible, hidden answers ignored, `set` values applied).
  - **Steps layout** (`form.layout: "steps"`, optional `form.review`): one question per step, or one per section with the new section breaks (`{ id, kind: "section", title, description }` in `questions`), built on the shadcn Questionnaire (React: the `questionnaire` shadcn component, Base UI flavour, is now a registry dependency with its `@shadcn/react` package; Vue: a copy of the shadcn-vue Questionnaire). Progress text, Back/Next, Skip on optional steps, Enter for Next, conditional steps skipped, a review step with "Change" links; the table's own question controls are kept. `YayawTableForm` gains controlled answers and step (`value`/`onValueChange`, `step`/`onStepChange`; Vue `v-model:value`, `v-model:step`) and `draftStorageKey` to resume from the browser's storage.
  - **Record create/edit and bulk forms** (`FormConfig.rules`, fields' `fieldIds`): hidden fields are not validated nor submitted, `require` rules make fields required, `set` rules write values. The existing `hidden` flag/predicate of fields keeps working: it is converted to a rule when the form loads. In bulk edit, conditions read the draft or the value every selected row shares; a value that differs is treated as not matching, with a note under the field and in the "Add a field" picker.
  - **Public links (security)**: `formLinks.publish(viewId)` — hosts build the snapshot on their server with the new `buildPublicFormSnapshot({ view, columns, allowedColumnIds? })` (existing, creatable and allowed columns only; fixed values checked against column types and options; rules and layout included). The browser-built snapshot is still passed as a deprecated second argument for older hosts, which must ignore it.
  - **Vue record forms** now use the same controls as React and the Form view: the table's dropdown with a "Choose…" placeholder, a popover calendar in the table's language (React record forms move from the native date input to the same calendar), switches, checkbox lists and radio groups.

  EN/FR labels are overridable with `form.<key>` translations. Public API: `evaluateForm`, `normalizeRules`, `validateRules`, `buildPublicFormSnapshot`, `evaluateFormView` and the rule types are exported by both editions.

- 75f64c0: Add a Form display mode to React and Vue, like Notion forms: the view shows a form that creates a record in the table. Per view (saved with views and in the `<tableId>-form` URL key): title, description, which columns are asked and their order (up/down buttons), per question a label, help text, placeholder and required flag, fixed values for columns not asked (e.g. `status: "Draft"`), the submit label, success message, "Submit another response" and a redirect URL the host may follow. Columns without a form editor (JSON, custom, computed) are listed as unavailable. Validation comes from the column types (numbers, dates, URLs, options) and required questions; errors are linked with `aria-describedby` and focus moves to the first invalid question. The mode is offered when the table can create records; `table.form: false` turns it off and `table.form: { … }` sets defaults. Labels are English and French, overridable with `form.<key>` translations. Questions use the table's own controls in both editions: select and multi-select options shown as the column's tags, a date picker that reads in the form's language, numbers shown with the column's `numberFormat` once typed, and a switch for yes/no columns. The form is a centered card with the table's empty-state style for "sent" and "closed".

  The same form ships as a standalone component for public routes, without table state or providers: React `YayawTableForm` (`form/yayaw-table-form.tsx`) and Vue `YayawTableForm.vue`, with `columns`, `form`, `onSubmit`, optional `validate`, `onSuccess`, `translations`, `locale`, `context` and `extraFields` (Vue `extra-fields` slot) for the host's spam protection. `formSettingsFromView(view)` reads a saved Form view; `publicFormSnapshot(view, columns)` keeps only what a public page needs and `acceptPublicFormResponse(snapshot, input)` re-validates responses on the host's server. The optional `actions.formLinks` (`status`, `publish`, `unpublish`, `setAcceptingResponses`) adds a "Share form" button above the form, opening a popover (a drawer on phones): publish to the web, copy or open the link, stop accepting responses, and update the public form after edits. Renderer contexts gain `coloredTags`, and public snapshots keep each asked column's `displayVariant`, `coloredTags` and `numberFormat`.

  `TableDisplayMode` gains `"form"`: hosts with exhaustive `Record<TableDisplayMode, …>` maps add an entry.

- a928acb: Add conflict rules in code to two-way sync, additive and backward compatible. `planSync` takes optional `ownership` (a column always comes from one side; changes on the other side are written back and reported in `plan.overridden`; one-way syncs never write a column to its owner), `columnRules` (`table-wins`, `target-wins`, `latest-wins`, `merge` for list values such as multi-selects, `manual`) and a pure, synchronous `resolveConflict(context)` returning a side, `{ value }`, `"skip"`, `"manual"` or `undefined`, applied in that order before `conflictRule`; a throwing resolver makes the conflict manual. Conflicts carry `resolution`, `source` and `value`. Manual conflicts are not applied and wait in `SyncState.pendingConflicts` (one per row and column, replaced when values change, dropped when both sides agree); `resolvePendingConflicts` and `applyConflictResolutions` settle them, and `validateConflictConfig` checks a configuration against the mapping and direction. `summarizeSyncPlan` adds `overridden` and `pendingConflicts`.

  Connectors may declare `conflicts` (`ownership`, `columnRules`, `lock`, `allowManual`) and the optional `listConflicts` and `resolveConflicts` host functions. The React and Vue connector screens show "Rules set by your app" (read-only conflict rule with a lock when `lock` is set), label preview conflicts "Owned by …", "Merged", "Needs your decision", and offer "Conflicts to resolve (N)" with "Keep table value" / "Keep <target> value" per conflict and bulk actions. `toSyncPreview` maps the new plan fields and `toPendingConflicts` names pending conflicts. Labels are English and French, overridable with `connector.<key>`. `SyncPreviewConflict.resolution` is widened and `SyncPreviewConflictLine` gains `winner` and `result`: code that switches exhaustively on `resolution` handles the new values.

### Patch Changes

- 2e9c537: Vue: the create and edit form keeps a compact footer. The generic form grid overrode the record surface's column layout and split the height between the fields and the footer, stretching Cancel and Save.

## 3.3.0

### Minor Changes

- 1fedffc: Add a Calendar display mode to React and Vue as optional registry items (`yayaw-table-calendar`, `yayaw-table-vue-calendar`) rendered with FullCalendar: month, week and list layouts, drag to move a record, stretch to change its end, click a day to create a record on it. Install the item, pass `displayModeRenderers={{ calendar: calendarRenderer }}` and add `"calendar"` to `displayModes`; configure it with `table.calendar` (`dateColumn`, `endColumn`, `titleColumn`, `colorColumn`, `layout`, `weekStartsOn`, `showWeekends`, `allowDragUpdate`, `allowResize`, `allowCreate`). Settings are saved with views and in the `<tableId>-calendar` URL key; the visible range is sent to `list` as `scope: { kind: "dateRange" }`. The new `displayModeRenderers` prop lets any optional item render a display mode, and the create form accepts prefilled values.
- 7ff2a91: Connect destinations can be scheduled, in React and Vue. A destination that declares `schedule: { frequencies?, load, save, status? }` gets a clock button on its Connect row (the row itself still runs it now) that opens its schedule for the current view: frequency (Manual, Automatic on change, Hourly, Daily, Weekly, Monthly), minute of the hour, time, day of the week (in the locale's week order), day of the month or last day, optional start date and time zone (the browser's by default). The screen previews the next run in that time zone, daylight saving included, shows the host's last run status, and offers Save, Cancel and Run now. The table only edits the settings; the host stores them per view and runs them. The shared `schedule-model.ts` (`nextScheduleRun`, `normalizeScheduleSettings`, `describeSchedule`) ships in both registries with built-in English and French labels, overridable with `schedule.<key>` translations. `table.schedule: false` hides scheduling.
- 1223e43: Connect destinations can declare a `connector` and get the table's own push screens, in React and Vue, with no provider-specific code in the table. The host provides `targets`, optional `allowTargetInput` (e.g. a pasted link), `describe` (the target's fields), `modes`, `load`/`save` (settings per view) and `push` (its server function); the table shows one screen in the Data menu: target and child (a spreadsheet's tab), each column of the view mapped to a target field by name (accents and case ignored, type-compatible fields first, new fields when the target allows them, or Don't send), visible or all columns, the key field ("Yayaw ID" by default), Upsert or Replace, all records or the selection, then Send with a busy state and a result (created, updated, skipped, failed, first failures, warnings, truncation) offering Done and Send again. Errors show inline, `not_shared` naming the account to share with. On phones the long selects open as choice lists in the drawer. The shared `connector-flow.ts` (`defaultConnectorMapping`, `validateConnectorSettings`, `describePushResult`, `connectorErrorMessage`, `toConnectorMapping`, `createConnectorFlow`) ships in both registries with built-in English and French labels, overridable with `connector.<key>` translations. `table.connectors: false` keeps today's behaviour (the row runs the destination); `run` is now optional for destinations that declare `connector`.
- c4f2521: Optional server connectors for Notion and Google Sheets, shipped as framework-agnostic registry items for React (`yayaw-table-connector-notion`, `yayaw-table-connector-google-sheets`) and Vue (`yayaw-table-vue-connector-notion`, `yayaw-table-vue-connector-google-sheets`). They share `connector-model.ts` (columns, rows, mapping, push result, typed `ConnectorError` codes and an HTTP helper with Retry-After, backoff and per-operation rate limiting) and run in Node 20+, Bun, Deno and edge runtimes through `fetch` and Web Crypto. Notion upserts pages keyed by a "Yayaw ID" property; Google Sheets signs service account assertions with `crypto.subtle` and upserts or replaces rows in a tab without reordering the user's columns. The table items do not include them, and the host keeps credential storage, authorization and workers (see `docs/connectors.md`).
- 1f95cb8: Two-way sync between a table and Notion or Google Sheets, in the optional connector items of React and Vue. The new framework-agnostic `sync-engine.ts` (shipped in every connector item) plans a run from the records of both sides and the per-row `SyncState` the host stores: `push`, `pull` or `two-way`, a per-column three-way merge with conflict rules (`table-wins`, `target-wins`, `latest-wins`), delete policies (`ignore`, `flag`, `propagate`), adoption of existing target records by the "Yayaw ID" key and reported duplicates. `normalizeSyncValue` and `hashSyncValues` keep round trips through Notion and Sheets from looking like changes. `applySyncPlan` writes in batches through adapters, records per-item failures, stops on authorization errors, and returns a state that only holds successful changes so failures are retried next run. The Notion module adds `readNotionDatabase` (pagination, `since` filter, `last_edited_time`) and `createNotionSyncTarget`; the Google Sheets module adds `readSheetRows` and `createSheetSyncTarget` (rows found by key, deletions by key from the bottom up). No UI yet; see `docs/connectors.md`.
- 01c3fde: Sync in the connector screens, in React and Vue. A Connect connector can declare `directions` (`push`, `pull`, `two-way`; default push only), `conflictRules`, `preview` and `sync`: the screen then shows a "Direction" choice (Send to / Import from / Keep both in sync), maps each target field to a table column for pull and two-way (with a sample value and a conversion badge), and asks for the conflict rule (two-way: this table wins, the target wins, latest edit wins) and what to do with deleted records (only flag, ignore, delete on the other side with a confirmation). "Preview changes" shows what will be created, updated and deleted on each side, flagged records, duplicate keys and the first conflicts with both values and the winner; "Sync now" runs it (after a preview when records would be deleted), shows the result and reloads the table. Push keeps calling `push` as before. Data › Import lists connectors that can pull ("From Notion") and opens them preset to pull, and a connector's schedule summary names its direction ("· Keep in sync"). `toSyncPreview` and `toSyncRunResult` turn the server sync engine's plan and result into what `preview` and `sync` return. `table.sync: false` keeps push only. English and French labels, overridable with `connector.<key>`.
- 54fca67: Data gets its own toolbar button (database icon), next to View settings, in React and Vue: its menu lists Export ›, Connect › and Share ›, with the same screens as before, and on touch layouts the application toolbar actions. View settings now hold presentation only. The bulk bar's Export opens the Export screen of this menu. "Sync" is renamed "Connect": destinations use `kind: "connect"` (`"sync"` and `"export"` are still accepted) and the translation key is `destinations.connect` ("Connect" / "Connecter").
- fa20123: Custom export and share destinations in React and Vue: declare `destinations` in the table actions (`{ id, label, kind: "export" | "share", icon?, hidden?, requiresSelection?, run(context) }`) and they appear in the View settings "Data" section, after the CSV export or the share link. `run` receives the view's query in the `list` shape (search, filters, active advanced filters and their combination, sorting), the view id, the visible columns in order, the selected row ids, the view's link and `loadRows()` for every matching record — so a webhook, an n8n workflow or a connector can fetch the data server-side. One destination runs at a time with a busy state; its `message` shows as a success toast and a thrown error as an error toast. New `table.share: false` hides the built-in share link.
- c4def20: Data › Import, in React and Vue: a new "Import" row in the Data menu (between Export and Connect) whenever the table can create or update rows (`table.import: false` hides it). Pick a CSV file (drop zone or file picker, UTF-8 or Windows-1252) or paste CSV text; the separator (comma, semicolon, tab or vertical bar) is detected and can be changed, and the first row can be marked as data. Each source field is matched to a table column by header or id (accents and case ignored, same type first, then by its values), with a sample value, a badge counting values that won't convert, an "Ignore" choice, "Match existing records by" and a preview of the first rows as they will be written, invalid cells highlighted. Values convert per column type: numbers with decimal commas, grouping, currencies and percents; ISO, day-first or month-first (detected per column) and Excel dates; yes/no/oui/non/1/0/x checkboxes; select options by value or label; links, emails and JSON; required columns. The review shows how many rows will be added, updated or have errors (keys repeated in the file are errors) with "Skip rows with errors"; Import shows progress and the result, then refreshes the table. Rows are written through the host's optional `actions.import.importRows` (server-side bulk, in batches) or the table's `create` and `update`; `actions.import.lookup`, `sources` (for Notion or Google Sheets imports later), `allowNewOptions`, `batchSize` and `csv` are optional. The shared `import-model.ts` and `import-flow.ts` ship in both registries with English and French labels, overridable with `import.<key>` translations. The column-mapping screen is a reusable component (`ColumnMapping`) that the Connect push screen now uses too, with its matcher shared in `field-matching.ts`.
- 8e6cdab: Export opens a screen in View settings → Data, in React and Vue: format (CSV, PDF through the print dialog, Excel when `actions.exportFile` is provided), records (all in the view or the selection), columns (visible in order or all), values (as displayed — currency, dates, option labels — or raw) and the file name (table, saved view and day by default). With `actions.exportFile(request)` the server builds the file from the view's query (`list` shape), the chosen columns and options, and returns a download link or a Blob; otherwise the browser writes the CSV (UTF-8 with BOM) or prints a paginated table. `table.exportFormats` limits the formats offered; `onExport` still replaces the CSV file. File names drop accents.

  The Data section now reads Export ›, Sync › and Share ›: destinations of kind `"sync"` (formerly `"export"`, still accepted) open under Sync, and share destinations under Share after the built-in "Copy link" (Share stays a direct action without them).

  Bulk export opens the same Export screen with the selected records chosen (a custom `onBulkExport` still takes over; without the Export screen it still writes a CSV). React: a secondary toolbar table instance no longer overwrites the selected rows seen by toolbar actions.

- 6f94990: Add List view options in React and Vue, in `table.list` and saved with views: `wrap` (title on several lines), `showActions` (row actions menu), `propertyAlign` (`"end"` or `"start"`, after the title), `maxProperties`, and `mobileMaxProperties` for screens narrower than 768px. The List settings panel offers each of them.
- 2914ccb: Add a List display mode to React and Vue: one compact line per record with a title, chosen properties and the row actions, grouped by the table's first grouping level. Enable it with `displayModes: [..., "list"]` and configure it with `table.list` (`titleColumn`, `cardColumnIds`, `showCardLabels`); the settings are saved with views and in the `<tableId>-list` URL key.
- 7338ab7: Add a per-view manual order in React and Vue. With `table.manualOrder: true` and an `actions.reorder` handler, the sort menu offers "Manual order", saved with the view like any sort. List requests then carry the `__manual` sort and the active `viewId` (`null` for the default view), so the host applies that view's own order. In the List view, lines move with a drag handle (pointer events: mouse, touch and pen) or with Alt+Arrow keys, within their group; each move calls `reorder({ viewId, id, previousId, nextId })` and never edits the records.
- 065ea32: A row click now opens the record view by default in React and Vue, in every display mode, with fields derived from the columns when `details` is not given. `enableRowClickEdit` / `rowClickMode: "edit"` still open the edit form, a row-link column still navigates, `rowClickMode: "none"` turns clicks off and `details={false}` removes the built-in record view. The display mode picker in the view menu is now a dropdown (touch drawers keep the buttons), and the Vue create button uses the React `add_an_item` key: both editions read "Add item" ("Ajouter" in French); hosts that translated `create` for this button should translate `add_an_item`.
- 90b698f: Add `loadScopedRows` to React and Vue for views that need every row of a window rather than one page. List actions may receive an optional `scope` (for example `{ kind: "dateRange", field, endField?, from, to }`) and answer `meta.scope: "applied"` when they filtered by it; otherwise rows are filtered locally. Results are capped and report truncation.
- 65c99d3: The toolbar now separates views from settings in React and Vue, so it stays compact whatever the number of views. On the left, the view switcher: tabs on wide screens (the default view is a tab from the start) with a "View actions" menu for save, save as, favorite, reset and delete; on touch layouts, a named trigger whose menu lists the views (scrollable, with a name filter beyond 7 views) and their actions. On the right, search (a button that opens the field on touch layouts), "View settings" (layout, density, properties, filter, sort, group, card settings) with a badge counting active filters and sorts, and the create button. Export and Share move into a "Data" section of the settings; application toolbar actions stay in the toolbar on wide screens and join that section on touch layouts, which removes the "Data actions" drawer. `toolbarActionsPlacement` no longer changes positions, since Export is no longer in the toolbar. The `views.settings` label becomes "View settings"; new keys: `views.viewActions`, `views.filterViews`, `menu.data` (Vue: `viewActions`, `filterViews`, `menu.data`).

  In touch drawers the view settings read as one list: layout and density are rows showing their value that open a list of choices, like properties, filter, sort and group.

- 3abd1dc: Share number and date formatting between React and Vue. Number columns accept `numberFormat` with `style` (`decimal`, `currency`, `percent`, `compact`, `unit`), `currency`/`currencyDisplay`, `unit`/`unitDisplay`, fixed or bounded decimals, custom separators, `prefix`/`suffix`, `signDisplay`, accounting `negative: "parentheses"`, `percentBase`, and a progress `display: "bar"` against `max`; the earlier React presets and Vue options keep working. Date columns offer all 17 presets in both editions, plus `timeZone` and `hour12`; `"relative"` is localized. React now reads date-only values such as "2026-09-10" as local calendar days, fixing dates shown one day early west of UTC.
- cb46353: Saved views now show as tabs in React and Vue as soon as a table has one: the default view first, each tab with the icon of its layout and a dot when modified, extra views under "More" (the active view always stays visible) and a "+" that saves a new view with a chosen layout. The view menu trigger becomes a settings button next to the tabs; touch layouts keep the menu. Configure with `table.viewTabs` (`false` to keep the menu only, `{ maxVisible }`, default 4). The save dialog also offers the layout of the new view. New translation keys: `views.tabs`, `views.more`, `views.newView`, `views.dialog.save.layout` (Vue: `viewTabs`, `moreViews`, `newView`, `viewLayout`).

  The calendar toolbar now uses the table toolbar's sizes (32px controls, small text) in both editions.

### Patch Changes

- 90b698f: Resolve display modes from one registry shared by React and Vue. A link or saved view asking for a mode the table does not offer now shows the rendered fallback as the active mode in React, and falls back from Gantt in Vue when no planning session exists. Resetting a view also clears Gantt settings, and Vue shows translated English display-mode labels.
- 243509c: Handle per-mode settings generically. The display mode registry now declares which modes keep their settings through a shared normalizer (the List for now); saved views, URLs (`<tableId>-<mode>`), table config types and table state loop over the registry in React and Vue instead of wiring each mode by hand. Existing URL keys and saved views are unchanged.
- 7338ab7: The List view follows the table density (XS to 2XL): line height and padding use the same scale as table rows, and the density control is offered in List mode in React and Vue.
- 90b698f: Bring React to parity with Vue on sorting and filter combination. The React sort menu now adds each clicked column as a further sort (clicking again reverses it, then removes it) and numbers the sort priority; the advanced filter panel offers the same "Match all / any condition" choice as Vue once two rules exist. The Gantt "today" marker now uses the user's calendar day instead of the UTC day.
- e4f6a4e: Align the Vue look with React and fix three behavior differences. Vue now uses React's compact search with an icon, table headers with column separators and hover-revealed column menus, shared checkbox styling, bordered Kanban board and lanes with property chips, and a bordered gallery panel with an image placeholder. React no longer shows Create, Edit, Delete or Duplicate without the matching action, and drops the empty row-actions column, as Vue did; Vue Kanban cards show every property by default, as React did. Both editions say "Default view" and "Filter".
- 84dcac5: Finer Vue parity with React: buttons use the theme radius and 8px icon gap, the view trigger its 10px padding, inputs and checkboxes are transparent in light mode (input tint only in dark mode, as shadcn), header labels are regular weight, the table inherits the page font, numbers use proportional digits, and checkboxes match the shadcn checked and partial states and positions. The search field matches React's icon position, text inset and themed placeholder, and cells use a 20px line height.
- ba5ef3f: Vue now follows the host's shadcn theme: its colors, borders, inputs, ring and radius read the shadcn CSS variables (`--background`, `--muted`, `--border`, `--input`, `--primary`, `--radius`…), falling back to shadcn's neutral theme. Controls, badges, table header, checkboxes, the selection column, the view trigger, the header title and font smoothing now match React, and Vue shows React's default table description ("Manage your …") when none is configured.

## 3.2.0

### Minor Changes

- 692de11: Add read-oriented server Kanban lanes with global counts, independent cursor pagination, cancellation and retries in React and Vue. Add controlled custom native filter renderers for application-specific date and relation controls.

## 3.1.1

### Patch Changes

- 60e6b9f: Stop wrapping colour tokens in `hsl()`. The design tokens are oklch, so
  `hsl(var(--primary))` resolves to `hsl(oklch(…))`, which is invalid and dropped
  by the browser: the Kanban active-card bar, the sticky actions and footer cell
  borders, the table's selected-row bar and the filter shimmer, focus-ring and
  value-highlight animations all rendered with no colour at all. Reference the
  tokens directly and express alpha with `color-mix(in oklab, …)`.
- 60e6b9f: Read planning config from a flat catalogue entry. `getTableConfig` may return the behaviour nested
  under `table` or flat at the top level, and `resolveTableCatalogueConfig` has always accepted both,
  but the provider's planning derivation only read the nested shape and fell back to the default table
  config for the flat one. A flat entry therefore lost its `planning` and `gantt` mapping, built no
  planning session, and had the Gantt withheld from its view menu even though it was configured and
  listed in `displayModes`.

## 3.1.0

### Minor Changes

- 3c65c90: Add opt-in automatic page sizing with `table.enableAutoPageSize` in React and Vue. The table's page-size selector can fit rows to the available viewport, react to density and window-size changes, and return to numeric sizes. Pagination remains reachable for a single page when enabled. Gallery and Kanban keep numeric pagination; URLs and saved views continue to store the effective numeric size.
- 3ea9289: Add optional native Gantt planning to React and Vue, with shared civil-date scheduling, configurable hierarchy and calendar rules, cross-source dependencies, and atomic revision-checked preview/apply actions. Include accessible dependency editing, planning-aware table and record edits, saved Gantt views, and executable memory adapters.
- 7450b32: Unify React and Vue record surfaces with a shared responsive presentation option, drawer defaults on desktop and mobile, and uninterrupted view-to-edit transitions.
- fc26386: Add `table.defaultAutoPageSize` to start table views in automatic viewport pagination in React and Vue while preserving manual numeric choices within the active view.
- 457b8ec: Use Shadcn Empty states and offer filter recovery in React and Vue.

  Filtered empty results include a Clear filters action that preserves presentation and the selected view. Custom copy and visibility apply consistently in table, Kanban, and Gallery; loading and failed requests no longer show empty card states. React consumers updating copied files manually must add the Shadcn `empty` component; Vue includes the Empty parts and standalone styles in its registry.

- bacb67f: Add a personal favorite view in React and Vue, restored on arrival with local persistence or optional server preference actions, and document organization sharing responsibilities.
- b24c4bf: Render the Gantt timeline with a native component in each edition, so it reaches its table the way
  Kanban and Gallery do: the table's own selection and title cells in the left column, row click through
  to the record details, the loading overlay and the bulk-actions anchor. React gains
  `components/gantt-view.tsx` and Vue `components/planning/GanttView.vue`, both computing rows,
  virtualization geometry, bar placement, dependency paths, header cells and every date edit from a new
  shared `planning/timeline` model. The shared DOM renderer keeps only the planning dialog, which needs
  no table state. A task from another source, or one outside the table's current page, still renders
  without cells rather than disappearing.
- 7bdfd54: Let a Gantt work from the table's own data like Kanban and Gallery. `createRowsPlanningAdapter`
  derives the planning graph from the existing `list` action and saves date and hierarchy edits through
  the existing `update` action, and React and Vue wire it automatically when `gantt.startColumn` and
  `gantt.endColumn` are mapped and no `actions.planning` adapter is supplied. Add `gantt.parentColumn`
  and `gantt.calendarColumn`, share one preview/apply transaction core between adapters, route every
  timeline, dialog and settings label through `views.gantt.*` with the built-in vocabulary as fallback,
  replace the planning row controls with design-system buttons and translated names, and withhold the
  Gantt display mode when no planning graph can be built.
- ebd8d9e: Add an icon-only density selector beside toolbar filters with S, M, L and XL, and make S more compact in React and Vue.
- adf1d7e: Add equivalent React and Vue gallery media viewers with image/video/audio/PDF previews, separate record information actions, muted hover video, native playback, navigation, and accessible focus restoration. Add S/M/L preview height independently of card width, neutral or colored tags, and content-sized action menus.

  Support modified gallery selection and scoped Ctrl/Cmd+A across matching pages. Connect Ctrl/Cmd+Z to existing record activity and onRevertActivity, including deleted records supplied through details.history and grouped compensating events through transactionId. Applications retain responsibility for persistence, permissions and reversible deletion. Add video record fields and custom rowActions in both editions.

  Vue now defaults to the same wide gallery ratio and colored tags as React. Set aspectRatio: "square" and coloredTags: false explicitly to preserve its previous appearance. Runtime media callbacks stay out of saved views; previewSize is persisted.

  Show a localized success notification after complete activity undo, with full-sentence `details.labels.undoSuccess` overrides shared by shortcuts and record activity. Exclude runtime gallery callbacks from both frameworks’ saved views.

  Connect Ctrl/Cmd+D to the existing permitted row duplication action, including selection of returned copies, partial failure handling, and localized singular/plural feedback.

- ebd15ce: Pass original row context to React and Vue update and delete actions so hosts can enforce optimistic concurrency independently of the submitted field patch.
- 8ef1329: Add an optional filter bar for catalogue option and boolean columns in React and Vue. The bar uses native column-filter state, searchable multi-selection with filter icons, and the same controls in Options. Showing or hiding the bar preserves filters and saved views.
- 4a530b9: Add configurable read-only record details in React and Vue with typed fields, update metadata, append-only activity, reversible changes, and confirmed deletion.
- 299abc8: Add Shift-click range selection in React and Vue to row checkboxes when multi-row selection is enabled.
- e3ef46d: Drive generated forms, inline editors and filter defaults from one shared column-type contract in React and Vue. Preserve typed option identities and labels, render all dynamic cell types, and add lossless JSON form editing with validation and retryable drafts. Calendar inline edits now emit date-only strings in both editions, matching generated date forms; applications using React inline date schemas should accept `YYYY-MM-DD` values.
- 9d6ddfd: Add independent host-resolved `canEdit` and `canDelete` permissions on saved views in React and Vue. Shared read-only views remain selectable, copyable and eligible as personal favorites. Hosts must continue enforcing authorization in their persistence actions.
- 55447fb: Add XS and 2XL and align all six row densities with Tailwind's spacing scale: 28, 32, 40, 48, 56 and 64px before borders. XS preserves the previous compact S appearance; existing density configuration values remain supported with smoother spacing.

  Use consistent accessible tooltips for table controls, including density, saved views, row actions and column dragging, in React and Vue.

- c6f803f: Keep Create last and primary, persist saved-view density, and compose generated forms with responsive blocks, custom content and asynchronous actions in React and Vue.
- 4babf11: Add `onOpenDetails` in React and Vue so the native View action and row activation can open an application-owned record route or drawer. The callback takes precedence over built-in details and also enables View for read-only tables.
- d455088: Route Vue table operation feedback through the application Sonner toaster, matching React without inserting a status block into the table. Vue consumers must mount one vue-sonner or Shadcn Sonner Toaster at the application root; existing outlets are reused.
- 8b6cf42: Unify React and Vue responsive view menus. Desktop keeps one toolbar row with explicit data actions; mobile and constrained containers use view, create and a labelled data-action panel. View settings adapt to Table, Kanban and Gallery, with direct density and mode controls, accessible scrolling panels, and preserved inactive presentation settings.

  Use normalized saved-view comparisons for the modified indicator and save availability. Add optional `footerCalculationsVisible` snapshots, restore saved or initial settings with Reset view, preserve drafts after persistence failures, and keep favorites independent of write permission. Share the current URL with native mobile sharing and clipboard fallback. Existing filter-only reset flags retain their behavior inside Filters.

  Keep view panels mounted during React query refreshes, use content-sized Shadcn scroll areas, and restore empty grouping without importing an inactive Kanban lane. Preserve utility-column order and native table-cell layout in grouped results. Make the runnable previews apply the complete query and demonstrate actual onBulkEdit writes in both frameworks.

  Keep advanced numeric filter drafts stable until Enter or confirmation, including zero, negative decimals and ranges. Remove stale delayed input callbacks, implicit numeric bounds and nested filter cards. Keep new Vue rules out of query state until applied and expose advanced filters in its runnable example.

  Keep the mobile panel header fixed while focusing numeric inputs and anchor Vue column menus correctly when composed with tooltips.

  Present display mode and density as matching labelled button rows, with equal-width choices and the same selected state in React and Vue.

  Replace bulk field checklists with a searchable property picker and flat editor rows in React and Vue. Preserve partial patches, schema-aware explicit clears, permission checks and failed-row retries. Keep the target count visible on the apply button and actions accessible in the mobile bottom panel. Use record IDs for bulk persistence and map successful results back to their table selection IDs.

### Patch Changes

- 3ca7067: Release from CI instead of by hand. A new **Version and publish** workflow keeps a
  `chore: release vX.Y.Z` pull request current whenever changesets are pending, and tags the
  merged version once `main` carries a described version with no tag. The decision lives in
  `.github/scripts/release-plan.mjs` with its own tests, an existing tag is never republished,
  and the bump still reaches `main` through a reviewed pull request because Pages refuses to
  publish a direct push.
- b977f6f: Use Shadcn dropdown menus for React and Vue footer calculations, with keyboard navigation, selected indicators, and translated Vue labels.
- 21ac4bb: Align grouped row headings, accessor labels, nested record counts, and selection in React and Vue. Preserve leaf cell values and avoid aggregating category IDs in group headings.
- cfa6de2: Align Vue Kanban and Gallery controls with Shadcn-style Reka UI selects, property menus, and checkboxes while preserving saved settings and selection behavior.
- b03b434: Let saved-view labels inherit the dialog font size so compact themes keep the sharing option aligned with the form.
- 2c62022: Align React and Vue toolbar controls at 32px high with 12px regular text, 16px action icons, 12px dropdown chevrons, and square icon buttons. Keep row density independent from toolbar sizing. Fit Table, Kanban, and Gallery buttons inside their segmented frame so hover and selected backgrounds stay centered, preserving keyboard navigation and translated tooltips.

  Refresh the local Shadcn Base Vega Button styles and Tooltip from the official registry, retaining the shared button-variants export and local import aliases. Bring the Vue standalone Button styles and Reka Tooltip composition in line with the official Shadcn Vue Vega sources, including focus states, tooltip arrows, and composed-trigger forwarding.

- d1c888e: Unify Gallery, Kanban and Gantt settings with standard selection controls, one responsive drawer on mobile and scrolling only when needed. Keep density and display choices at normal font weight and align the Share button with other toolbar actions. Move Gantt presentation settings into View settings and present planning dialogs as bottom sheets on mobile.
- 3fe7385: Allow choosing the built-in default view with the favorite star in React and Vue. Clearing the personal favorite marks the default row and toolbar star, while shared/system views remain favoriteable without write permission.
- acd49e5: Align the Vue search toolbar spacing to 16px above and below the controls.
- 570e0f4: Place the optional filter bar above the standard view, search and Options controls in React and Vue, preserving the title and consistent section spacing.
- cfaad15: Ignore equivalent React table-state writes to keep row menus and generated forms stable during refreshes.
- 1008884: Fix React row action and bulk menus flickering by stabilizing controlled table state and column callbacks.
- fd9d305: Document the integrated React and Vue Gantt previews alongside the existing live documentation examples.
- c73b2b9: Refine the shared React and Vue Gantt with a compact toolbar, neutral grid and summary bars, pastel tasks, page icons, a current-date marker, responsive task column and theme-aware planning dialogs. Preserve accessible editing, dependency previews and saved view behavior.
- b060549: Count measured row heights for automatic pagination and keep a stable capacity across variable-height server pages in React and Vue.
- 95ca55d: Load saved views when no initial views are provided.
- 6d9fe3a: Apply React advanced filters to the table instance ID instead of the configuration catalogue key. Tables with distinct `tableId` and `tableType` now filter their own data and saved views, with URL synchronization enabled or disabled.
- 8adf5fd: Fix the copied stack menu import so registry consumers can resolve the responsive view panel after installation.
- db0cabe: Match Vue modal and drawer form backdrops to React with a 10% black overlay and theme-aware 4px background blur.
- d7d6914: Keep automatic pagination stable when shorter content changes the intrinsic table width on a later page. Use the container width for layout identity in React and Vue.
- 02c5ee6: Keep automatic pagination on the selected page when variable column widths change header wrapping. Header/footer measurements affect fit without raising the viewport capacity ceiling in React and Vue.
- 027adef: Align historical filter button heights with saved-view controls across table densities.
- 7814432: Keep inline multi-select choices in a searchable overlay without expanding rows.
  Flush and acknowledge edits before dismissing in React and Vue, retain failed
  drafts for retry, and preserve dismissal requests made during autosave.

  Align removable chips, search, keyboard navigation, density-aware editor heights,
  save-delay/pending feedback, and regular toolbar button typography across editions.

- 58cbfc1: Keep the React URL-state hook's client directive before its Gantt imports so copied registry files compile in Next.js. Vue's equivalent URL-state behavior is unchanged.

## 3.0.0

### Major Changes

- 0749493: Migrate the React and Vue editions to TanStack Table 9.2.4 with matched explicit feature registration. Existing saved views and URLs retain their `left`/`right` pinning format, while consumers must support ESM, target ES2022, and update custom TanStack integrations to version 9.

### Minor Changes

- a017e6f: Add opt-in, accessible column resizing to the React and Vue tables. Resized widths persist in saved views and shareable URLs, while individual columns can remain fixed.

## 2.0.0

### Major Changes

- c4bdd56: Complete the public behavioral parity pass for React and Vue. Both editions now
  share defaults, filter reset semantics, controlled query-persistent selection,
  toolbar actions, column filter/pin/reorder controls, card pagination and empty
  states, and isolated non-URL state. Add the declarative React table picker and
  accessible Vue column and Kanban movement controls. `showResetFilters` now clears
  filters in Vue like React; use the Options reset command to restore presentation
  defaults.

### Minor Changes

- e241eaf: Add opt-in showResetFilters toolbar icon to clear column and advanced filters, global search, and pagination while preserving table presentation and discarding pending filter edits.
- d5e4b86: Add date and radio form field primitives, render text input types, and honor textarea presentation options.
- 8ad796d: Add declarative form sections for grouping existing form fields without custom React renderers.
- 914e88e: Add a declarative Vue table-picker form field with native search, filters,
  sorting, pagination, saved views, and controlled row selection. Selected values
  survive table query changes, support typed IDs, and require no custom form
  renderer.
- fd7e5f1: Align React and Vue list/filter/view contracts and add shared conformance fixtures. React catalogue forms now support generated column fields, conditional fields, asynchronous initialization and options, patch submissions, declarative collections, and a built-in bulk editor with partial-failure retries. Vue cards now paginate, share grouping with the toolbar, render custom cells, and roll back rejected Kanban moves; inline editing honors its debounce. Vue saved views support defaults, system views, dirty state, and recoverable errors. Add the cross-framework `showClearFilters` option while preserving legacy reset behavior. Exclude development tests from the React registry.
- 78ff405: Add native accessible Vue column menus for sorting, hiding and left/right pinning, replacing placeholder diamond glyphs. Column capabilities and mandatory utility-column locks determine the available controls, including the new per-column `enablePinning` permission.

  Allow catalogues to declare toolbar actions, translations, advanced-filter visibility, URL synchronization and server-search debounce defaults. Existing explicit component props retain precedence, including empty toolbar actions and false boolean overrides.

- 9a5e6b9: Generate Vue bulk-edit forms from each table's existing catalogue, with explicit field selection, field validation, per-row permissions, frozen targets, and safe partial-failure retries. Keep consumer callbacks and the JSON editor available for compatibility. Protect selection/actions column locks across saved views and URL state, and align pinned calculation footers. Regenerate the Vue registry distribution with these behaviors.
- 1890621: Fix Vue form draft isolation, asynchronous validation, parsed submissions, nested collection errors, custom field bindings, and catalogue-backed inline editing with rollback on failed updates. Add scoped asynchronous option search and creation, initial-value loading, opt-in patch submission, per-row form selection, translated fields, and isolated collection dialogs. Use Reka UI dialog primitives for portalling, keyboard focus, dismissal, and focus restoration, and include the dependency in the Vue registry.
- 02d85c7: Add the complete Vue 3 edition of YaYaw Table, including the standalone package, shadcn-vue registry artifact, interactive demo, tests, and documentation.
- 17b3003: Bring the Vue toolbar, row actions, and floating bulk actions to React feature parity, including icon mode and permission-aware rendering.
- b2e55f5: Add the optional Vue toolbar filter-reset shortcut through `table.showResetFilters`, matching the React API. Clear search, column filters, advanced filters and pagination without changing presentation or saved-view selection, and provide accessible English/French labels.

### Patch Changes

- 854237b: Allow table configs to use the native JSON and string column renderers.
- 31db5a3: Add a multi-select form field for editing array values from finite option sets.
- d735201: Render multi-select tag values as separate badges instead of a single comma-joined badge.
- b912225: Fix Vue exports across all filtered pages, preserve cross-page selection in React and Vue, and refresh the active page after mutations.
- 74a3561: Align the Vue saved-view manager with React: a compact current-view dropdown, save/add icon buttons, a save dialog, and contextual deletion. Preserve explicit empty grouping so saving or reloading a table view cannot activate its configured Kanban lanes. Restore partial views against catalogue defaults, preserve URL overrides and edits made during asynchronous persistence, pass table context to view actions, and expose recoverable localized errors. Keep legacy Vue translations and local-storage views compatible.
- 3c7125c: Make the Vue toolbar reset shortcut invoke the same handler as the Options menu
  reset. Both clear column and advanced filters, restore configured default sorting
  and column visibility, and remove grouping. They preserve search and unrelated
  presentation state, and use the same `reset` translation for their label and tooltip.
- 1a0e0f2: Fix Vue typed filter editing and keyboard menus, align local-date filtering, and verify shared form and bulk contracts.
- cbe6738: Fix the Vue Options icon being compressed in icon-only toolbars. Keep nested
  Options button spacing at the same CSS specificity as direct toolbar actions so
  the existing icon-only padding rule applies, including when a counter is shown.
  Labeled toolbar buttons retain their existing spacing.
- 597095c: Make declarative table-picker fields inherit the parent table locale and resolved translations by default.
- eb56cb9: Unify table, Kanban, and gallery grouping state.
- 0ac9b33: Fix Vue bulk action callback handling, JSON patch validation, asynchronous locking, and partial-delete refreshes while preserving failed or newly selected rows.
- 39a6fcd: Add the missing Vue column drag-and-drop feature gate and persistent user toggle to match the React table behavior. Publish the maintained Vue example with the registry GitHub Pages site.

## 1.3.0

### Minor Changes

- aef7d4f: Add gallery card buttons to open URL columns and edit rows through the catalogue form.
- abbc7c8: Add a URL-backed Gallery display mode with image columns, gallery toolbar settings, saved-view support, and local product demo media.
- 89f9d16: Add configurable table display modes with a URL-backed Kanban view that can be stored in saved views.
- 49d7ecf: Store Kanban lane, title, property, and label settings in URL-backed saved views.
- 46e984c: Use the Kibo UI Kanban primitives for the table Kanban display mode and render card properties without visible labels by default.
- 7890d9a: Add a saved views manager for YaYaw Table with URL-backed view snapshots and a database-ready view actions contract.
- 3b56a05: Add saved view permissions for saving views and sharing them with a team.

### Patch Changes

- 3e830b7: Honor row interaction permission flags consistently in Kanban and Gallery cards.
- c34a48d: Render unlabeled Kanban and Gallery card properties in a compact two-column grid.
- 16072dd: Align Gallery link buttons with row-link navigation callbacks and update Kanban/Gallery documentation before release.
- 270c85b: Hide custom toolbar actions that require footer calculations when footer calculations are disabled.
- aff6472: Expose Kanban lane grouping in the toolbar by reusing the existing grouping picker.
- 15599eb: Hide stacked grouping controls in single-level group pickers and simplify the Kanban grouping trigger label.

## 1.2.0

### Minor Changes

- f67365e: Add reusable dashboard table UX primitives for layout presets, empty states, active rows, row click modes, and initial data hydration.

### Patch Changes

- 1c1fec0: Fix table initial data hydration so server-paginated tables do not reuse first-page rows after pagination, filtering, search, sorting, or page-size changes.
- 97941be: Fix selection column body cell alignment so row checkboxes stay horizontally aligned with the select-all header checkbox.
- 37e57b1: Apply layout preset defaults inside defineTableConfig before explicit table overrides so nested configs receive the same admin, catalog, and preview defaults as flat provider configs.

## 1.1.1

### Patch Changes

- Document the server-first initial data table options in English and French.

## 1.1.0

### Minor Changes

- Add initial server data options for tables so consumers can hydrate rows, page counts, and row counts before the client query refreshes.

### Patch Changes

- 1459b52: Improve light, dark, and system theme support for the table and site theme picker.

## 1.0.0

### Major Changes

- Promote YaYaw Table to the first stable Shadcn registry release. Versioned registry snapshots now publish under `public/r/v1.0.0/`, with the moving latest registry still available at `/r/yayaw-table.json`.

### Minor Changes

- 76e5936: Add an opt-in catalogue form modal layout with configurable width while keeping the right-side drawer as the default.
- 141a46f: Add a typed `customBulkActions` API for rendering selected-row actions inside the bulk actions menu.
- 4e4468c: Hide pagination controls when the known total fits on one page and remove the legacy direct `DataTablePagination` export. Consumers should use the main `DataTable` API; direct `DataTablePagination` imports are no longer supported.
- 3e9d369: Add a native collection form field for controlled array editing, including row actions, validation, nested collection support, documentation, and tests.
- c02bda4: Add first-class polymorphic table support by separating table ids, table config types, and form config types. Form configs now receive row/value context for dynamic fields, edit forms can resolve their form type per row, toolbar actions receive selected-row context, and standard row actions support row-aware guards.

### Patch Changes

- 767d53c: Restore table config normalization for nested `defineTableConfig` consumers, preserving table options, sort state, translations, and row-aware guards in registry installs.
- b217953: Keep the date-filter calendar internal to the YaYaw Table registry so installs do not overwrite the host app's shadcn calendar component.
- d8e9f57: Disable footer column calculations by default so tables opt in with `enableCalculations: true`.
- 340109b: Avoid `DrawerClose asChild` in the registry form drawer so shadcn base-style transforms do not emit invalid Vaul `render` props.
- 4047011: Fix registry compatibility with react-day-picker v10, restore backward-compatible translation keys for existing consumers, and avoid relying on DialogClose render props in the catalogue form modal.
- 30fee24: Avoid pinning YaYaw Table registry dependencies so updates do not downgrade consumer package ranges.

## 0.3.0

### Minor Changes

- Release the polished French homepage copy and metadata.

## 0.2.0

### Minor Changes

- ae3ce5c: Add Shadcn CLI v4 registry support with optional base and font items, root URL content negotiation, and documented inspection workflows.

### Patch Changes

- c90106b: Add Changesets-based versioning and immutable Shadcn registry release snapshots.

## Unreleased

### Added

- Added Changesets-based SemVer workflow for YaYaw Table registry releases.
- Added immutable Shadcn registry snapshots under `public/r/vX.Y.Z/`.
- Added release verification for version tags and registry snapshots.

### Fixed

- Fixed bulk action confirmation no-op for copy/delete when outside-click events fired while the dialog portal was open.
- Bulk confirm execution is now lock-protected to prevent duplicate handler execution.
- Outside clicks no longer reset the pending bulk action while confirmation is open.

### Changed

- Standardized bulk action result handling around an explicit result object:
  - `success`
  - `closeMenu`
  - `clearSelection`
  - `message?`
- Added stronger runtime guardrails around QueryClient usage to prevent silent cache isolation.

### BREAKING CHANGES

1. **Implicit internal QueryClient removed**

   - YaYaw Table no longer creates a default QueryClient.
   - You must provide a shared `QueryClientProvider` (recommended) or pass a shared `queryClient` explicitly.

2. **Duplicate QueryClient detection**

   - If `queryClient` prop and provider client are both present but different instances, YaYaw Table throws an explicit error.

3. **Bulk callback contract normalization**
   - Legacy return values are still normalized, but explicit `BulkActionResult` is now the recommended contract for deterministic behavior.

### How to migrate in 5 minutes

1. Create a single app-level `QueryClient`.
2. Wrap your app/page with `QueryClientProvider`.
3. Make sure all invalidations target `["tableData", tableId]`.
4. Remove assumptions about internal QueryClient fallback.
5. Update bulk callbacks to return explicit `BulkActionResult`.
