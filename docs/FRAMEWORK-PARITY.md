# React and Vue parity

## How a gap is caught

Three checks fail when an option works in one edition only:

- `tests/public-props-parity.test.ts` reads the props, events and slots of
  `DataTable`, `RecordDetails` and `RecordForm` in both editions, and the
  options of `FormConfig` and `FormSectionDefinition`. A framework-native
  difference names its equivalent there; no gap is accepted.
- `tests/record-surfaces-suite.ts` runs the same scenarios on the table's form,
  the standalone `RecordForm` and the standalone `RecordDetails`, in React
  (`tests/record-surfaces.test.tsx`) and Vue
  (`components/forms/record-surfaces.test.ts`): sections, folding, density,
  tabs, blocks, prefill, Revert, a value edited in place, a refused save and
  "Edit all". A new form option adds its scenario here.
- Vue's two forms draw their fields through `FormSections.vue` only, so an
  option cannot work in the table's form and not in `RecordForm`.


## Gallery, Feed, List, Map and File tree limits

New saved Gallery and List views start with 5 properties on desktop and 3 on
mobile. New Gallery views initially render up to 8 groups and reveal more on
request. The new Gallery settings use the same eligible fields in React and
Vue. Saved galleries with no limit settings retain each edition's previous
automatic field selection. Pagination, selection and media navigation still
use the original view scope.

New saved Feed views show 5 non-empty properties per post, Map popups show 3,
and File tree details show 5 metadata fields. Existing views retain their
settings. The model tests cover serialization and defaults. Chromium tests
exercise Gallery groups and mobile fields, Feed cards, Map popups and File
tree details in both editions.

## Image placeholders in grid cells

React and Vue center the fallback icon within the image cell when the source
is missing or fails to load. Chromium checks the icon's position in both
editions after an image fails to load.

## Display limits in saved views

New saved charts default to 10 categories. Both editions report how many groups
are folded into Other or omitted. Extra date buckets and funnel stages are
reported as omitted. `topN: 0` selects All. The display limit applies after
aggregation, and existing saved views keep their configured limit.

New saved Kanban views start with 8 visible lanes, 20 cards per lane, and 5
fields per card. The lane picker keeps each status reachable. Remote boards
with a lane limit load visible lanes on demand and pass `cardsPerLane` as the
optional page size. New saved Calendar views show up to 3 extra fields per
event. The day overflow limit defaults to 4. Both editions use the same
saved-view defaults and cover the limits in shared model tests and Chromium.

The Gantt remains virtualized in both editions. A local run over 10,000
synthetic tasks in 500 groups prepared 10,500 timeline rows in a median of
approximately 4 ms, with a window of 30 rows and 58 day columns at 1200×640.
This measurement covers timeline preparation only.

## Bulk action hover

Bulk action buttons keep their positions and hit targets on hover in React and
Vue. Tooltips show after 150 ms of pointer hover and immediately on keyboard
focus. Activation remains immediate by pointer or keyboard. Vue's table
tooltips open on keyboard focus only (`ignoreNonKeyboardFocus`): a focus
returned by a closing dialog or menu leaves the row menu's tooltip closed, so
it never covers the row above.

## Visibility choices for technical columns

Both editions omit hidden columns with `enableHiding: false` from the
visibility picker. These columns can still serve forms, exports or connectors
according to their own configuration.

## Alphabetical field choices

Filter, sort, grouping and visibility-only pickers alphabetize choices in the
table locale when more than 12 choices are available. Hosts can set
`table.fieldChoiceOrder` to a different threshold, `"alphabetical"` or
`"configured"`. The threshold applies before searching. Reorderable lists
follow the column order, and active rules retain their priority.

## Simple connector screens (beta)

`table.simpleConnectors` (default false) gives both editions the same push
screen: no Columns select and no per-column mapping. Visible columns are sent
in view order under their own names (a saved mapping is ignored), spreadsheets
get one "Values" choice applied to every column, and Send applies the fixable
target issues ("Prepare") before pushing. Only a blocking issue shows the
Target check. Pull and two-way are unchanged. Covered by the shared
`connector-flow-suite` in both test runners.

## Connector children read on demand

`connector.children(targetId, context)` is optional and shared by both
editions through `connector-flow.ts`. With it, the tabs of a spreadsheet are
read when it is chosen (`state.childrenLoading` shows "Loading…"), a target
with several children shows "Choose…" until one is picked, one child opens
directly, and "Refresh list" reads the chosen target's children again. A
failed read shows the error inline. Covered by `connector-flow-suite`.

## Spreadsheet number formats

Both editions support a column's `spreadsheetNumberFormat` as a native format
string or `{ excel, sheets }`. The formatted XLSX writer and one-way Sheets and
Excel connector pushes keep numeric values numeric and apply styling separately.
Formatted XLSX downloads also derive native formats from the column number
format, including the currency resolved for each record. An explicit Excel
pattern takes precedence. Columns with `enableRawExport: false` are skipped in
raw file exports, including when a visible column is selected. Server export
requests and connector push contexts carry the optional column format metadata.
Shared tests exercise the workbook styles, numeric values and provider requests,
and Playwright verifies downloads from the React and Vue demos.

## Action appearance

Both editions accept `table.rowActionAppearance` and `table.bulkActionAppearance`
for the built-in actions. The maps share keys and options. Icons are native
components for each framework. The defaults come from the existing translated
labels and theme. Application-defined row and bulk actions accept `color`.
Confirmations can override the title, description and button label, and use an
outline button when a custom color is supplied. Handler selection, permissions
and typed confirmation rules keep their existing behavior. The shared browser
test checks custom labels, icons, colors and typed row and bulk deletion in the
React and Vue record examples.

## Column-header query ownership

In both editions, column-header sorting updates the parent table state without
creating another data query. `tableType` resolves actions and configuration;
`tableId` scopes the instance state and may differ. React and Vue regression tests
cover header sorting and query invalidation with distinct identifiers, with URL
synchronization enabled and disabled. Vue already uses its parent column API;
React now uses the parent table API instead of mounting a second data hook.

## View settings reset and filter counts

Both editions expose Reset view next to the close button in View settings. It
restores the active saved view, or the host default view when no saved view is
active, without writing a saved view. It is disabled when nothing has changed.
The Filter property picker shows a count of complete active rules per column;
incomplete and inactive rules do not count, and multiple selected values in one
rule still count as one. List settings use the optional `views.listSettings`
translation (Displayed properties settings / Réglages des propriétés affichées).
React and Vue toolbar/filter tests cover saved/default resets, counts and labels.

## Table usability feedback

Both editions show the add-filter control even before a native column filter is
active. The chip row shows active filter summaries and a clear action only when
there are rules in that row; clearing it preserves separately pinned date periods.
The grouping panel resets all grouping columns without changing filters. Chart
settings use the optional `views.chartSettings` translation in English and French.

Image cells preview the full image on hover. Read-only images also offer keyboard
focus and click access, with Escape to dismiss. A pointer leave does not close a
keyboard-focused preview; the shared browser suite covers re-entry after Escape
and pointer movement while focused. Editable images keep their URL
editor on click or Enter; the preview does not add a nested interactive control.
Missing and broken images retain their placeholders or initials without a preview.
Vue local single-value inline editors reuse the record form's Shadcn-style Select
(Reka primitives), matching React instead of opening an operating-system menu.
The first click or Enter opens the list; selecting commits the original typed
value once, Escape cancels and dismissing retains normal inline validation. Sort
and grouping property pickers also use the existing themed Select. No consumer
configuration migration or new dependency is required.

The select audit also identified native controls shared in both
editions: advanced filter properties/operators, relative-date parts, pagination,
dashboard settings and the framework-neutral planning editor. These are separate
from the local inline and Vue-only toolbar discrepancies fixed here. Catalogue
form fields, searched/multiple inline choices, card settings, layout/view pickers
and renderer settings already use custom controls.

React and Vue filter-menu tests cover direct access, active summaries, independent
filter/group resets and chart labels. Saved-view tests cover deleting an initial
custom view and restoring catalogue defaults, with an explicit default view too.
The shared Playwright image-preview suite verifies hover, keyboard, click, Escape,
broken images and both themes against both runnable examples. The select-theme
suite checks custom popup contrast and selection persistence in light and dark themes.

## Metric display conversions

Charts accept `valueFormat`; combo charts accept a separate `lineValueFormat`.
KPI widgets accept `settings.valueFormat`. Both editions share `metric-format.ts`
and render `raw aggregate * scale + offset` with an optional literal `unit` and
fixed `decimals` (0–12). Scale must be finite and positive; offset must be finite.
Unit labels are trimmed, at most 32 characters and contain no control characters.
Invalid formats are rejected as a whole. There are no executable expressions.

For example, `{ scale: 0.000001, unit: "Mbit/s", decimals: 2 }` displays a
6,250,000 bit/s aggregate as 6.25 Mbit/s. Milliseconds to seconds use 0.001;
bytes to MiB use 1/1048576; Celsius to Fahrenheit uses scale 1.8 and offset 32.
An explicit unit replaces the column's currency/percent/unit style. Without one,
the column's number formatting is inherited. Missing settings retain old behavior.

Conversions affect metric ticks, labels, tooltips, KPI values and sparkline titles,
not stored rows, aggregate requests, chart geometry, sorting, filters, shares or
comparison percentages. Offsets apply once to each displayed aggregate, not each
record; do not use them to sum converted records or redefine share denominators.
Combo axes distinguish their display transforms. Widget and view editors preserve
these API-configured fields; they do not yet offer controls to edit them.

Verification: shared `metric-format-suite.ts`, `chart-model-suite.ts`,
`dashboard-model-suite.ts` and `dashboard-schema-suite.ts` exercise both editions,
including fractional/binary/affine conversions, French formatting, invalid values,
overflow, unchanged raw queries and comparisons, editor preservation and schemas.
The shared Formats dashboard adds a converted KPI; `e2e/value-formats.spec.ts`
checks the rendered KPI and chart labels, values table and reload in both languages
and frameworks. `tests/dashboard-sync.test.ts` guards the shared formatter copy.

The two registries remain independently installable. Their shared adapter lives in `src/components/ui/yayaw-table/utils/table-contracts.ts`; `bun run contracts:sync` copies it to the Vue source before registry generation. `tests/fixtures/parity.json` exercises both filtering implementations and both list contracts.

## Mutation row context

React and Vue pass an optional `TableMutationContext` to per-record persistence actions:
`update(id, patch, context)` and `delete(id, context)`. `context.row` contains the original
row, including host version fields, separately from the edited patch. Existing action
implementations accepting fewer arguments remain valid. Hosts must still validate
versions, permissions and fields on the server.

The context is forwarded by catalogue forms, inline editing, Kanban moves, row/detail
delete actions and per-row bulk-delete fallbacks. A host-provided bulk action keeps its
existing contract and remains responsible for carrying each selected record's version.
React action/form coverage and Vue inline/form/row action coverage verify the behavior.

## Release contract

React modules that declare a client boundary keep `"use client"` before imports,
including Gantt helpers in the URL-state hook. The registry must preserve the
directive prologue for Next.js consumers. `tests/client-directives.test.ts`
checks the source syntax before generation; the Yayaw consumer production build
checks the copied hook. Vue has no React client directive and retains the same
URL-state and saved-view behavior.

React and Vue are editions of the same product. A consumer-facing change is ready to merge only when both editions expose equivalent public contracts and observable outcomes, with equivalent regression coverage and no known functional gap. Framework primitives and internal component structure may differ when their behavior remains equivalent.

Both editions use TanStack Table 9.2.4 through framework-specific adapters with the same explicit feature, row-model, filter, sort, and aggregation registrations. The adapters preserve YaYaw's two-generic table types and `left`/`right` persisted pinning contract while translating to TanStack 9's internal `start`/`end` state. Existing saved views and table URLs therefore remain readable. TanStack 9 requires ESM and an ES2022 target. The Vue edition continues to require Vue `^3.5.0`; this migration does not expand the supported framework range.

Every parity-affecting PR must update this document and keep the Vue example at `packages/yayaw-table-vue/demo/App.vue` representative of the React example. Public API, behavior, default, setup, example, or migration changes also require matching English and French documentation in [`Yayaw-SAS/Yayaw`](https://github.com/Yayaw-SAS/Yayaw), including an exact protected seed transition for the database-backed documentation system.

## Actions and views

Both managers support one personal favorite per table, separate from shared view records. The star is available for saved system/shared views even with saving disabled. Arrival priority is explicit URL state, `initialActiveViewId`, an accessible favorite, then `isDefault`. A link with only `?view=<id>` applies that view's settings, and a view named by the link or by `initialActiveViewId` is applied once the saved views load, without waiting for `getFavorite`. Both editions read the incoming URL once on mount, so a URL write the table makes itself right after arrival never cancels it; React makes none, not even `<tableId>-order`, so a `columns.order` that differs from the definitions no longer reads as a change by the user (`tests/table-view-favorite.test.tsx`, `tests/initial-column-order.test.tsx`, `saved-views.test.ts`, `initial-column-order.test.ts`, `e2e/views.spec.ts`). Optional `getFavorite`/`setFavorite` actions synchronize preferences; otherwise persistence is browser-local. The same holds for each user's order of views: optional `setOrder`, with `list`'s `order`, else browser-local (see [View order](#view-order)). Organization scoping and permissions remain the host's responsibility; see [saved views](SAVED-VIEWS.md).

Both view menus (the chevron next to the tabs, or the named view button) start with the current view's display mode: a labelled select on wider screens, a choice list on touch screens, offering the modes the table can render. Changing it is like any other setting: the view shows as modified and **Save changes** keeps it. With URL sync, choosing a view (tab, overflow list or menu) or **Reset view** adds a browser history entry when it changes the URL, so Back returns to the state it replaced; every other write still replaces the current entry, and arriving, saving, creating or deleting a view add none (`tests/table-view-order.test.tsx`, `saved-views.test.ts`, `use-table-state.test.ts`).

List actions receive both naming conventions:

| Value | Accepted/emitted names |
| --- | --- |
| Page | `page`, starting at **1** |
| Page size | `limit` and `pageSize` |
| Sort | `orderBy` object and `sorting` array, preserving every sort |
| Search | `search`, `q`, and `globalSearch` |
| Column filters | `filters` object |
| Advanced filters | Active `advancedFilters` array and `advancedFilterJoin` (`and`/`or`) |
| Scope (optional) | `scope`, for example `{ kind: "dateRange", field, endField?, from, to }` |

URL page indexes remain zero-based. Invalid page sizes fall back to defaults. Both editions open a link on the page it names (`<tableId>-page`) and keep the key in the URL: reading the link's search, filters and sort, on arrival or on back and forward, is not a new query. A search, a column or advanced filter, or a sort changed in the table starts on the first page, in the same URL update, as do saved views, clearing the filters and resetting the view. A write that repeats the current query keeps the page: the shared `tableQueryKey` treats absent and empty alike, a search without its surrounding spaces and objects whatever their key order. A page past the last one, from a link or after rows are removed, moves to the last page once `list` answers (Vue's local rows move at once). React `url-page-parity.test.tsx`, Vue `use-table-state.test.ts` and `table-actions-parity.test.ts`, the `queries` fixtures of `tests/fixtures/parity.json` in both contract suites, and `e2e/views.spec.ts` in both editions cover it. Existing action handlers can keep reading their original names. Aggregation receives the filter join operator too. Both editions accept primitive aggregate results, shown in the column's format like the list fallback, and `{ raw, label }` values, whose label is shown as given. The list fallback, used when `actions.aggregate` is missing or fails, loads at most `MAX_CALCULATION_ROWS` (10,000) matching rows: when the first page announces more, both editions stop there and leave the footers empty (React `use-global-column-calculations.test.ts`, Vue `yayaw-data-table.test.ts`).

Advanced filter input accepts either an array or `{ filters, joinOperator }`. Inactive rules do not filter rows. An OR envelope retains its join when converted to an array. The local engines understand both select operator families: `is`/`isNot`/`isAnyOf`/`isNoneOf` and `equals`/`notEquals`/`in`/`notIn`, plus multi-select membership operators. Date rules compare whole calendar days and carry `YYYY-MM-DD` values (see [Date filter values](#date-filter-values)). Remote handlers remain responsible for applying the supplied filters and join operator.

Saved views accept canonical `globalSearch`, `columnFilters`, and `columnPinning`, as well as Vue's earlier `search`, `filters`, and `pinning`. Canonical values take precedence when both are present. Legacy Kanban grouping is migrated to `grouping`. Vue applies a default view when there is no requested view or explicit table URL state, protects system views from update/deletion in the UI, indicates modified views, and preserves drafts when persistence fails.

Saved snapshots now include the effective `density` (2XS through 2XL). Applying or resetting a legacy view without density restores the configured table default. Both editions load persisted views on mount when no initial views are provided, including after a full reload. Density participates in dirty detection; it remains local until a view is saved and is not an independent URL parameter.

React ignores repeated writes of equivalent table state in both URL and memory modes, preventing column-order synchronization from retriggering subscribers during an action refresh.

Both editions set only what the URL changed when they read it, on arrival and on back and forward: React parses each key once per query string (nuqs) and skips equivalent writes; Vue compares each value, read the way the table keeps it, with the current one as JSON. Back or forward to the same state, or to another column order, loads neither the rows nor the display modes (File tree, Feed, Calendar, Chart, Map) again. Vue `use-table-state.test.ts` and `yayaw-data-table.test.ts`, React `url-sync-parity.test.tsx` and `e2e/filetree.spec.ts` in both editions cover it.

The Create button is the final toolbar action and keeps the primary style, in text and icon modes. Built-in secondary actions remain outlined. Existing custom placement values remain accepted: `before-create` and `between-create-export` put custom actions before Export; `after-export` puts them after Export. Create follows all of these groups.

Server Kanban boards support the same explicit `allowDragUpdate` opt-in and native update action in both editions. They use native HTML drag and drop with Alt+Shift+Left/Right on focused cards; `dragFromCard` selects whole-card or handle activation and hides the redundant visible grip in whole-card mode. An inline-only table requires an explicitly editable single-value grouping column, and row permissions are checked again at write time. Typed options retain their values and `accessorKey` owns the patch. Writes are serialized; failures retain cards for retry, successes reload groups and first lane pages with authoritative counts and cursors, and disposed query scopes ignore late completions. Server dragging requires the configured grouping column to remain active. `server-kanban.test.ts`, `kanban-move.test.ts` and the dual-framework `e2e/kanban-moves.spec.ts` cover this contract.

Local Kanban cards drag from a grip handle in both editions. `table.kanban.dragFromCard: true` (host configuration, not a view setting; default `false`) also starts a mouse or touch drag from anywhere on the card. The grip is hidden in whole-card mode (React retains its keyboard activator, revealed on focus). React reuses the board's activation constraints (8px for the mouse, a 200ms hold for touch), so a click or tap still opens the record, and presses on the card's checkbox, links, buttons and menus never start a drag; the handle keeps keyboard dragging. Vue uses native drag and drop: by default a card is draggable only while the press started on its handle, a pointer-only affordance; Alt+Shift+Left/Right remains the keyboard path; with the flag the whole card is draggable, as Vue cards were before. React `tests/kanban-drag-from-card.test.tsx` and Vue `parity.test.ts` cover both modes.

Vue Kanban and Gallery controls use Reka UI Select, DropdownMenu, and Checkbox primitives with the same Shadcn-style tokens as the existing menus. This includes card page-size selection and Lucide icons for lane movement. Keyboard navigation, multi-choice property menus, focus restoration, disabled card selection, translated labels, and saved card options have regression coverage. The public configuration and saved-view formats are unchanged.

## View reports

React `DataTable` takes `onViewConfigChange(config)`; Vue `YayawDataTable`
emits `view-config-change` and exposes `getViewConfig()`. Both report the
table's view when it starts and after each change (sort, filters, search,
columns, grouping, density, display mode, a mode's settings, page size),
once per distinct view; `ToolbarActionContext.getViewConfig()` gives the
same to toolbar actions in both editions. The config is
`canonicalViewConfig()` from the shared `view-config.ts`: sanitized like
`sanitizeViewConfig`, without the `select` and `actions` columns the table
adds itself, empty maps left out, keys in one order, so equal views give
equal JSON. React reads it from the URL-state snapshot resolved with the
table's defaults, as the view manager does (`useCurrentViewConfig`;
`tableViewDefaults` and `resolveTableViewConfig` in `table-view-state.ts`,
now shared by the toolbar and the view manager); Vue from its state snapshot.
The screen editor's view editor and full-page tables read it.

Verification: `tests/fixtures/view-config-change.json` drives
`tests/table-instances.test.tsx` and
`packages/yayaw-table-vue/src/components/table-instances.test.ts`: the same
table reports the same configs in both editions when it starts, after a sort
and after a search. `tests/view-config-suite.ts` covers
`canonicalViewConfig`.

## Shift-click row selection

React and Vue table row checkboxes select or clear an inclusive range when
`enableRowSelection` and `enableMultiRowSelection` are enabled. The starting
point is the last normal checkbox toggle within the same table instance. A
Shift-click without an anchor, after the visible row order changes, or with
single selection enabled behaves as a normal toggle.

Both editions share the range helpers and use the current rendered page order,
skipping disabled rows, single-select rows, group headers, and collapsed rows.
Existing selections outside the range are retained. Header and group checkboxes
refresh their checked and indeterminate state after a range update. Gallery and
Kanban keep their existing individual selection controls; range selection does
not fetch additional server pages.

Equivalent React and Vue regression tests exercise inclusive select/deselect,
disabled rows, group collapse, single selection, header state, and isolated
instances. The runnable Vue example's row checkboxes support the same gesture.

## Catalogue forms

Modal and drawer forms share a 10% black backdrop with the React
`backdrop-blur-xs` blur in both editions. Vue uses the host's `--blur-xs` token
when available, with a standalone 4px fallback. Browsers without backdrop-filter
support retain the translucent backdrop. Visual verification covers the modal
and drawer presentations, keeping the form itself sharp.

React and Vue also expose `RecordDetails` and the table's `details` prop for
read-only consultation. Both support drawer/modal/inline presentation, the shared
typed projection, update metadata, confirmation before deletion, and append-only
audit undo through an application callback. Both examples share the same 30-field
campaign and mutation fixtures (`examples/record-details-react.tsx` and the Vue
`?example=record-details` view). See [Record details](RECORD-DETAILS.md).

Both editions save a form with Cmd+Enter on macOS or Ctrl+Enter elsewhere, from any field, as the save button does, including from the search of an open select (drawn outside the form, it hands the shortcut back to its field). Enter alone and other modifier combinations keep their behavior, and a form that cannot be saved yet ignores the shortcut. Tab in a select's search goes on to the next field and Shift+Tab back to the select: React gets it from Base UI's popover focus guards, Vue from `FieldCombobox`, which skips the select's own buttons. React `tests/form-submit-shortcut.test.tsx` and Vue `form-submit-shortcut.test.ts` cover both.

Both editions type to search on a searchable select or multiSelect (with `searchable: true`, `searchOptions` or a long option list): a printable character typed on the closed button (`key.length === 1`, not Space, without Ctrl, Cmd or Alt, outside IME composition, on an enabled field) opens the list with the search started with that character, focused with the caret after it, so typing goes on there. Space, Enter and the arrows keep their behavior. Vue's `FieldCombobox` returns the current search as the `display-value` Reka's `ComboboxInput` resets to when it appears (an empty one dropped the character), and puts the button back in the Tab order (Reka's `ComboboxTrigger` draws it with `tabindex="-1"`). React's `option-combobox.tsx` handles the key on the Base UI popover trigger. Non-searchable selects keep their primitive's typeahead (a letter selects the first matching option). React `tests/form-type-to-search.test.tsx`, Vue `form-type-to-search.test.ts` and `e2e/searchable-fields.spec.ts` cover it.

Both editions can generate standard fields from column definitions when the catalogue has no matching form. Register a form to customize validation, conditional behavior, labels, or field rendering. Existing React TanStack Form instances, factories, custom field renderers, and custom collection editors remain supported.

`FormConfig.blocks` or `TableConfig.form.blocks` can compose generated fields without redefining them. Explicit form blocks take precedence over table blocks and legacy `sections`. Blocks support nested `section` containers with 1–3 columns, `field` references, escaped informational `content`, `actions`, and framework-native `custom` rendering. Each declared field appears once; unknown references are ignored and omitted fields are appended. `span: "full"` fills the parent grid; narrow form containers collapse to one column. Bulk editing uses its list of added properties and does not render these create/edit blocks.

Actions receive current values, `setFieldValue`, `validate`, `submit`, `disabled`, `isSubmitting`, and `isValidating`. `validate: true` validates without submitting before the callback. Pending actions block duplicate clicks, show failures inline, allow retry, and receive an `AbortSignal` when closed, disabled, hidden, or switched to another record. Custom React/Vue render callbacks receive the same context; Vue also forwards `form-{id}` slots through the table and nested sections. Form-local translation keys resolve before provider keys. No layout block adds values to the submission payload.

Equivalent regression tests exercise saved density, legacy defaults, block field deduplication, translation, validation, async retry/duplicate locking, and unmount cancellation. The Vue product demo and `examples/form-layout-react.tsx` share `examples/form-layout.ts` and demonstrate a live preview and a name-normalization action.

`searchable: true` on a `select` or `multiSelect` field replaces the dropdown or checkbox list with a button opening a list that filters as you type, for long option lists (countries, organisations). The search takes the focus when the list opens; it keeps options whose label contains the text, ignoring case and accents (React passes its own filter to cmdk instead of the fuzzy match). One pick shows on the button with a Remove button; several show as removable chips inside the field, over the button, and the search empties after each pick so several can be typed in a row. Values stay typed (`optionControlKey`), and a stored value missing from the options still shows. Labels come from `form-view` (`searchOptions`, `noMatchingOption`, `removeOption`, in English and French). React renders `fields/option-combobox.tsx` (Popover and Command), Vue `FieldCombobox.vue` (Reka Combobox). Tag fields keep the tag picker, and `searchOptions` keeps its own search input for now. The records example (`examples/record-presentation.ts`) declares Origin and Markets; `e2e/searchable-fields.spec.ts` runs the same steps in both editions, with unit coverage in `multi-select-field.test.tsx` and `form-components.test.ts`.

In both editions, a select option can declare `iconUrl` for a monochrome image,
such as an SVG logo. Inline select lists and chips, form selects and comboboxes,
and quick and advanced filter choices show the image before the label. A 1rem
CSS mask follows the label's color in light and dark themes and is hidden from
assistive technology. Missing and empty URLs leave the label as before. React's
existing `ColumnOption.icon` component API remains available. Both editions test
the URL handling and icon rendering in `option-icon.test.ts`.

Both editions also support the declarative `tablePicker` field. It embeds a read-only table with local or server data, search, filters, sorting, pagination, saved views, and controlled single or multiple selection. Selection survives query changes, `parseValue` preserves typed IDs, and the nested table keeps its state out of the page URL unless `syncUrl: true` is explicit.

The following React configuration illustrates the shared form features:

```ts
import { z } from "zod";
import type { FormConfig } from "@/components/ui/yayaw-table/components/forms/types";

const productForm: FormConfig = {
  id: "product",
  title: "Edit product",
  presentation: "modal", // "drawer" is also supported
  width: "48rem",
  submitMode: "patch",
  fields: [
    { name: "name", label: "Name", type: "text", schema: z.string().min(1) },
    { name: "active", label: "Active", type: "switch" },
    {
      name: "reason", label: "Reason", type: "text",
      hidden: ({ values }) => values?.active !== false,
    },
    {
      name: "lines", label: "Lines", type: "collection",
      collectionMode: "inline", // "dialog" is the React default
      itemFields: [
        { name: "label", label: "Label", type: "text", required: true },
        { name: "quantity", label: "Quantity", type: "number", min: 0 },
      ],
    },
  ],
};
```

Fields support `hidden` and `disabled` booleans or context predicates, `defaultValue`, field `schema`, and section layouts. The context includes `formType`, `tableId`, `tableType`, `mode` (`create`/`edit`), `row`, `initialData`, and current `values`. Runtime controls also receive `setFieldValue`.

`loadInitialValues(row, context, signal)` loads additional values before editing. Closing, reopening, changing the row/form identity, or retrying cancels the previous request; late responses are ignored. A failure remains visible and can be retried.

Select-like fields support:

- Static `options` or `options(context)` returning a promise.
- `searchOptions(query, context, signal)`, with `searchMinLength` and `searchDebounceMs`.
- `resolveOptions(values, context, signal)` to hydrate labels for existing selections.
- `createOption(label, context, signal)` to add and select an option.
- `optionDependencies` and `optionsScope` to declare when options should reload. Unrelated edits do not reload the option list. Include tenant or authorization scope in `optionsScope` when applicable.

In both editions, a `select` or `multiSelect` with `searchOptions` automatically
uses the form combobox, without requiring `searchable: true`. Its search lives
inside the popup, alongside loading, empty and error states; it does not render
a separate search input or checkbox list. The shared remote-option hook/composable
also serves the inline editor. Search respects `searchMinLength` (default 3) and
`searchDebounceMs` (default 300), cancels stale requests, and preserves server
matches even when their labels do not contain the query. `resolveOptions`
hydrates selected labels, and `createOption` offers creation in the list.
Selection retains the original primitive value. Local searchable fields keep
their existing client-side filtering. The shared records example's Tag and Media
fields and `e2e/searchable-fields.spec.ts` verify remote search, creation, errors,
save and label resolution on reopening in React and Vue.

Nested collections validate item fields recursively. Errors include the item path and block submission. Field schemas run before the optional form schema. The validated result is passed through `transform(values, context)` before the action. In edit mode, `submitMode: "patch"` keeps only changes relative to the loaded initial values. Hidden and disabled fields are omitted. Explicit `false`, `0`, empty strings, empty arrays, and `null` are preserved; the schema can reject them when needed. Action `fieldErrors` remain attached to the form after failure.

## Long option lists

Both editions keep a long list of options instant. A `select` or `multiSelect` with more than `LONG_OPTION_LIST` (100) options opens the searchable list even without `searchable: true`: the catalogue form field (React `fields/select-field.tsx` and `fields/multi-select-field.tsx`, Vue `DynamicField.vue`) and the inline single-select editor (React `inline-editable-cell.tsx`, Vue `CellRenderer.vue`, which then use their combobox instead of the select that draws every option). Every searchable list draws at most `OPTION_RENDER_LIMIT` (300) matches, with a status line naming how many more the search can reach (`filters.menu.moreOptions`, "{count} more: type to narrow the list" / "{count} de plus : tapez pour affiner la liste"): the form combobox (React `option-combobox.tsx` with cmdk's `shouldFilter={false}`, Vue `FieldCombobox.vue` with `ignore-filter`), the inline combobox (React Base UI `limit`, Vue `InlineMultiSelect.vue`) and the quick-filter picker (`option-filter.tsx`, `OptionFilter.vue`). The constants and `limitOptions()` live in `utils/table-contracts.ts`, synced to Vue by `contracts:sync`. The records example declares a 500-option Supplier field; `e2e/searchable-fields.spec.ts` opens it in both editions, and `tests/inline-option-search.test.tsx`, `tests/filter-bar.test.tsx`, `inline-edit.test.ts` and `filter-bar.test.ts` cover the inline editor and the quick filter. A list of more than 300 options with no matching text therefore shows its first 300 only, in the options' order: a chosen option beyond them stays shown on the button or as a chip.

## Bulk edit operations, preview and undo

Both editions share `utils/bulk-operations.ts` (copied to Vue by `contracts:sync`). An added field starts on **Keep** and is not part of the patch until an operation is chosen: adding a field without a value never clears it, and **Clear** is an explicit operation (dropped for required fields). Each field shows a summary of the selection's current values ("Same value everywhere", "Empty everywhere" or "3 values: …") and the operations of its type, narrowed by `field.bulk.ops` (or a column's `bulk`): `replace`, `clear`, `add` / `remove` / `swap` ("Replace a value") / `replace` on multi-values and multi-relations, `swap` / `replace` on single choices, `replace` / `increaseBy` / `increasePercent` on numbers, `replace` / `shiftDays` on dates (calendar days, or wall-clock days in the field's zone), `replace` / `findReplace` / `append` on text. Both editions build what an operation reads of a field with the shared `bulkOperationFieldOf`: a `tablePicker` holds several records unless `tablePicker.multiple` is `false`, a `file` with `typeOptions.multiple` and a `pastedList` are lists. `money`, `measure` and `priceOrPercent` increase their number and keep their currency or unit; `dateRange` shifts both days and `zonedDateTime` keeps its wall-clock time in its own zone. List items compare by record id (`12`, `"12"` and `{ id: 12 }` are one record), so `add`, `remove` and `swap` never duplicate or miss a relation; a row with nothing to add or remove sends nothing. `swap` lists the values held across the selection with their counts (`bulkItemCounts`); only the rows holding a ticked value change, lists keep their other items in place and never double the replacement. `findReplace` (`{ find, replace, matchCase }`) replaces every match in each row's own text, case ignored by default, with no regular expressions. A relative operation (anything but `replace` and `clear`) on a field that no selected row holds refuses those rows with `unknownValue` instead of computing from an empty value, so a form field reading another key than the rows (`tagIds` against `tags`) cannot overwrite them. Operations run on each row's stored value through the value format contract (`applyBulkOperation`). `bulk: false`, `unique` and `readOnly` fields are left out with the reserved fields. A rule that reads a field whose values differ across the selection is not applied, and the field says "Choose Category first" with a button that adds that field.

"Preview changes" opens a per-row preview (`planBulkEdit`: before → after, unchanged and blocked rows such as rows `canEditRow` refuses). A confirmation with a checkbox is required above `table.bulkEdit.confirmAbove` rows (default 50), when a value is cleared, or for `bulk.irreversible` fields (`bulkConfirmReasons`). `table.bulkEdit.preview: false` applies directly when no confirmation is due. The run shows progress; refused rows are listed by name with their reason, a "Show row" link (`table.bulkEdit.onShowRow`, default: scroll and focus the row) and "Retry the refused rows" (only those rows are sent again). A full success closes the editor with a toast offering **Undo** for 10 seconds, which sends each row's previous values (`table.bulkEdit.undo: false` or an irreversible field turns it off).

Saving: `actions.onBulkUpdate(changes)` receives every changed row with its own patch in one request and answers `{ results }` per row or `{ failedIds }`; without it, rows sharing a patch go through `bulkUpdate(ids, patch)`, else `update(id, patch, { row })` row by row (`runBulkChanges`). `onBulkUpdate` alone enables bulk edit. A form `transform` receives each row's patch. Labels are EN/FR in `bulkEditorWords`, overridable through `translations.bulk.editor` (React) or `bulk.editor.<key>` (Vue). Coverage: shared `tests/bulk-operations-suite.ts` (bun and vitest), React `form-parity.test.tsx`, Vue `bulk-form.test.ts`, `e2e/bulk-edit.spec.ts` (find and replace, replace a value and undo in both editions).

## Action bar labels, actions with parameters and precheck

The bulk bar shows each action's label next to its icon from 768px (icons only below, with 44px targets) and keeps the tooltip. Under a search or filter, select-all reads "Select the N matching the filter" (`selectFiltered`). A bulk action with `params` (`{ title?, description?, submitLabel?, fields, defaultValues? }`, rendered by the form engine) or `check(row)` (a reason or `false` blocks the row) opens the run dialog (`ActionRunDialog` in both editions): ready and blocked rows with their reason, the parameters, then "Run on N rows". The handler receives `params`, `readyRows` and `readyIds`; an answer with `failedIds` or `results` lists refused rows with "Retry the refused rows", which runs again on those rows with the same parameters. Vue's `ActionRunDialog` sits on the shared `FormDialog` (reka focus trap, layer stack, Escape, focus returned to the row menu or the opener), as React's dialog does. Row actions accept `confirm: true | { title, description, confirmLabel, cancelLabel }` and `params`; `onClick(row, params)` receives the validated values, and an error stays in the dialog. In Vue, host `rowActions` alone now add the row menu column. Coverage: React `tests/action-run.test.tsx`, Vue `action-run.test.ts`.

## Bulk actions position

`table.bulkActionsPosition: "bottom" | "top"` (serializable, default `"bottom"`) places the multi-selection action bar in both editions. The bar always floats over the page and never sits under the table: `"bottom"` fixes it to the bottom of the viewport (above a visible pagination), `"top"` fixes it to the top of the viewport and enters from the top; `table.bulkActionsTopOffset` (px, default 24) moves it below a fixed application header. React applies it through `getBulkActionsMenuPositionMode`, and `getBulkActionsMenuWrapperStyle`; Vue sets `data-position="top"` and an inline `top` on `.yayaw-bulk-menu-wrapper`. Coverage: React `bulk-actions-menu.test.ts` and `table-component.test.ts`, Vue `bulk-actions.test.ts`.

## Bulk action feedback

Bulk delete, copy, edit, export and select-all feedback follows the table locale in both editions. The copy lives in the shared `bulk-feedback.ts` contract (English by default, French for `fr*` locales), with singular and plural forms. Hosts override any key with `translations.bulk.feedback` (React) or `bulk.feedback.<key>` translation keys (Vue); blank overrides are ignored. A library-run delete (`actions.bulkDelete` or the per-row `actions.delete` fallback) reports how many rows were deleted in both editions; a host `onBulkDelete` handler keeps its own message. Coverage: React `bulk-feedback.test.ts`, Vue `bulk-actions.test.ts`.

## Bulk editing

When `onBulkEdit` is absent, `actions.bulkUpdate(ids, patch)` opens the catalogue bulk editor in both frameworks (Vue `BulkEditor.vue`, React `CatalogueBulkEditor`); the record form (`CatalogueForm`) never edits a bulk draft, and in Vue a bulk draft closes an open record view first. A supplied callback keeps precedence. The editor captures the selected IDs, starts with values common to all targets, and applies only added fields. It uses each row's edit permission and conditional field rules. Reserved identity/timestamp fields and fields with `bulkEdit: false` are excluded. Rows resolving to different form types cannot share an editor.

`context.bulkEdit` exposes `ids`, `rows`, and added `fields`. Field and collection validation still applies, while the full-row schema is omitted because untouched required fields need not exist in a patch. A form transform receives the patch containing those added fields.

Return `{ success: false, failedIds: ["remaining-id"], error: "..." }` for a partial failure. `failedIds` must be the complete subset still requiring an update. Successful targets are removed from the selection, and retry sends only the remaining IDs with the retained draft. A failure without `failedIds` retains every target. Invalid completion reports never silently clear targets.

The catalogue bulk editor starts with no prepared fields. Both editions use a searchable Add a field picker, flat rows with the existing field editors, and per-field removal. Only added and currently editable fields are sent. Optional clear actions use shared type conventions and pass the field schema before being offered; boolean values remain explicit switches. Draft validation disables Apply to N rows until valid. The target count shrinks after partial success while the added fields and draft survive. The shared record presentation defaults to a right drawer on desktop and mobile, with a footer outside the scrolling body. Existing onBulkEdit precedence, permissions, transforms and Vue's opt-in JSON mode remain intact. Shared bulk-editor fixtures cover clear values; integration tests and real-browser flows cover addition, search, removal, validation, explicit clearing, target isolation and retries.

React resolves persistent entity IDs separately from table selection IDs. Positional row IDs are never sent in place of existing record IDs, and partial successes clear only the corresponding selected rows.

## Inline selection dismissal

React and Vue inline multi-selects use removable chips, search in the same field,
and anchored listboxes with checkmarks and keyboard navigation. The editor height
follows the table density. The field spans the cell's width, and its list matches the field. Toolbar and saved-view buttons use regular font weight. Options do
not expand the table row, disabled options cannot be toggled, and clearing all
choices submits an empty array. Selections retain their configured primitive types.
Outside interaction or focus leaving the editor flushes the current draft and
closes only after acknowledgement. A close requested during autosave waits for
that save; validation and transport failures retain the draft for correction or
retry. Escape cancels changes that have not been submitted. An in-flight write
cannot be undone by Escape. Unchanged dismissal does not issue an update.
`showDelayIndicator` displays the same thin debounce progress bar in both editions
and keeps it visible while saving, with reduced-motion support. Arrow keys
highlight options. Enter adds the highlighted option and saves, or saves the
current selection when nothing is highlighted. Clicks still allow multiple
changes in one edit. Enter on **Create…** waits for the saved option before
committing the cell. Backspace removes the last enabled chip when search is empty.

A `select` or `multiSelect` form field with `searchOptions` edits inline in
both editions (other field types with `searchOptions` still open the full
form). The inline editor is the chips field above; a single select holds at
most one chip, and picking or removing it saves at once. Typing at least
`searchMinLength` characters (default 3) calls `searchOptions(query, context,
signal)` after `searchDebounceMs` (default 300); a newer query aborts the
previous request. The list shows the server's results even when their label
lacks the typed text, plus the known options whose label contains it. Results
stay known for the session, so a chosen value keeps its label and is saved
with its original type. `resolveOptions` labels values missing from the
options when the editor opens. A failed search shows its message in the list
and keeps the editor and draft. React `tests/inline-option-search.test.tsx` and
Vue `inline-edit.test.ts` cover search, typed saves, label retention, failures
and the inline eligibility rule.

An empty inline single select saves its first choice in both editions. Vue passes
`null` rather than `undefined` to keep Reka's combobox controlled when no value is
selected. The React and Vue inline search suites cover selecting and saving a
server result from an initially empty cell.

The same searched editor offers the field's `createOption(label, context,
signal)` in both editions: when the typed text matches no known option label
(ignoring case) and no search is running, the list ends with a "Create
"{label}"" entry (`inline.create_option`, French « Créer « {label} » »). Picking
it calls `createOption` with the trimmed text; the returned option must carry a
persisted value. A multi-select adds it to the chips and keeps editing; a single
select saves it as the whole edit. While it runs the entry shows the loading
label and is disabled; a failure shows its message in the list and keeps the
editor and draft. The editor is left only after the creation settles, so the
host can open its own form from `createOption` and resolve with the saved
record: in a multi-select, focus or clicks leaving for that form do not commit
while the creation runs, and the search field takes the focus back once the
option is added. Both test files cover multi and single creation, a creation
running while focus is outside the editor, the existing-label rule and
failures.

The Vue product demo now includes an editable Tags column. Regression coverage
includes portalled Vue choices, filtering, primitive IDs, empty selections,
focus dismissal, autosave/blur races, failure/retry and Escape. React runtime
coverage also exercises same-event change/dismissal, overlapping close requests
and a newer draft arriving during an in-flight write.

## Cards, inline editing, and reset

Vue gallery and Kanban use the same pagination state as the table. Local rows are filtered and sorted before slicing, using natural text ordering and type-aware number/date comparisons that match the table; server pages are not sliced twice. Kanban grouping follows toolbar grouping, configured lanes apply only to their configured field, and rejected updates restore the previous lane. Card properties use the column renderer, and image cells accept HTTP(S), relative paths, blob URLs, and supported image data URLs.

React inline editing resolves the catalogue for each row and honors hidden/disabled predicates, row permissions, asynchronous field validation, and schema transforms. Collections, custom fields, and remote pickers use the full catalogue editor.

Vue inline editing honors the column/table `debounceMs`, validates against the catalogue, cancels unsaved timers on Escape/unmount, and keeps errors available for correction. `allowInlineEdit` now defaults to `true` in both editions; actual cell editing remains opt-in through table or column `inlineEdit.enabled`.

In both editions an editable boolean cell flips and saves on one click (or Enter/Space on the focused cell), with no editor left open: neither edition opens a switch or a checkbox any more. A click that edits a cell never reaches the row either: Vue stops it in the cell, as React's cell button does, because opening the editor replaces the clicked element before the row could recognise it, which opened the record under the editor. Covered by `tests/inline-edit-affordance.test.tsx` and the Vue `inline-edit` suite.

`displayVariant: "switch"` on a boolean column draws the cell as a switch in both editions (an empty value draws it off). A click on the cell flips and saves it as above, with no editor in between. Covered by `tests/inline-edit-affordance.test.tsx` and the Vue `inline-edit` suite.

Use **`showClearFilters: true` in either framework** to clear search, column filters, advanced filters, and pagination while preserving sorting, grouping, column visibility/order/pinning, page size, display mode, and the selected view. The historical `showResetFilters` option remains a supported alias and invokes this same behavior in both editions. The separate **Reset view** command lives in the view menu in both editions and restores the saved snapshot, or the initial application configuration for a temporary view. Its icon sits in the View settings header by default; `viewResetPlacement: "toolbar"` moves it beside the View settings button as an outline icon button, like the other toolbar icons, in both editions (phones keep it in the settings sheet). Covered by `tests/filter-menu-ui.test.tsx` and the Vue `filter-reset` suite.

Both editions distinguish the column drag-and-drop feature gate from the user's preference. Set `enableColumnDnd: false` to remove the controls and disable reordering. `enableColumnDragDropByDefault` supplies the initial preference and now defaults to `false` in both editions; users can toggle it from a column menu or the Vue Properties panel, and the choice is stored per table. Vue column headers include a keyboard drag handle. Vue Kanban cards expose previous/next lane controls alongside pointer dragging, matching the keyboard outcome provided by React's drag system.

Set `enableColumnResizing: true` to expose resize handles on data columns. Pointer and touch dragging update widths continuously; keyboard users can focus a handle and use Left/Right Arrow in 10-pixel steps, Home for the minimum, and End for the maximum. Double-clicking a handle restores its configured size. Set `enableResizing: false` on an individual column to keep it fixed. Selection and actions columns are always fixed. Valid widths are stored in `columnSizing`, restored by saved views, and included in shareable table URLs. The feature defaults to `false` in both editions so existing layouts remain unchanged.

Without resizing, widths still follow the content, but long cell text wraps within a 480px cap instead of widening its column, so a sort or a page change cannot push the other columns or make the table overflow. React wraps data cell content in a `max-w-120 whitespace-normal break-words` block; Vue's `.yayaw-cell` keeps its 480px cap and wraps. Dashboard table widgets keep one line per record, so their `fit` mode shows as many records as before. Coverage: React `tests/cell-text-wrap.test.tsx`.

Both editions compose Shadcn Empty for table, Kanban, and Gallery. Search, column filters, or active advanced rules produce a filtered-empty message and a Clear filters action, regardless of toolbar reset flags or visibility. The action clears filtering inputs, returns to page one, and preserves sorting, grouping, column layout, display mode, page size, and the selected view without persisting its draft. Unfiltered empty data has no reset action; inactive advanced rules do not count as active filters. Custom empty-state copy and `show: false` apply to every mode, and loading/error states suppress the empty message. Shared `tests/fixtures/empty-states.json` scenarios and React/Vue integration tests cover these outcomes, URL isolation, and recovery after clearing filters. React installs the `empty` registry dependency; Vue ships the adapted Empty composition with its standalone CSS tokens.

Column header menus expose the same outcomes: ascending/descending sort, filter this column, pin left/right, unpin, hide, and the persistent reordering preference when each capability is enabled. Table, gallery, and Kanban render the configured empty state, and pagination is hidden when all rows fit on one page.

## Export, selection, and refresh

Toolbar export retrieves **all matching rows**, respecting the current search, column filters, advanced-filter join, and sort. Vue applies the same query to local data before export. Server export and select-all use the shared page collector; a server page-size cap does not truncate results when `meta.pageCount` or `meta.totalCount` describes the full result. Without metadata, a short page ends the collection. An inconsistent empty page, a failed request, or the 1,000-page limit reports an error instead of handing partial rows to the export callback. An export already in progress keeps the query and column order captured when it started; its button stays disabled until completion.

CSV export includes visible data columns in display order. Bulk export includes only selected rows. Columns defined with `enableExport: false` never leave the table, in either edition: not in a file export, a Connect destination's `columns` or a connector mapping. The `onExport` and `onBulkExport` callbacks retain their existing signatures and take precedence over the built-in download. A column with an `accessorFn` exports what that function returns for each row, as displayed or as stored, in CSV, PDF and the Excel item; `actions.exportFile` requests never carry the function, so a server export computes such values itself.

Both editions retain selected records across page and page-size changes. Deselecting one row keeps the other selected rows, including rows outside the current page. Returning to a page replaces cached selected records with the freshly loaded versions. Changing search, filters, sort, or grouping clears the selection by default; set `preserveSelectionOnQuery: true` to retain it in either edition. Both tables accept controlled row-selection state. A delayed select-all result cannot replace a newer selection or query, and select-all respects row selection permissions. `selectAllMaxRows` caps select-all in both editions: when the matching rows exceed it, the action stays visible but disabled, labelled with the limit ("Narrow the filters to select all ({max} rows at most)", `selectAllLimit` in Vue, `bulk.select_all_limit` in React), and no row is loaded; the cross-page load also stops if the count grows past it. `exportMaxRows` caps the Export screen the same way in both editions: an export of more matching or selected records stops before any file is written, with `tooManyRows` ("Too many records to export: narrow the filters ({max} at most)."); a host `actions.exportFile` builds its own file and is not capped. Provide stable row IDs (or `getRowId`) for server pagination; positional indexes cannot identify records across pages. Off-page selected rows retain their last loaded values until fetched again.

Vue refreshes the active list after built-in mutations and table query invalidation. Invalidating an aggregate or an older cached page does not reload the visible list. If a deletion removes the last server page, the table requests the preceding valid page; local data shrinkage also clamps pagination. Consumer-owned action callbacks remain responsible for their own persistence and follow-up refresh unless their documented result explicitly requests library handling.

## Filter editing and keyboard interactions

Both editions enable the Notion-style filter menu by default: a searchable column list from the always-visible "+ Filter" control or the view settings' Filter screen, one chip per rule under the toolbar, and an advanced filter that combines the rules with And / Or. The shared `utils/filter-menu.ts` (synced to Vue by `contracts:sync`) defines the operators per column type, rule completeness, chip summaries and the period sentences; `tests/filter-menu-suite.ts` runs it under both runners. React keeps the menu's state (incomplete rules, the open chip, the advanced view, the join) in jotai atoms keyed by table, so the toolbar, column menus and the settings screen share it; Vue keeps it in `createFilterMenuStore`. Incomplete rules are drafts: they show as dashed chips but never reach the query, the URL or a saved view. Typed text and numbers commit after a 500 ms pause, on Enter or on blur, and Escape restores the committed value. Date rules accept relative tokens, rolling ones (`$last2Weeks`, `$next3Months`) included, resolved to days when the query is sent. `table.toolbarDateFilter` and the date columns of `table.filterBarColumns` keep one period rule (`filter-bar-<column>`) each, outside the chips; choosing such a column from the Filter screen opens its period. The date rule editor follows Notion too: a segmented Relative / Exact date / Date range radio group, "This / Past / Next" with a count and a unit for relative periods (`relativeDateParts` and `relativeDatePartsToken` map them to tokens), and a month calendar (`calendarMonthWeeks`, `dateRuleDays`, `pickRangeDay`) that highlights the period and picks a day or both ends of a range. The former React filter components (`AdvancedFilterPanel`, `EnhancedFilterChip`, `FilterPresetsPanel`, `ModernAddFilterDropdown`, the per-type filters and `useFilterPresets`) are removed; saved views cover presets. Vue's former `AdvancedFilters` and `FilterRule` components are removed. React `tests/filter-menu-ui.test.tsx`, Vue `advanced-filters.test.ts`, `filter-bar.test.ts` and `relative-dates-ui.test.ts`, and the `date-filter`, `facets`, `tags` and `views` e2e specs cover it. Select and multi-select rules preserve multiple primitive values, including numeric zero and boolean false, and existing operator aliases remain editable when loaded from saved views or URLs.

Filter controls use the React `filters.*` translation keys, with English and French defaults. Table feedback and reusable field/collection controls inherit the table translations; standalone fields retain their English fallbacks. Date-only values from native inputs represent a local calendar date in both editions, including time zones west of UTC. The Options panel and row menus move focus when opened and restore it on dismissal. Row menus support arrow keys, skip disabled actions, and use a modal confirmation with trapped focus for deletion. A failed deletion retains its confirmation for retry.

## Date filter values

Date rules compare whole days, so both editions write, store and send their
values as calendar days, `YYYY-MM-DD`: one day, or `[first, last]` for
`between` (ordered, both days included), for date and timestamp columns
alike. Every filter date picker is day-granular: React's calendar (single or
range) and its Today, Yesterday, Last 7 days, Last 30 days and This month
shortcuts, and Vue's native date inputs. No filter offers a time, so every
date operator (`equals`, `notEquals`, `before`, `after`, `between`, and the
older `greaterThan`, `greaterThanOrEqual`, `lessThan`, `lessThanOrEqual`
aliases) carries days. Chart clicks (`between` over the bucket's first and
last days) and dashboard filters already wrote days; the calendar sends its
visible range as a `dateRange` scope of days, not as rules.

Older links, saved views and React presets could hold instants at the viewer's
local midnight, such as `2026-09-24T22:00:00.000Z` for 25 September in Paris.
Both editions read them as the viewer's days whenever rules enter the table
state: when they read a URL, apply a view (React's `seedTableViewState`
included) or a preset, or commit a rule from the editor; chart clicks add
days. The saved-view comparison reads both sides the same way, so an older
view is not marked modified, and dashboard KPIs normalize the rules of the
view they query (`dashboardViewParams`). A rule keeps its shape (one value or
a list); values that are not dates stay for the editor's validation. The
shared `date-filter-days.ts` holds the one implementation (`calendarDay`,
`dateFilterDays`, `normalizeDateFilterRules`), and `matchesContractFilter`
compares the record's day in the viewer's zone with the rule's days for Vue's
local data and every client fallback; React's `clientFilterFunctions.date` now
delegates to it.

React's range shortcuts live in its date popover; Vue's native inputs have no
shortcuts. This framework-native difference predates the calendar-day values
and does not change the rules either edition writes.

Coverage: the shared `tests/date-filter-days-suite.ts`, run by both runners
(days, wall-clock times and instants, older instants from Europe/Paris and
America/New_York viewers, `between` bounds in either order, each day operator,
each edition's URL reading and saved-view application, chart buckets and
calendar ranges); React `tests/date-filter-picker.test.tsx` and the URL and
view-state tests; Vue `components/filters/advanced-filters.test.ts`; and the
Playwright `e2e/date-filter.spec.ts`, which picks a range from the column
filter and opens an older link in both editions and both zones.

## Relative date filters and date-time values

Both editions accept relative tokens as date rule values: `$today`,
`$yesterday`, `$tomorrow`, `$thisWeek`, `$lastWeek`, `$nextWeek`,
`$thisMonth`, `$lastMonth`, `$nextMonth`, `$thisYear`, `$lastNDays` and
`$nextNDays` (N from 1 to 3660, today included); `before` / `after` with
`$today` reads "before / after today". The filter menu's date editor offers them
under "Relative", next to "Exact date" and "Date range", with a rolling
"Last / Next N days, weeks, months or years" row (`$last2Weeks`), and hides
the day inputs while a token is set; chips show the translated label
(`filters.relative.<key>`, English and French built in).

Tokens are kept as they are in table state, URLs, saved views,
`table.defaultFilters` and destination queries (export files, Connect,
schedules). The shared `table-contracts.ts` resolves them with
`tableFilterContext(table, locale)` (`table.timeZone`, the locale,
`table.weekStartsOn`, `table.viewerId`) wherever a request leaves the table:
`compatibleListParams` (list, fetch-all pages, bulk "select all"),
`facetCountParams`, `toAdvancedFiltersParam` (aggregate) and
`matchesContractFilter` for local data. A period becomes `between [first,
last]`; `notEquals` excludes the period; `before` takes its first day and
`after` its last. Weeks start on `table.weekStartsOn`, else the locale's first
day (`Intl.Locale` week info, then a region table). `$viewer` becomes
`table.viewerId` in any rule, or reaches the server unchanged without it.
React's secondary hooks that build their own requests (planning, record
pickers, global calculations) resolve with the runtime's zone and locale and
no `viewerId`.

A `date` column or form field with `withTime: true` holds ISO 8601 instants.
Cells default to the `dateTime` preset (a column's own preset or pattern
wins), and forms and inline edits use a native `datetime-local` input in the
column's or field's `timeZone`, saving the instant in UTC
(`dateTimeInputValue` / `dateTimeFromInput` in the shared `value-format.ts`,
DST-aware). `generateDataTypeFields` passes `withTime` and `timeZone` to form
fields, and `resolveDataTypeEditor` picks the `datetime` inline editor. Sorting
compares instants; filters compare the instant's day in the zone.

Coverage: the shared `tests/relative-dates-suite.ts` (token resolution, week
starts by locale, zones, operators, `$viewer`, list and facet params,
datetime conversions) run by React `tests/relative-dates.test.ts` and Vue
`src/relative-dates.test.ts`; token persistence in URLs and views in
`tests/date-filter-days-suite.ts`; React `tests/relative-dates-ui.test.tsx`
and Vue `src/components/relative-dates-ui.test.ts` (relative select, chips,
local filtering with `weekStartsOn`, resolved `list` params, datetime form
field and inline editor).

## Behavioral parity matrix

The parity contract covers user-visible behavior and serializable catalogue/action contracts. Component names, framework primitives, DOM structure, slots, and framework-native escape hatches remain specific to React or Vue.

| Surface | Shared behavior | Regression evidence |
| --- | --- | --- |
| Defaults and feature gates | Common defaults for editing, filters, column DnD/pinning, grouping, pagination, selection, views, debounce, URL state, and page sizes | Shared `behavior-defaults.json`, executed by both test runners |
| List/filter/view contracts | One-based action pages, both page-size/search aliases, multi-sort, simple and advanced filters, aggregate labels, normalized saved views | Shared `parity.json`; both `contracts-parity.test.ts` suites; view-state suites |
| Date filter values | `YYYY-MM-DD` days in requests, URLs and views; older instants read as the viewer's days; inclusive `between` | Shared `date-filter-days-suite.ts`; React `date-filter-picker.test.tsx`; Vue `advanced-filters.test.ts`; Playwright `e2e/date-filter.spec.ts` |
| Relative dates and date-time | Relative tokens and `$viewer` kept in views/URLs, resolved in requests with zone, locale week start and `viewerId`; `withTime` columns and fields edit ISO instants | Shared `relative-dates-suite.ts`; React `relative-dates-ui.test.tsx`; Vue `relative-dates-ui.test.ts` |
| Toolbar | Create/export order, icon mode, callback/static custom actions, action context, three placements, clear-filter shortcut | Vue `yayaw-data-table.test.ts`, `filter-reset.test.ts`; React toolbar and filter-reset suites |
| View manager | Default/system views, dirty state, create/update/delete/share permissions, recoverable persistence | Vue saved-view suites; React view-manager suites |
| Columns | Sort/filter/pin/hide menus, mandatory/utility locks, persistent DnD preference, pointer and keyboard reorder, optional resizing stored in views/URLs | Shared contract/view-state suites; Vue `catalogue-controls.test.ts`, `yayaw-data-table.test.ts`; React column and URL-state suites |
| Display modes | Shared mode registry, fallback for unavailable modes, grouping and pagination, card renderers, configurable empty state, one-page pagination hiding | Shared `display-modes.test.ts`; Playwright `e2e/views.spec.ts` in both editions; Vue `parity.test.ts`; React gallery/Kanban suites |
| First load | One request for the first page, the loading state until it answers (React skeletons, on the server too; Vue overlay), views mounted once and loading their data once | React `table-loading.test.tsx`, `initial-rows.test.tsx`; Vue `table-loading.test.ts`; Playwright `e2e/filetree.spec.ts` |
| Kanban updates | Permission-aware local and server moves, failure recovery, authoritative remote counts/cursors, accessible non-pointer movement, handle or whole-card drag (`dragFromCard`) | Vue `parity.test.ts`; React Kanban suites and `kanban-drag-from-card.test.tsx` |
| Kanban lanes per view | `kanban.lanes` by grouping column (`order`, `hidden`) in saved views and as the table default, merged column by column; hidden lanes hide their cards and are listed under the board; the settings edit them (show, move up/down, reset); server boards arrange their loaded lanes alike | Shared `tests/kanban-lanes-suite.ts`; React `tests/kanban-lanes-avatars.test.tsx`; Vue `components/kanban-lanes-avatars.test.ts` |
| Kanban undo | Ctrl/Cmd+Z takes back the newest card move (drag, keyboard), Ctrl/Cmd+Shift+Z or Ctrl+Y moves it again, through the same update path; 50 moves per board, cleared when the grouping changes; other shortcuts stay with the table; local and server boards | Shared `tests/kanban-history-suite.ts`, `tests/selection-shortcuts-suite.ts`; e2e `kanban-moves.spec.ts` |
| Kanban lane colors | Notion-like lanes tinted by their value (chosen palette color, `groups[].color`, option `color`, else automatic theme token; empty lane gray), pill titles, tinted counts; `laneColors` switch and per-lane color in the settings, saved with views; server boards alike | Shared `tests/kanban-colors-suite.ts`; React `tests/kanban-lanes-avatars.test.tsx`; Vue `components/kanban-lanes-avatars.test.ts` |
| Initials avatars | `avatar` on image columns, Kanban, List and Gallery settings: initials and a stable hue from the name where there is no image; decorative beside a shown name, labelled in cells | Shared `tests/initials-avatar-suite.ts`; React `tests/kanban-lanes-avatars.test.tsx`; Vue `components/kanban-lanes-avatars.test.ts` |
| Selection | Controlled state, cross-page cache, select-all race protection, optional query persistence | React `selection-parity.test.tsx`; Vue component/action suites |
| Catalogue forms | Generated fields, conditions, async values/options, nested collections, validation, transforms, patch mode | Shared `form-scenarios.json`; both form-contract suites and mounted form suites |
| Table picker | Local/server query, controlled single/multiple selection, typed IDs, isolated URL state | React `table-picker-parity.test.tsx` and picker unit tests; Vue form-component tests |
| Bulk actions | Permissions, catalogue editing, frozen targets, partial failure retry, callback precedence | Shared bulk fixtures; React form/bulk suites; Vue bulk suites |
| Inline editing | Catalogue validation, debounce, cancellation, permissions, optimistic rollback; anchored panel, spreadsheet keyboard, errors in the panel, undo, paste and fill previews | React inline-form suites, `inline-edit-redesign.test.tsx`; Vue inline-edit suites, `inline-edit-redesign.test.ts`; shared `tests/inline-edit-suite.ts`; Playwright `e2e/inline-edit-popover.spec.ts` |
| Export and refresh | All matching pages, current query/order, partial-result protection, mutation refresh/clamping | Shared paginated fixtures; both action suites |
| Export screen and CSV | `enableExport`, `accessorFn` values, "Choose columns", view file name, French labels, yes/no, safe CSV, `exportCsvSeparator` | `tests/export-model-suite.ts`; React `tests/export-screen.test.tsx`, Vue `export-screen.test.ts`; `e2e/view-tabs.spec.ts` |
| Accessibility and i18n | Translated controls, menu/dialog focus, row activation, column/Kanban keyboard alternatives | Vue keyboard suites; React mounted interaction suites |
| URL state | Compatible query keys when enabled; a link's page kept on arrival and on back/forward; a new search, filter or sort on the first page, a repeated one on its page; a page past the last one moved to the last; back/forward sets only what changed, so the same query loads nothing again; a host router that keeps its location in `history.state` (Vue Router's `current`) is kept in step with every write (`history-url.ts`, shared), so Back from a page opened from the list returns to its search, filters and page; a search or filter still waiting in its pause (React 150 ms, Vue 40 ms) is written before a pointer press or Enter/Space, so a record opened right after typing keeps the last keystrokes; other keys keep the pause, and a pending write is dropped when the table unmounts; isolated in-memory state when disabled | React `url-sync-parity.test.tsx` and `url-page-parity.test.tsx`; `history-url.test.ts`; Vue `use-table-state.test.ts`, `yayaw-data-table.test.ts`, `table-actions-parity.test.ts` and state/catalogue-control suites; `queries` fixtures of `parity.json` in both contract suites; Playwright `e2e/views.spec.ts` and `e2e/filetree.spec.ts` |
| Layers | `--z-*` levels, surface depth (`surface + 10 × depth`), popovers portalled into their surface, Escape and outside click close one layer at a time with focus return | Shared `tests/layers-suite.ts`; React `layers.test.ts`; Vue `layers.test.ts`, `inline-options-layer.test.ts`, `tag-items.test.ts`; Playwright `e2e/layers.spec.ts` (`?example=layers`) |
| Value formats and field kit | `defineValueFormat` contract, cascade library < table < column < row, per-usage overrides, tolerant locale parsing, export/import round trip; one editor spec per type for forms and inline cells (formatted number input, one date input for date and date-time, week start per language), EN/FR labels | Shared `tests/value-format-contract-suite.ts`; React `value-format-contract.test.ts`, `data-type-editors.test.tsx`, `relative-dates-ui.test.tsx`; Vue `value-format-contract.test.ts`, `inline-edit.test.ts`, `relative-dates-ui.test.ts`; Playwright `e2e/layers.spec.ts`, `e2e/value-formats.spec.ts` |
| Field types | `money`, `range`, `priceOrPercent`, `measure`, `time`, `dateRange`, `zonedDateTime` (skipped and repeated times), `timeZone`, `color`, `file`, `image` (form), `richText` (sanitized HTML or Markdown), `templateText`, `pastedList`, `keyValue`, ordered and primary `choices`, rich options (flag, avatar, color, icon, detail), link inference: one declaration (`typeOptions`) for text, checks, export, import and filters; the same kit editor in forms, inline cell panels and bulk editing, EN/FR labels | Shared `tests/field-types-suite.ts`; React `field-types.test.ts`, `field-type-editors.test.tsx`; Vue `field-types.test.ts`, `field-kit/types/field-type-editors.test.ts`; Playwright `e2e/field-types.spec.ts` (`?example=field-types`) |
| Distribution | TanStack Table 9.2.4 with matched explicit features, generated React and Vue registries, and the repository Vue example | Adapter compatibility tests, type checks, full tests, Vue builds, registry sync/pages build |

## Verification and distribution

`bun run e2e` runs `e2e/*.spec.ts` with Playwright against the React preview
(`examples/record-presentation-preview`) and the Vue demo, both on
`?example=views`, which render the same `examples/views.ts` records. Each spec
runs once per edition, so an observable difference fails one project.

`bun run test` registers all React tests through `bun:test` and preloads a browser environment for mounted form tests. `bun run vue:test` covers Vue and the shared fixtures. Run type checks, the Vue build, `registry:sync`, and `registry:pages` before publishing copied code. React test files are excluded from consumer registry output. Immutable released snapshots are unchanged by a feature PR.

Both toolbars offer 2XS, XS, S, M, L, XL, and 2XL density via `extra-extra-small`, `extra-small`, `small`, `medium`, `large`, `extra-large`, and `extra-extra-large`. Shared metrics target 20, 24, 32, 40, 48, 60, and 72px rows before borders, coordinating cell padding, controls, and thumbnails. Text follows the same scale (10, 11, 12, 14, 14, 16, and 18px, with a line that fits the control height) for cells, headers, group headings, cell editors, and list lines; list properties stay 2px smaller, never below 10px. M is unchanged. The inline picker is a native radio group (one tab stop, arrow keys move the choice). Shared density fixtures and interaction tests cover the scale, its Tailwind classes, isolated selection, configured defaults, and display-mode round trips.

Every icon-only toolbar control (view settings, data, density, facets, search, add item, new folder, view actions, view tabs' More and New view, and the compact view trigger) and the row-action controls use styled tooltips on hover and keyboard focus, repeating their translated `aria-label`, with composed menu triggers. The host controls translations; Vue includes French defaults and the companion Yayaw example localizes its React labels. UI choices remain scoped to the table without affecting saved views or URL state.

## Data types

`TABLE_DATA_TYPES` in the shared contract is the source for generated form fields, inline editor selection and filter defaults. `tests/fixtures/data-types.json` enumerates every public type; `tests/data-types-parity.test.ts` verifies both runtimes, and React/Vue component tests verify the actual controls and invalid JSON correction flow.

| Type | Generated form / inline editor | Filter family |
| --- | --- | --- |
| text, string | text / text | text |
| code | textarea / textarea | text |
| number | number / number | number |
| boolean | switch / boolean | select with true/false |
| date | date / date | date |
| url, image | url / url | text |
| json | json / json | text |
| select, tag | select / select | select |
| multiSelect | multiSelect / multiSelect | multiSelect |
| dynamicType | resolved per row using typeKey | text across mixed types |
| custom | explicit catalogue or editor required | text or application filter |
| actions | no data editor | no data filter |

JSON form drafts preserve incomplete input, validate before schemas, and submit parsed JSON values. Primitive option identities, unknown choices and whitespace survive selection edits. Calendar inline writes now use `YYYY-MM-DD` in both editions, matching generated form writes; React consumers with `Date`-only inline schemas must accept the date string. Multiline editors use Enter for a newline and Ctrl/Cmd+Enter or dismissal to commit. Explicit form catalogues retain authority over missing, hidden and disabled fields. Generated bulk fields exclude heterogeneous dynamic types. Computed accessors need an explicit write mapping before inline editing can be enabled.

## Cell actions

`cellActions` and `copyable` on a column draw small controls after the cell's value: add a note, edit a relation, open a link, copy. An action with `placement: "start"` is drawn before the value instead (such as showing every record that shares it); both editions mark that group `[data-cell-actions="start"]`, the group after the value keeping `[data-cell-actions=""]`, and the copy action always ends the cell. Both editions resolve them with the shared `cell-actions.ts` (`resolveCellActions`), so order (declaration order, the copy action last), visibility, links (`href` opens a new tab with `rel="noopener noreferrer"` and never calls `onClick`), counts (hidden at 0), `disabled` and `reveal` match. Each action is `[data-cell-action="<id>"]`, labelled by `label` (aria-label and tooltip); an action without an icon shows its label as text.

Actions follow the table density like row actions: their height is the density's control height (16 px in 2XS, 24 px in S, 28 px in M, through 44 px in 2XL) and their text follows the cell's. React sizes them with `--yayaw-inline-control-height`, Vue with `--yayaw-density-control`. Clicks, double-clicks, pointer-downs and keys on an action stay on it: they never open the row, start inline editing or begin a drag. `reveal: "hover"` hides an action until its cell is hovered or focused, only on devices that can hover. The copy action shows "Copied" for 1.5 s.

They render wherever the cell renders: the grid, List, Kanban and Gallery cards, and the display value of an inline-editable cell (hidden while it edits). Icons are framework values (a React node, a Vue component), the only difference between the two declarations.

Verification: `utils/cell-actions.test.ts` covers the shared resolution; `tests/cell-actions.test.tsx` and the Vue `components/table/cell-actions.test.ts` render the same column and assert the same markup, labels, link attributes and click isolation. The shared Products example puts a hover link and the copy action on its Name column; both demos render the same sizes at 2XS and M, and React was also checked at S and in the List view.
## Inline editing in an anchored panel

Both editions edit a cell in a panel anchored over it (`inlineEdit.surface: "popover"`, the default; `"cell"` keeps the former editor inside the cell). The panel is at least `INLINE_PANEL_MIN_WIDTH` (280 px) wide, 420 px for long text, JSON and custom editors, flips above the cell near the bottom of the viewport and sits on the layer stack (`--z-popover`, inside the surface around the table), so the row keeps its width and height. The cell's display stays in place underneath (`aria-expanded`, `aria-haspopup="dialog"`). The panel (`role="dialog"`, `data-inline-panel`, named "Edit {label}") holds the same editors as before (field kit, searchable lists, chips), the error of the last refused value (`role="alert"`, linked with `aria-invalid` and `aria-describedby`) and a reminder of the keys. Booleans flip in one click and places and tags keep their own floating editors (`inlineEditorUsesPanel`). React stops the panel's events from bubbling through the portal to the row; both editions treat a list the panel controls (`aria-controls`) as part of it (`inlinePanelOwns`), so picking an option does not close the panel first.

Spreadsheet keyboard (shared `inlineCellKeyAction` and `inlineEditorKeyAction`): arrows move between editable cells (`adjacentInlineCell`); Enter or F2 open the editor; a printable key opens a typed editor with that key and Backspace/Delete open it empty; Enter saves (Ctrl/⌘+Enter in multi-line text and JSON); Tab and Shift+Tab save and move to the next or previous editable cell; Escape cancels. Focus goes back to the cell each time.

Errors: a precise, translated message (`inline.invalid_json`, `inline.invalid_url`, `inline.unknown_option`, the field kit's parse messages, the column's `inlineEdit.validate(value, row)`) blocks Enter and keeps the input. A catalogue field that a rule hides or locks while its editor is open is refused with `inline.not_editable` ("This field cannot be edited inline." / « Ce champ ne peut pas être modifié dans le tableau. »): React's `validateInlineFormValue`, Vue's inline save, paste and fill. A refusal from the host's `update` (`success: false` with `fieldErrors[field]` or `error`, such as a 422) shows in the same place: React calls the provider's `update` directly when there is one, Vue already did.

"Editable is visible": the outline and the icon show on hover and focus only on editable cells (`inlineEdit.hint: "always"` draws the outline at rest); in a table that edits in place, the header of each read-only column shows a lock (`data-inline-locked`, "Read-only" / « Lecture seule »). `inlineEdit.canEdit(row)` refuses a cell per row, on top of `canEditRow`.

After a save the cell lights up (`data-inline-saved`) and a toast says "{label} updated" / « {label} modifié » with Undo; Ctrl/⌘+Z outside a field undoes the last change of the last 10 s (`createInlineUndoStack`). A save slower than 600 ms shows "Sending…" / « Envoi… » in the cell (`data-inline-slow`). `inlineEdit.saveMode: "confirm"` waits for Enter instead of the `debounceMs` autosave.

Paste and fill (`inlineEdit.paste`, `inlineEdit.fill`, default on): pasting a spreadsheet column on a focused cell (`parseClipboardColumn`), dragging the fill handle, or Shift+↓/↑ then Ctrl/⌘+D, plan the change with each target cell's own reader and validation (`planInlinePaste`, `planInlineFill`) and preview it: "N values will change", refused and ignored counts, before and after. Apply saves the changed cells through their own update and offers one Undo for the batch.

Other column options: `inlineEdit.component` (React `ComponentType<InlineCustomEditorProps>`: `value`, `row`, `label`, `error`, `errorId`, `onChange`, `onCommit(value?)`, `onCancel`; Vue a component with `modelValue`, `row`, `label`, `error`, `errorId` emitting `update:modelValue`, `commit` and `cancel`) edits a custom type in the panel; `inlineEdit.onCreateOption(label, { row, signal })` offers "Create "{label}"" in a select or multi-select cell when the column has no remote search (a stand-in for a field-level creation hook); `inlineEdit.primary` puts a star on the chips of a multi-select and moves the chosen one first (the first item of a list is its main one, `withPrimaryFirst`). `surface`, `hint`, `saveMode`, `paste`, `fill` are also table options (`table.inlineEdit`, plus `undo`); the column wins (`resolveInlineEditBehavior`).

Outside a table, `InlineEditField` (React and Vue) renders the same cell editor for one field of a record (a record sheet, a card) and saves through `onSave(value, row)` (resolve `false` or `{ success: false, error }` to keep the editor open with the message).

Labels are in the shared `inline.*` keys (EN and FR), overridable by the host's translations. Verification: shared `tests/inline-edit-suite.ts` (React `tests/inline-edit-contract.test.ts`, Vue `src/inline-edit-contract.test.ts`); React `tests/inline-edit-redesign.test.tsx`; Vue `components/table/inline-edit-redesign.test.ts`; Playwright `e2e/inline-edit-popover.spec.ts` on `?example=data-types` in both editions.

Known gaps: the display of a list does not mark its main item beyond putting it first; while a list is open, Base UI (React) and Reka (Vue) hide the rest of the page, the chips included, from assistive technologies, so the star and remove buttons are reached by pointer, Backspace removes the last chip; Vue's portalled option list is hidden from the accessibility tree by Reka's combobox, as before this change.

## Editable cell affordance

Number columns are end-aligned in both editions: the header, every cell (custom `cellRenderer` output included) and the footer calculation. Vue marks those header and body cells with `data-align="end"`.

An inline-editable cell says so before it is clicked. Hovering it shows a pointer cursor and draws a field: the page background and a 1 px inset border, over the row's hover tint. On hover or keyboard focus it also shows an icon named after its editor, from the shared `inlineEditorIcon`: a pencil for text, lines for `textarea`, a chevron for `select`, a checklist for `multiSelect`, a tag for tag columns, `#` for `number`, a calendar for `date` (with a clock for `datetime`), a link for `url`, a pin for `location` and braces for `json`. A `boolean` cell shows none. The icon floats in a small bordered chip over the cell's end (its start for right-aligned numbers), so hovering never changes the cell's size. One click anywhere in the cell, or Enter, starts editing; a link shown in the cell keeps opening. A single `select` opens its option list on that same click: React renders its Select open, Vue calls `showPicker()` on its native `<select>` (a browser without it, or a keyboard start after a slow options load, only focuses the field). Read-only cells keep the plain row tint. A cell with cell actions shows no icon: its actions end the cell. Both editions mark the cell with `data-inline-editor="<editor>"` and the icon with `data-inline-icon="<icon>"`, and both give the edit hint "Click or press Enter to edit" (React tooltip, Vue `title`; French « Cliquez ou appuyez sur Entrée pour modifier » in Vue). Nothing shows while the cell edits.

Verification: `tests/inline-edit-affordance.test.tsx` and the Vue `components/table/inline-edit.test.ts` ("editable cell affordance") assert the same markers for text, select and date cells and leave read-only cells unmarked. The hover field and chevron were checked in the Vue demo (Status) and the React Views example (Site).

## Tag items

Tag columns (`type: "tag"`, or `select`/`multiSelect` shown as tags) take `tagItem(value, row)` and `onTagClick(value, row)`, so a tag can follow its row's data instead of a fixed option: a deal's activations named after each activation, green once published. `tagItem` returns `{ label?, tone?, icon?, title? }` for each value; every field falls back to the option's label and color. Both editions resolve colors with the shared `tag-items.ts` (`tagItemAppearance`): a tone (`neutral`, `success`, `warning`, `danger`, `info`) wins over the option's `color`, `tagColorMap` and the automatic palette color, and shows even with `coloredTags: false` since it carries meaning. `success`, `warning`, `danger` and `info` tint the tag like a catalog color, from `--yayaw-success`, `--yayaw-warning`, `--yayaw-danger` and `--yayaw-info` (falling back to green, amber, the theme's `--destructive` and the theme's `--primary`), with text mixed to a 4.5:1 contrast on the tint in light and dark themes; `neutral` is the muted tag. Values may be records: keys use their position, and `tagItem` gives their label.

With `onTagClick`, each tag is a `<button type="button">` marked `[data-tag-button]`. Clicks, double-clicks, pointer-downs and keys on a tag stay on it, as with cell actions: no row click, no inline editing, no drag. `title` is the tag's tooltip; the icon (a React node, a Vue component) is drawn before the label at 12 px. A "+" next to the tags is a `cellActions` entry.

`tagActions` adds a menu to each tag in both editions. Each action declares
`id`, `label`, `onSelect(value, row)`, and optional `icon`,
`visible(value, row)`, `disabled(value, row)` and `destructive`. Visible actions
keep their declaration order within the normal and destructive groups; the
destructive group comes last, in red, after a separator when both groups exist.
Tags with visible actions expose `aria-haspopup="menu"` and `aria-expanded`.
Click, Enter and Space open their menu; right-click, the Menu key, Shift+F10 and
touch long press also open it. When `onTagClick` is present, primary activation
keeps calling it and contextual activation opens the menu. A tag without visible
actions keeps its previous behavior. Trigger and menu events stay isolated from
row activation, editing, dragging and the row context menu. Menu positioners
derive their layer from the trigger's ancestors, including animated target
z-index values, so nested drawers and dialogs cannot cover them. Ordinary
surfaces use body portals to escape clipping; native modal dialogs keep the
menu inside their browser top layer. React also preserves the active Vaul
drawer's portal container when that container actually contains the trigger.

The shared Products example offers a Category tag menu that copies the product
name and raw category value. Its Status tags combine a primary copy action with
the same context menu. React and Vue regression tests cover action selection,
visibility, disabled and destructive ordering, and click isolation;
`e2e/tag-actions.spec.ts` exercises both editions in the browser.

They apply wherever the table draws the cell: the grid and the List, Kanban and Gallery cards. Feed cards keep the option labels and colors.

Verification: `utils/tag-items.test.ts` covers tones and fallbacks; `tests/tag-items.test.tsx` and the Vue `components/table/tag-items.test.ts` render the same record-valued column and assert the same labels, buttons, titles, colors, icons and click isolation. The shared Products example gives its Status tags a tone (active green, draft amber, archived muted).

## Automatic page size

Both editions accept `table.enableAutoPageSize: true` (default: false). In table
mode the rows-per-page selector offers Automatic, followed by the computed row
count while active. Capacity uses the available viewport or scroll container,
header/footer space and the measured row heights in their display order.
Unseen rows use the smallest visible row as an estimate. A row counts for at most twice the median
measured row, so one unusually tall row scrolls inside the table instead of
ending the page before it. Capacity may decrease
for later pages with taller rows and grows again after viewport/density changes
to avoid oscillating page-size requests. The layout identity uses the container
width, since an intrinsic table width can shrink on a later page without any
viewport change. Header wrapping and footer dimensions affect the measured fit
but do not invalidate that capacity ceiling when navigating between pages.
Once a scroll container overflows, it remains the height reference while it
contains the table and permits scrolling, even when a smaller page fits inside
it. Both editions cover this in `auto-page-size.test.ts`.
Resize, density, column width
and asynchronous content changes trigger recalculation; the table scroll area
is bounded for unusually tall rows or expanded groups. Page sizes stay positive
integers capped at 500, including in server `list` requests. The current first
record is used to choose the new page when capacity changes; selection follows
the existing pagination contract. The selector remains available on a single
non-empty page when the feature is enabled.

`table.defaultAutoPageSize: true` (default: false) starts table views in
Automatic mode when `enableAutoPageSize` is enabled. This includes a newly mounted
table, a saved-view switch, and returning from Gallery/Kanban. Numeric sizes remain
selectable and stay fixed through resize and server loading within the current view.
Without this opt-in, switching views returns to fixed pagination as before. URLs
and saved views retain the effective numeric size; with the opt-in, that number
is only the initial fallback until rows can be measured.
Gallery/Kanban do not claim to fit cards using table-row measurements. These
limitations are identical in React and Vue. Empty/hidden tables wait for usable
row measurements. Observers and animation frames are released on unmount.
On the first page, a measured size smaller than the rows loaded (a server
rendering at `defaultPageSize`) keeps their first rows without a request in
both editions; see [Server rendering](#server-rendering).

Regression coverage uses the same capacity fixtures in both test runners, with
framework-specific default-mode/selector tests and real-browser resize/density verification
in the runnable examples.

## Grouped row rendering

Both editions render groups as expandable headings using the configured column
header, accessor value in the column's number or date format, and option labels
(including zero and false). Date columns always group by calendar month, with or
without `accessorKey`/`accessorFn`: the shared `dateGroupKey` keys each record by
its local `YYYY-MM` and `groupHeadingLabel` heads the group with the month's name
in the table locale ("March 2026", "mars 2026"). Headings count leaf records
across nested groups and never aggregate unrelated category IDs.
Expanded records retain all their ordinary cell values. Synthetic headings do not
activate or edit a record, and their selection controls only select permitted leaf
IDs. Selection-disabled tables use the full visible column span. Groups initially
expand when grouping changes; subsequent toggles remain local presentation state.

Enable `table.enableGrouping` and `table.showToolbar`, and keep eligible column
`enableGrouping` flags enabled. By default (`table.groupingScope: "page"`)
grouping is local to the supplied records: a server that paginates before
returning records produces page-local groups. With `groupingScope: "all"`, an
active grouping makes both editions load every row matching the search, filters
and sort through `actions.list`, page by page (100 rows per request, the shared
`loadAllGroupedRows` in `utils/grouping-scope.ts`), up to `table.groupingMaxRows`
[2000]. The groups then cover all those rows on one page: pagination is hidden
and the page leaves the query key. Past the cap both editions show the
`grouping.truncated` notice ("Groups cover the first {count} rows. Narrow the
filters to group all of them."). Table, Kanban, Gallery and List share the
view's grouping, so they all group the loaded rows. Local records (no
`actions.list`) are already grouped in full.

Records without a value in Kanban lanes, Gallery sections and List sections are
grouped under one heading from the shared `emptyGroupLabel`: "No value", or
"Aucune valeur" in French locales. `null`, `undefined` and an empty
string share the `""` group key from `groupValueKey`, so moving a Kanban card to
that lane writes `""` in both editions.

Coverage: shared `tests/fixtures/grouped-rows.json` (including date columns with
and without an accessor), React `tests/grouped-rows.test.tsx`, Vue
`src/grouped-rows.test.ts`, the grouping scope in React
`tests/grouping-scope.test.tsx` and Vue `src/grouping-scope.test.ts`, the shared helpers in `tests/contracts-parity.test.ts`,
React Kanban/Gallery group suites and Vue `src/empty-group-label.test.ts`, plus
browser interaction in both editions.

## Optional filter bar

`table.filterBarColumns` declares an ordered subset of static-option, server-searched (`optionsLoader`) or boolean columns. `table.showFilterBar` defaults to false, with a reactive `showFilterBar` component override in both frameworks. Column labels and choices come from the catalogue; disabled and unknown columns are excluded. A `date` column listed there gets a period instead of choices (any date, the relative choices of date rules, or days from / to): it is kept as one advanced filter rule (`filter-bar-<columnId>`), so charts, calendars and every other display mode filter by it and hosts receive it as any date rule.

In both editions the optional bar sits below the title and above the standard view, search and Options controls, with 16 px between each section. Both editions use filter icons, searchable checkbox pickers and native column-filter state. Multiple choices retain their original numeric, string or boolean IDs. Hidden columns may still be filtered; hiding the bar preserves the query. Options exposes the same controls even while the bar is hidden. Reset and saved-view changes update the pickers. A column with an `optionsLoader` is searched as in the filter menu, through the shared `useRemoteFilterOptions` hook (React) and composable (Vue): nothing is requested while its picker is closed, `optionsSearchMinLength` and `optionsSearchDebounceMs` apply, the picker shows the loading, error and minimum-length states, and selected choices keep the labels already loaded. Text and range filters remain in their existing filtering surfaces.

A column with `filterSelection: "single"` makes its quick filter a single choice, for the always-visible filters that used to be classic selects (yes/no, one status). Its menu lists a translated "All" first, then the options as radio choices; picking one applies it and closes the menu. The value is stored alone (`false`, `0`, `"sent"`), not in an array, so hosts receive what a classic select sent; "All" removes the filter. The trigger reads "Header: Label" while a value is set. The search field appears only for more than 8 choices or server-searched options. `filterSelection` defaults to `"multiple"`, unchanged. In both editions an active trigger, single or multiple, takes the muted background.

When a column provides both static options and `optionsLoader`, quick filters and advanced filters search the static labels locally before merging the current server results. Server results are not filtered again by their labels, because the server may match other fields. Selected values retain their labels and stay available even when they do not match the search.

Regression coverage: `tests/filter-bar.test.tsx` and Vue `components/filters/filter-bar.test.ts`, including false/zero IDs, multi-selection, server-searched options, mixed static/server search, hidden columns, Options synchronization, preference toggles and native reset. The filter-menu UI tests cover the same mixed-option search behavior in advanced filters.

Toolbar and historical filter controls use 32px height, 12px regular text, 16px action icons, and 12px dropdown chevrons in both editions. Icon-only actions are 32px squares. This geometry is independent from row density; cell controls and thumbnails still follow the selected density. Table/Kanban/Gallery share a 32px segmented frame whose buttons fit its inner height, keeping active and hovered backgrounds centered. Mode buttons retain translated tooltips, keyboard focus, and pressed state. React and Vue regression coverage exercises focus, display-mode transitions, and density choices; browser checks cover geometry and hover.

The local React Button and Tooltip follow the official [Shadcn Base Vega registry](https://ui.shadcn.com/r/styles/base-vega/button.json), refreshed on September 10, 2026, while retaining local aliases and the shared button-variants export. Vue adapts the official [Shadcn Vue Reka primitives](https://github.com/unovue/shadcn-vue/tree/dev/apps/v4/registry/bases/reka/ui) and [Vega styles](https://github.com/unovue/shadcn-vue/blob/dev/apps/v4/registry/styles/style-vega.css) to the existing standalone stylesheet: button hover/focus states and tooltip content/arrow styling use the same geometry without requiring Tailwind in Vue hosts. Its Tooltip forwards attributes and the trigger reference for composed menus. The table's explicit toolbar sizes override generic Shadcn size defaults; the segmented frame remains a Yayaw composition.

### Built-in default favorite

Both view managers expose the favorite star for the built-in default view as well as saved, shared, and system views. Choosing the default writes `setFavorite(null, context)` and fills its toolbar/menu star after success; an absent or inaccessible favorite has the same visual fallback. Clicking an already-favorite default is a no-op. Temporary unsaved view identifiers remain ineligible. The existing initial URL/host selection and shared-default precedence is unchanged. Regression tests cover clearing a saved favorite, failed writes, retry, and remount in both frameworks.

### Host default view

`table.defaultView` (a view config, e.g. `{ columnFilters: [{ id: "owner", value: ["me"] }] }`) is what the built-in "Default view" shows over the catalogue's defaults, such as filters on the signed-in user's records. In both editions, choosing "Default view", resetting it and deleting the active view apply it, and Reset counts it as unchanged. The table starts from it when no link, `initialView` (Vue), `initialActiveViewId`, favorite or `isDefault` view sets its state; Vue applies it before the first request, React once the saved views have loaded, as it applies a favorite. Saved views still resolve against the catalogue's defaults alone, so a view without filters never inherits the host's. Regression coverage: `tests/table-view-favorite.test.tsx`, Vue `saved-views.test.ts` and `use-table-state.test.ts`.

The view settings button's badge counts the active filters and sorts that the default view (`table.defaultView` over the catalogue's defaults) does not already apply, through the shared `viewSettingsBadgeCount` contract: a table showing its default view has no badge, an added or changed filter counts one, and a sort counts its columns unless it is the default sort. Advanced rules compare by what they filter, not by their ids. Regression coverage: `tests/view-settings-badge-suite.ts` (both editions), `tests/filter-menu-ui.test.tsx` and Vue `advanced-filters.test.ts`.

### Global operation notifications

React uses `sonner` and Vue uses `vue-sonner` for transient operation feedback: saved views, CRUD, exports, toolbar and bulk actions, and asynchronous action failures. Hosts mount one Sonner/Shadcn `Toaster`; the table never mounts a duplicate outlet or inserts a notification block that shifts content. Vue keeps internal status records for partial-operation retry handling. Loading, inline-save progress, field validation and actionable form/list errors remain contextual. The Vue distribution externalizes `vue-sonner` so its notifications reach the host's singleton; registry installation adds that dependency. Matching view/row/action regression coverage verifies the shared notification outcome.


## Facet panel

`table.facets` puts a panel of facets beside the records, the same in both
editions: each configured column lists its values with their number of
records, and a click filters the table. `TableFacetsConfig` is `{ columns,
position?: "left" | "right", defaultOpen?, limit?, showCounts?, showZero?,
width? }`; a column is an id or `{ id, label?, limit?, sort?: "options" |
"count" | "label", showEmpty? }`. Facets take select and tag columns (status
columns included), multi-select and tags columns, booleans (Yes, No) and a
file tree's parent column (folders, "Root" for the top level). Columns with
`enableFiltering: false` or of other types are left out.

The shared `facets-model.ts` (synced to Vue, server-safe) owns every rule:

- `resolveFacets` (the facets a configuration offers: `facetKind`, defaults,
  the folder column from `folderTreeOf`), `facetsShownIn` (every display mode
  but the Form view);
- the selection is filter state: `toggleFacetValue` writes the rule the filter
  menus write (`isAnyOf` for selects, booleans and folders, `contains` for
  lists, `isEmpty` for "No value" or "Root", which replaces the values and is
  replaced by a value), keeps the rule's id, and joins with AND;
  `facetSelection`, `clearFacets`, `selectedFacetCount`, and `canToggleFacet`
  (no clicks while the view matches any rule with OR: the panel says so);
- counts: `facetCountParams` (the view's query without the facet's own rule,
  so a facet keeps offering its other values), `facetAggregateParams`
  (`groupBy: [{ columnId }]`, `metrics: [{ fn: "count" }]`, as charts ask),
  `facetCountsFromAggregate`, and `loadFacetCounts`: `actions.aggregate`
  per facet, else the rows `list` returns for that query (2,000 at most,
  `truncated` beyond, facets sharing a query sharing one load), else the
  table's local rows (Vue's `data`, filtered with `applyTableQuery`);
  `aggregateFacetRows` answers facet requests in memory;
- entries: `facetEntries` (the options' order, else by count; folders in the
  tree's order after "Root", with their location; "No value" last; values no
  record has hidden unless `showZero` or selected), `visibleFacetEntries`
  (the limit, "Show N more", the search offered past the limit),
  `facetKeyTarget` (arrows, Home, End), and the EN/FR labels (`facets.<key>`
  overrides).

Each edition renders the same DOM: React `components/facets/facet-panel.tsx`
(`TableFacetsLayout`, `FacetPanelContent`, `FacetsToggle`) with
`hooks/use-table-facets.ts` (counts in TanStack Query under
`["tableData", tableId, "facets", …]`, so mutations refresh them) and a jotai
atom for the open state; Vue `components/facets/FacetPanel.vue` and
`FacetsToggle.vue` with `composables/use-facets.ts` (counts again after
`refresh()`). The panel is an `aside[data-facet-panel]` titled "Filters"
beside the records on wide screens, open unless `defaultOpen: false`; the
toolbar's button (`[data-facets-toggle]`, `aria-pressed`, a badge with the
number of facets in use) hides and shows it. Phones and compact toolbars
open it as a sheet (`[data-facet-sheet]`: vaul in React, the toolbar's sheet
in Vue). Each facet is a region with its heading, a "Clear" button, pressed
value buttons (`[data-facet-value]`, `aria-pressed`, counts in
`[data-facet-count]`), "Show N more" and a search; "Clear all" empties every
facet. A selection is a rule in the view's advanced filters: in the URL
(`<tableId>-advancedFilters`), saved with views, and listed in the filter
menus like any rule (a chip in React, a rule form in Vue, as before). Tables with facets show the advanced filter menu even
without `enableAdvancedFilters`. Counts keep the previous numbers while new
ones load; a failure shows Retry.

Differences imposed by the frameworks: none observable.

Verification: `tests/facets-suite.ts` runs in both editions
(`tests/facets.test.ts`, `packages/yayaw-table-vue/src/facets.test.ts`):
configuration, kinds, the rules written for each kind, toggling, "No value",
clearing, OR joins, count requests without the facet's own rule, aggregate
answers, the `list` fallback with its cap, shared loads, local rows, entries
and their order, folders with "Root" and Unfiled, limits and search,
keyboard targets and labels. `tests/facet-panel.test.tsx` and
`packages/yayaw-table-vue/src/components/facets.test.ts` mount a table:
counts from `aggregate`, a click writing `isAnyOf` (`contains` for a list),
the other facets' counts under the rule and the facet's own without it,
"Clear all" and the toolbar button. `e2e/facets.spec.ts` on both demos
(`?example=products`): counts matching the data, a click filtering, the rule
in the URL, arrows and Space, a list facet, "Clear", "No value", a reload, the
rule in the filter menus, "Clear all", the toolbar button and the phone sheet.

## Display mode switch, create label and view requests

Both editions show a table's display modes as a segmented control at the end
of the filter chips' row (`[data-toolbar-filter-row]` >
`fieldset[data-display-mode-switch]`): one button per mode with `aria-pressed`
and `data-layout`, labelled up to four modes and icon-only (with an
accessible name) beyond. It shows with two modes or more, is hidden in the
compact toolbar (whose view menu lists the modes) and with
`table.displayModeSwitch: false`; the view menu's own choices are unchanged.

`table.createLabel` names the create button and keeps it labelled when
`actionsAsIcons` folds the other actions to icons; the compact toolbar still
folds it to its icon, with the label as its accessible name.

`onCreate(initial?)` (a React prop, a Vue prop or `@create` listener) hands
creation to the host's own flow (a dialog, a wizard, a page): the create
button calls it instead of the built-in form, and so do the views' new-row
clicks (with the lane or day as `initial`) and Vue's `openCreate()`. The
button then shows without `actions.create`; `table.allowCreate: false` still
hides it, and Import still needs `actions.create`. Covered by
`tests/host-create.test.tsx` and the Vue `host-create` suite.

`viewRequest` (`{ key, config, viewId?, replace? }`) asks a mounted table to
show a view: applied once per new `key`, over the current view unless
`replace`, pushed to the history. A request present at mount is ignored.

Dashboards: the edit banner, `periodInHeader`, `kpiLinks` and the section
bars' "Section n · layout" behave the same in both; a linked number turned
off returns the table to its widget's own view, not to an unfiltered table (see
`docs/DASHBOARD-SCREENS.md`). Covered by `tests/dashboard-model-suite.ts`
(both editions), `tests/dashboard-screen.test.tsx`,
`tests/toolbar-display-mode.test.tsx`,
`packages/yayaw-table-vue/src/dashboard-screen.test.ts` and
`packages/yayaw-table-vue/src/toolbar-design.test.ts`.

## Theme tokens

Neither edition writes a colour of its own in components: states read the
theme's tokens (`primary`, `destructive`, `muted`, `chart-1`…`chart-5`), and
the few states no token names read a variable with a fallback a host may set:
`--yayaw-success`, `--yayaw-warning`, `--yayaw-info`, `--yayaw-highlight` and
`--yayaw-file-*` (file tree icons). Selected things share one surface, the
theme's `accent` with `accent-foreground`: the selected view tab, a linked
number that is pressed (inside a `primary` outline) and, softened, selected
rows. The bulk action bar is the theme's strong surface: `primary` with
`primary-foreground`, as a floating pill; its destructive action mixes
`destructive` toward `primary-foreground` to stay readable. Tags take their
shape from `--yayaw-tag-radius` (default `0.35rem`; `9999px` draws pills) and
`--yayaw-tag-font-weight` (default `400`). Tag colors are theme tokens too:
the palette people pick (`gray`, `brown`, `orange`, `yellow`, `green`, `blue`,
`purple`, `pink`, `red`) reads `--yayaw-tag-<name>` with the old hex as
fallback (`tagPaletteColor`), and a value without a color of its own takes one
of those tokens (never gray) from its stored value (`automaticTagColorName`),
so a theme recolors every tag, option dot and Kanban lane. Chart series and map
markers, which need a concrete color, keep a hue from the value
(`automaticTagHue`). Kanban lanes read `--yayaw-kanban-lane-tint` (7%),
`--yayaw-kanban-lane-tint-dark` (14%), `--yayaw-kanban-lane-border-tint` (22%)
and `--yayaw-kanban-card-surface`. `tests/theme-tokens.test.ts` fails on a
new colour literal or Tailwind palette class in either edition; its `EXEMPT`
list names the files that hold colours as data (tag palette, chart and map
models, the printed export, media backdrops) and why.

## Responsive view menus

Both editions use a single desktop toolbar row: view, search, custom actions,
export, link sharing, then create. `actionsAsIcons` controls desktop labels.
Below 768px, or when the available container cannot fit the row, the toolbar
becomes **view / create / data actions**. The labelled data panel contains search,
custom actions, export and sharing. Compact targets are at least 44px.
Desktop uses an anchored panel; compact presentation uses a scrolling modal with
Back navigation and focus management. Quick filters move into its Filters screen.

The view panel contains selection, favorites, direct presentation and density,
settings, save, reset and delete. `enableViews: false` retains the View settings
entry. Column header filter/sort shortcuts still work.

| Setting | Table | Kanban | Gallery |
| --- | --- | --- | --- |
| Search / filters / sort | Yes | Yes | Yes |
| Grouping fields | Up to 2 | 1 | 1 |
| Density | XS, S, M, L, XL, 2XL | Hidden | Hidden |
| Properties | Columns, sizing, pinning | Card properties | Card properties |
| Footer calculations | When enabled | Hidden | Hidden |
| Card presentation | Hidden | Title, properties, labels | Also image, ratio, fit, size |

Catalogue flags and column capabilities further restrict these controls. Changing
mode retains inactive settings. Archives is a custom application action, never a
built-in record operation. See `examples/responsive-toolbar-react.tsx` and the Vue
product demo for host actions and compact composition.

`utils/view-menu.ts` is synchronized into Vue by `contracts:sync`; its mode
capabilities and normalized comparisons use common `tests/fixtures/view-menu.json`
fixtures. A filtered saved view starts clean; density, footer visibility, cards,
columns, search, filters, sort, grouping and page size participate in comparison.
Row selection and the current page do not. Advanced-filter identities, labels and edit timestamps are excluded; date values and AND/OR semantics remain significant. Manually restoring the saved settings
removes the blue indicator. Temporary views never show a saved-view difference.

Save changes remains visible and disabled when clean, with a desktop tooltip and
compact explanatory text. Save as new view remains separate. Reset view uses
Lucide ListRestart and never writes records. Legacy `showClearFilters` and
`showResetFilters` remain filter-only controls in Filters. Favorites do not require
save permission; failed or delayed saves preserve newer drafts.

A saved view's `columnVisibility` only overrides the columns it lists: a column it
does not mention (a view saved before the column existed, or one that lists only
the columns it changed) keeps its catalogue visibility, `columns.visible`, in both
editions, as a link does. React stores what differs from the defaults and merges
them back on read; Vue resolves the view against the defaults in `applyView`.
React `tests/url-sync-parity.test.tsx` and Vue `use-table-state.test.ts` cover it.

`footerCalculationsVisible?: boolean` is included in snapshots; omitted legacy
values inherit the initial visible setting, subject to the feature flag. No
control sets it to `false` any more: "Edit calculations" (not saved) sets it back
to `true`.
Desktop sharing copies the current URL. Mobile uses native sharing when available,
falls back to copying, and silently accepts cancellation. It does not change a
saved view's organization visibility.

Reset restores the complete saved snapshot, including an empty grouping. A
Kanban lane in an inactive presentation never groups a table. Temporary views
restore the application defaults. Grouped headers, selection and leaf cells keep
the configured column order; React action cells retain native table-cell layout.
Utility columns remain visible when a data-only default visibility list is used.
Their automatic positions do not dirty a saved view or suppress its initial application;
shared fixtures still detect changes to the order of data columns.

Both editions start a table in its configured `columns.order`: the listed
columns that exist, in that order, then the others in definition order, with
`select` first and `actions` last. A link's `<tableId>-order` is completed the
same way (the `columnOrders` fixtures of `tests/fixtures/parity.json` in both
contract suites). React writes `<tableId>-order` only once the user moves a
column, so back and forward show the column order each URL names; the
Properties menu and the bulk export follow the order the table shows (React
`tests/initial-column-order.test.tsx`, Vue `initial-column-order.test.ts`,
`e2e/views.spec.ts` in both editions).

The view panel follows its content height and uses a single Shadcn scroll area
only when needed. Compact height includes the drawer handle, header and safe-area
inset so the last action stays reachable. React keeps the toolbar mounted while
filtering or sorting requests load, preserving the open screen and keyboard focus.

The responsive React example's list adapter applies global search across all data
columns, typed quick filters, advanced AND/OR predicates, sorting and pagination
in that order. Remote consumer handlers remain responsible for the same query
contract. Both runnable examples include an application-owned `onBulkEdit` editor
that updates selected records, alongside the generated bulk catalogue form. React
custom writes refresh both record and calculation queries. Vue observes callback
changes after mount. React bulk icon buttons expose labels before hover and reveal
their text on keyboard focus.

Regression coverage includes actual React preview row order and filter results,
reset after grouping/density changes, saved filtered views, and selected-record
writes, plus equivalent Vue saved-view, bulk callback and grouped-layout tests.

### Advanced filter drafts

React and Vue keep numeric values and operators in a local editor draft until
Enter or the confirmation button is used. Typing `24`, zero, negative decimals,
or a range must not update the query between keystrokes. Blank or incomplete
numeric values cannot be applied; Escape discards edits. New Vue rules remain
outside query and saved-view state until their first application. The shared
`numeric-filter-drafts.json` cases verify both editions, including server request
counts in Vue and action calls in React. The runnable examples expose advanced
filters, with flat menu rows, ordinary inputs, and no implicit 0–100 slider or
extra nested card/scroll containers.

Vue column-header filter shortcuts open a local draft for the requested column.
Their tooltip-composed dropdown uses an explicit button anchor so it remains
visible and works with both mouse and keyboard.

Display mode and inline density use matching labelled button rows in both editions: equal-width choices, a muted selected background, no enclosing segmented border and no redundant mode tooltips. Both preserve keyboard focus and `aria-pressed` selection; density remains exclusive to Table mode.

## Gantt planning

Both editions support optional `displayModes: ["gantt"]`, `table.gantt`, `table.planning`, and
`actions.planning.load/preview/apply`, or no planning adapter at all when the gantt date columns are
mapped. The civil-date engine, record normalization, adapters, transactions, session, labels and the
`planning/timeline` model are copied by `contracts:sync`. See [Gantt configuration](GANTT.md),
[engine](PLANNING-ENGINE.md) and [persistence](PLANNING-ADAPTERS.md) for defaults and transactional
requirements.

Each edition renders the timeline with its own component — React `components/gantt-view.tsx`, Vue
`components/planning/GanttView.vue` — so a Gantt reaches its table's rows the way Kanban and Gallery
do: the table's own selection and title cells in the left column, row click through to the record
details, the loading overlay and the bulk-actions anchor. Both components compute rows, virtualization
geometry, bar placement, dependency paths, header cells and every date edit from the same shared
`planning/timeline` model, so behaviour stays equivalent while each presentation uses its own idioms
and theme tokens. The planning dialog stays a single shared surface, since it is a modal form with no
table state. A task from another source renders without cells rather than disappearing.
Without `table.gantt.titleColumn`, both editions title tasks with the first visible data column in
the current column order (never `select` or `actions`), so a hidden first definition is skipped.
Gantt groups its timeline by the first grouping level (`maxGroups: 1`, like List): `timelineRows`
(`groupBy`) returns heading rows between the tasks, grouping root tasks by their record value with
descendants under their root, and both editions head them "Column: value" (`formatters.group`, "No
value" when empty) with a count, a read-only span bar and a chevron whose `aria-expanded` and
"Collapse/Expand Column: value" label match. Dependency paths skip headings and tasks of collapsed
groups. Covered by the shared timeline suite, React `tests/gantt-grouping.test.tsx` and Vue
`components/planning/gantt-view.test.ts`.
In the table view, both editions put a planning button (Gantt icon, "Planning" label) after the
first data cell to open the task dialog, only when the planning allows date, hierarchy or dependency
edits: a read-only planning has nothing to edit there, so its rows show no button. Covered by React
`tests/planning-grid-button.test.tsx` and Vue `components/table/planning-grid-button.test.ts`.

Equivalent shared fixtures cover the four dependency types, signed/calendar offsets, summaries,
source identity collisions, invalid/cyclic/incomplete graphs, flags, permissions, stale previews,
atomic failure and idempotent retries. The shared timeline suite covers the week origin, zoom widths
and navigation steps, inclusive bar spans, collapsed ancestors, the centred date marker, the edit and
resize flags, and the mutations a pointer or arrow key produces. DOM tests cover draft retention,
exact relation previews, cancellation and instance isolation in the dialog; per-edition component
tests cover each timeline's own wiring, including the default title column (React
`tests/gantt-title-column.test.tsx`, Vue `components/planning/gantt-view.test.ts`). Both editions use the same bounded virtual timeline; hidden
links remain available in the editor and constrain planning.

### Embedded Gantt examples

Both editions are available in the Gantt guide's existing framework tabs and
Preview / Code controls. The examples share tasks, calendars and dependencies,
including a release in a second source. Both support preview, cancellation,
application, view switching, reset and theme inheritance. The Yayaw example
verifier checks the actual pinned React and Vue registries, including the other
embedded examples, before building the two production preview bundles.

### Responsive view settings

- React and Vue use compact labelled selectors for Gallery and Kanban cards. Properties use persistent checkbox screens within the view menu.
- Gantt zoom, first weekday and dependency visibility live under View → Gantt settings. Timeline navigation and reload remain next to the timeline; saved-view and URL keys are unchanged.
- Mobile and constrained toolbars keep settings choices inside their existing drawer, sharing one header, focus boundary and scroll region. Back restores the originating control. Long lists retain scrolling; short panels do not force a scrollbar.
- Planning task and dependency dialogs use bottom sheets below 768px, with bounded height and touch targets. Timeline scrolling remains available independently.
- Density and display choices use normal font weight, including selected options. Share uses the same 32px desktop height and 44px minimum mobile target as other toolbar actions.
- Regression coverage: `tests/view-settings.test.tsx`, Vue `components/card-controls.test.ts`, and the shared planning workflow suite. Browser checks cover React and Vue desktop/mobile view settings and toolbar dimensions.

## Saved view permissions

`TableView.canEdit` and `TableView.canDelete` are optional, independent host-resolved permissions in React and Vue. `false` prevents the corresponding manager and local-storage action. Omission preserves the existing behavior. System views and `allowViewSave: false` remain read-only regardless of these flags. Selecting, copying and favoriting a shared view do not require ownership. These flags describe UI capabilities; remote persistence must enforce current actor, scope and write authorization itself.

Coverage: React saved-view manager tests and Vue saved-view interaction tests cover read-only shared views and independently allowed edit/delete actions.

## Shared record presentation

`TableConfig.presentation` controls view, create, edit, and catalogue bulk edit in both registries. It accepts `"drawer" | "modal" | "inline"` or `{ desktop, mobile? }`. The default is drawer everywhere; an omitted mobile choice inherits desktop. The shared breakpoint is below 768px. Mobile drawers fill the viewport width, desktop drawers default to 40rem, and modals default to 48rem within viewport limits. Explicit legacy widths remain supported. Inline records are embedded page sections, separate from cell editing.

The root choice overrides the legacy `details.presentation`, `FormConfig.presentation`, `form.presentation`, and `form.layout.mode` fallbacks. The latter layout alias is now accepted by both editions. Standalone details/forms accept the same responsive shape. Application-owned `onBulkEdit` callbacks, Vue's explicit JSON compatibility editor, and nested confirmations/collection editors retain their own presentation. The built-in bulk default changes from a desktop modal/mobile bottom panel to drawer.

View, edit, and bulk share Shadcn theme tokens, headers, padding, scroll regions, and form footer placement. View-to-edit keeps the same surface mounted; cancel discards the draft and returns to consultation, and successful save refreshes consultation. With an activity log, the edit form of a record shows the record view's Details | Activity tabs (fields kept mounted, fields reloaded after an undo): React `form-activity.test.tsx`, Vue `form-activity.test.ts`. Stable portal/teleport targets preserve fields and drafts even when resizing between inline and overlay presentations. Submitting/validating forms block closing; focus returns to Edit after cancel/save and to the opener when an overlay closes.

Verification: `tests/fixtures/record-presentation.json`, React `tests/record-presentation.test.tsx`, Vue `components/forms/record-presentation.test.ts`, and the existing form/bulk/details integration suites cover defaults, responsive inheritance/overrides, legacy precedence, all four operations, save/cancel continuity and draft retention. Run the comparable examples with `bun run records:dev` and `bun run vue:dev` (`?example=records`), including mobile and gallery/Kanban activation.

## Video record consultation

React and Vue accept `DetailField.type: "video"` in built-in and standalone record views. Values can be an HTTP(S) URL or `{ url, poster?, tracks? }`; caption tracks use `{ src, srcLang, label, default? }`. Source, poster and caption URLs follow the existing HTTP(S) policy. Invalid sources render as text, invalid posters/tracks are omitted, and empty values retain the standard empty label. Both editions expose native controls, inline playback, metadata-only preload, no autoplay, an accessible field label, and optional captions. Uploaded media without caption data does not gain synthetic captions. Gallery thumbnails remain images; activating a gallery card opens the configured record view.

Shared `tests/fixtures/record-media.json` exercises URL validation, posters, captions and empty values in React and Vue DOM tests. Both record presentation examples include the same video record; the Vue example is available from `demo/App.vue?example=records`.

## Typed delete confirmation, related lists and record extensions

- `table.deleteConfirmation: { type: "typed", match?: "title" | "column" | "text", column?, text?, bulkMatch?: "count" | "text", caseSensitive? }` (serializable, default off) applies to the built-in row Delete action, bulk Delete and the record view's Delete in React and Vue. `details.deleteConfirmation` overrides it for the record view. A record asks for its title (`details.title`, else `name`, `title`, `id`), a column's value (dot paths allowed; a record without the value asks for the word) or `text` (default the localized `DELETE` / `SUPPRIMER`); bulk deletion asks for the selected count or `text`. Comparison trims spaces and ignores case unless `caseSensitive`. Both editions label the field with the value to type, mark a non-empty mismatch `aria-invalid` with a described error, focus the field when the dialog opens, keep Delete disabled until it matches and confirm with Enter. React's row Delete, previously immediate, opens a confirmation only when a typed confirmation is configured; custom delete-typed row actions are unchanged. Shared helpers: `deleteConfirmationValue`, `deleteConfirmationMatches`, `deleteConfirmationPrompt`.
- `details.sections` accepts `{ kind: "related", id, title, source, foreignKey, localKey?, columns, sort?, limit?, empty?, rows?, open?, add?, collapsed?, hidden? }`. Static `rows` are filtered by `foreignKey` (a value or a list) against `localKey` (default `id`); otherwise `details.loadRelated(section, row, { value, sort, limit })` loads them once the section is open and on screen (IntersectionObserver; immediately without it). Both editions sort, limit (with an "N more" note), show loading, empty, error and Retry states, and call `details.onRelatedAction({ action, kind: "open" | "add", section, row, related? })`. Sections listing only related or custom entries keep the fields derived from the columns first.
- `{ kind: "custom", id, title, description?, data?, hidden? }` declares a host-rendered section: React `details.renderSection(section, row)` (or the standalone `renderSection` prop), Vue `#record-section-<id>` or `#record-section` slots with `{ row, section }`. Nothing rendered hides the section. Host fields: React `details.renderField(field, value, row)` (standalone `renderField` prop first; `undefined` keeps the standard value), Vue `#detail-<field-id>` and the new catch-all `#detail-field` slot (rendering nothing keeps the standard value). React render hooks return React nodes (`RecordDetailsConfig<ReactNode>` for typing); Vue uses slots because render functions cannot cross the serializable config.
- Coverage: React `tests/record-details-extensions.test.tsx` and Vue `components/details/record-details-extensions.test.ts` (same cases: helper values, layout, typed record/row/bulk deletion with focus and mismatch, lazy related lists with actions, empty/error/retry, host fields and sections). Both record examples show a contacts list, a custom-fields section and a deletion confirmed by the campaign reference.

## Gallery media workspace and activity shortcuts

- React and Vue share `media-contract`, the native media viewer/thumbnail adapter, deterministic stored-value tag colors, shortcut ownership, and activity undo helpers. Gallery media is opt-in through `table.gallery.media.enabled`; supported types are image, video, audio, document/PDF and file fallback. Preview opens the media, Info opens the record. Playback never autoplays in the viewer; opt-in muted hover samples last five seconds and respect reduced motion.
- `gallery.previewSize` is `small | medium | large` (default medium), independent of card width and serialized with saved views. Runtime `media`, `getMedia`, `renderMedia` and `renderProperties` do not enter persisted state. React render callbacks return React nodes; Vue callbacks return VNodes. Custom renderers own their activation.
- `table.coloredTags` defaults to true with per-column overrides. Neutral tags and wrapping metadata are available on both surfaces. Colors use stored values, including when option labels are translated. Vue's former neutral tags/square gallery defaults can be retained explicitly with `coloredTags: false` and `aspectRatio: "square"`.
- Gallery modifier-click selects without activation; Shift extends the visible selectable range. Table checkbox ranges and gallery ranges share their framework's selection anchor. Ctrl/Cmd+A selects all matching permitted rows across pages, including from body focus when exactly one table is visible. Input/editable/overlay scopes retain native keyboard handling (a dialog hosting the table is its page, not an overlay); multiple tables choose the last interacted scope.
- Ctrl/Cmd+Z reuses `DetailActivity`, `canRevertDetailActivity`, `details.canRevert`, and `onRevertActivity`. Optional `details.history()` supplies `{ row, activity }` for deleted/off-page records. A newer change undone since no longer blocks an older one on the same fields, so repeated undos walk a field back. `transactionId` groups inverses; successful partial results refresh once and are not retried. This is sequential compensation, not an atomic batch transaction. Applications persist history, choose the undo scope, authorize actions and make deletion reversible. Ctrl/Cmd+Shift+Z and Ctrl+Y redo through the opt-in `onRedoActivity(row, undoEvent)`: the host re-applies the undo event's `before` values and appends an event with `redoes: undoEvent.id`. Redo takes the user's newest undo, groups by `transactionId` like undo, runs once per undo event, and stops at a newer change of the user's that is not a redo. macOS Cmd+Y stays the browser's. Clipboard mutations are not inferred.
- Both editions expose custom `rowActions`; React uses an icon node and Vue `iconComponent`. Native media menus add Preview and Copy link; information uses Info. Menus size to content with viewport bounds. Native viewer theme follows the originating table, and closure restores focus.
- Shared regression suites cover shortcut ownership, editable scopes, hidden/multiple tables, deleted-record undo, batch compensation, partial retries, permissions/conflicts, media URL validation, fit/preview sizing, tag identity, navigation and focus. React and Vue record examples demonstrate gallery media and application-owned reversible deletion. PostgreSQL-backed media retention belongs to the companion Yayaw change, not to either registry.

Undo emits one localized success notification only after the entire inverse operation and refresh succeed, including grouped shortcuts. Partial failures keep their error and do not claim success; retries notify once complete. Record activity buttons use the same sentence. `details.labels.undoSuccess` accepts a complete translated sentence with an optional `{action}` placeholder, avoiding grammatical gender inference. Shared fixtures cover English/French messages and S/M/L view serialization with runtime media/renderers excluded in both editions.

Ctrl/Cmd+D uses the existing duplicate action on all selected permitted records, including off-page selections. Both editions block reentrancy/repeat keys, refresh once, select returned copies, retain unprocessed originals on partial failure, and show translated singular/plural feedback. React consumers should pass `getRowId` with stable record IDs when using cross-page or duplicate selection, as shown by the runnable example. `duplicate-shortcut-suite` and browser checks cover both editions.

## Versioned publication gate

React and Vue continue to share the root SemVer version. CI marks a registry
artifact publishable only when both package versions and the release manifest
agree and the generated React, Vue, base, font and index payloads exactly match
the same committed version snapshot. An unreleased change to either edition
keeps the previous public registry in place. Release input detection covers
both editions and shared contracts, including style changes without a
conventional commit bump. No runtime API, defaults or example interactions
change. Regression coverage lives in `.github/scripts/registry-publication.test.mjs`,
`release-inputs.test.mjs`, `release-plan.test.mjs` and `pages-provenance.test.mjs`.

## Remote boards and custom filters

Both editions accept `table.kanban.server`: `queryKey`, `groups(signal)`,
`rows(group, cursor, signal)`, optional `getRowId`, `onActivate`, and localized
`labels` (`loading`, `retry`, `loadMore`, `empty`). Groups return stable `value`,
`label`, and global `totalCount`. Pages return `rows` and nullable `nextCursor`.
The host changes `queryKey` when query, authorization scope or refresh identity
changes, and captures that immutable query in the callbacks. Aborted requests
cannot restore a previous scope. Counts are never inferred from loaded rows.

Remote boards are explicitly read-oriented: no drag mutation, grid pagination,
selection or bulk operations on partially loaded lanes. Cards expose the supplied
activation command. Existing local boards retain their full interaction contract.
Hosts that need bulk work use the grid and its complete selection API. Neither
framework synthesizes rows into the grid cache or trusts client permission checks.

`ColumnDefinition.filterRenderer({ value, onChange })` renders an application
control inside the native filter menu. It uses the same typed column-filter state
as views and reset. The optional historical quick-filter bar remains independent.
The host owns control labels, validation, remote option loading and API translation.
Shared remote lifecycle regressions run in both frameworks.

## Display mode registry

`utils/display-modes.ts` is the single list of display modes, synced to Vue by
`contracts:sync`. It declares each mode's table-only controls, grouping depth,
saved-view/URL settings key and whether it needs a planning session.
`resolveDisplayModes` and `resolveDisplayMode` decide which modes a table offers
and which one renders, so a link or saved view asking for an unavailable mode
shows the same fallback, and the same active switcher choice, in both editions.
Icon maps are typed by `TableDisplayMode`, so a new registry entry fails the type
check until each edition gives it an icon. Resetting a view clears every mode's
settings, including Gantt.

## Scoped row loading

Views that need every matching row of a window, not one page, use
`loadScopedRows` from `utils/scoped-rows.ts` (synced to Vue). It sends the usual
list parameters plus an optional `scope`. A `dateRange` scope names local
calendar days, both inclusive; a row matches when its start (and optional end)
overlaps them, with the same local-day semantics as date filters.

Filtering by scope on the server is preferred. A list action that applied it
answers `meta.scope: "applied"`; otherwise the loader filters each page itself,
so existing hosts keep working with more data transferred. Results are capped
(`maxRows`, 2000 by default): views either show a `truncated` result or, with
`overflow: "throw"`, refuse an incomplete one. Vue's local-data mode filters its
rows the same way. `tests/scoped-rows-suite.ts` runs in both editions.

## First load

A table requests its first page once and its view mounts once. React shows its
loading state (skeletons) from the first render until the first page answers,
then mounts the view with the rows; without `initialData`, the server renders
that loading state too. React used to derive its filters with an asynchronous
query, which held the page query back one render: the first render (and the
server) showed an empty table that the loading state then replaced, so every
view mounted twice, and a File tree listed its root and each folder it opens
twice, with the renderer context's `revision` starting over. Vue mounts its
view at once under its loading overlay, as before. Its `revision` now moves
for a new query or list and for new rows of the query shown (a mutation, a
form submit, another page), not for the first rows of a query, nor when the
URL read on mount (or on back and forward) sets equal values: `listParams`
keeps its object while `tableQueryKey` finds the same query. The Vue File tree
used to list its root three times and each folder it opens twice at load, and
a search's matches twice. At load, both editions now send the page request,
then one `children` request for the root and for each folder the tree opens;
a search sends one page request and one `tree-matches` request.

React `tests/table-loading.test.tsx` checks the loading state first, one
mount with the rows at `revision` 1, one request per folder at load, and the
loading state while a new query loads; `tests/initial-rows.test.tsx` checks
the server rendering without initial rows. Vue `table-loading.test.ts` checks
one request per folder at `revision` 1, a refresh that loads the tree again
and a search that loads it once. Playwright `e2e/filetree.spec.ts` ("lists the
root and each folder it opens once at load, and the matches once for a
search") runs in both editions.

## Server rendering

Both editions render on the server and hydrate; the server sends no request
it does not await, and browser APIs are read after mount. Public contracts
shared by both:

- `initialView: { id?, config, pageIndex? }` (URL sync off) now takes a
  zero-based `pageIndex`: the instance starts on that page, before its first
  request (React writes it in the instance's seeded `page` channel, Vue sets
  its pagination after `applyView`).
- `initialFavoriteViewId` and `initialViewsLoaded`: `initialViews` are the
  whole list `views.list` returns and `initialFavoriteViewId` the favorite.
  The view manager starts loaded with them and asks neither `views.list` nor
  `views.getFavorite` on mount (React seeds its view and favorite queries,
  fresh for 5 s like its seeded views; Vue starts with `loading` false). A
  view the table already shows (the host's `initialView`) is not selected
  again, so its rows do not load twice.
- `table.timeZone`: date columns without a `timeZone` of their own take the
  table's, at config resolution (Vue `defineTableConfig`, React
  `withTableDatePreset`), so every surface that formats a column's dates
  (cells, cards, footers, Feed, record values) uses one zone on the server and
  in the browser. Without it, the runtime's zone applies, as before.
- A smaller page size on the first page of the same query (automatic page
  size measuring fewer rows than were rendered, or a smaller size chosen)
  shows the first rows already loaded, without a request: Vue as current rows
  of the new key, React as the new query's `initialData`, as fresh as the page
  shown (`initialDataUpdatedAt`). A larger size, another page or another query
  loads as before.

Framework-native differences, by design:

- **Vue `serverPrefetch`** loads the first page during the server rendering
  (`onServerPrefetch`), with the tag catalogs, in the state the table starts
  from (the default view or `initialView`), and renders its rows. The page
  lands in the `queryClient` the host passes; dehydrated into the page and
  hydrated before mounting, it is current while that client's `staleTime`
  (0 by default) holds it fresh: the browser hydrates the server's rows and
  sends no `list`. A server failure (or a page past the last one) renders the
  loading state and the browser loads the page. Without `serverPrefetch`, the
  server renders the loading state and requests nothing. React renders
  synchronously and has no component-level prefetch: its server rendering
  shows `initialData` (the default state's first page) or its loading state,
  and its `useQuery` reads a hydrated cache natively (30 s `staleTime`).
- **Vue server actions.** On the server, Vue asks the host for its actions
  (`getTableActions`) once, in setup, and the prefetch uses that object: it
  never calls the getter again after its awaits, where a host getter that
  needs its framework's context (Nuxt `useNuxtApp`) would have lost it. The
  browser follows the getter as before. React has no server prefetch.
- **What waits for the browser.** Vue: footer calculations, facet counts,
  folders, server Kanban boards and the display modes from renderers (Feed,
  Calendar, Chart, Map, File tree, Form, mounted right after hydration), the
  column drag preference and the browser-kept view order (read on mount).
  React runs none of its queries or effects on the server.
- **Compact URL state (both editions).** The URL carries only what differs from the table's
  defaults: column visibility (the columns shown or hidden differently, merged over the defaults
  on read), order and pinning without the locked `select` and `actions` columns (the locks add
  them back), and no page size while it is automatic. Pages send their URL as the Referer of
  every request: a full column state (about 1.5 kB of JSON with `"select"` … `"…count…"`) made a
  host's WAF ban users for SQL injection. Old full links still read. Tests: Vue
  `use-table-state.test.ts`, React `url-sync-parity.test.tsx`.
- With URL sync on, Vue reads the URL during setup. A server-rendering host
  passes the request's query string as `urlSearch` (Nuxt:
  `useRequestURL().search`); the server then renders, and prefetches, the
  link's state, and the browser hydrates that same state without loading it
  again. Without `urlSearch` the server renders the state without the URL and
  the browser applies the link's state as it starts. React reads the URL
  through nuqs, whose framework adapter gives it on the server.

Vue's `DataGrid` no longer renders an empty column header (the actions
column): its empty text node took the next fragment for its own during
hydration.

Verification: `tests/fixtures/server-rendering.ts` (one table started from a
favorite view) drives both editions. Vue
`components/server-prefetch.test.ts` (`@vitest-environment node`,
`renderToString`): the favorite's first page in the HTML with one `list` call
and no other action (aggregates, tags, views, updates), dates in
`table.timeZone`, the dehydratable page, no `window` or `localStorage`; tag
catalogs awaited with the rows; the loading state without `serverPrefetch`
or after a failure; a server board and a renderer mode left to the browser;
`initialView.pageIndex`; the host's actions asked once, in setup, not after
the prefetch's awaits. Vue `components/server-hydration.test.ts` (jsdom):
hydrating the server's HTML with the dehydrated client gives no hydration
warning and no second `list`, `views.list` or `views.getFavorite` (also from
a request URL with `syncUrl` and `urlSearch`); with
`staleTime: 0` the page loads again; the measured first page keeps its first
rows without a request and a larger one loads. React
`tests/server-rendering.test.tsx`: dates in `table.timeZone` on the server,
the view manager started from the host's views and favorite without loading
them, `initialView.pageIndex`, and the measured first page without a request.

## Multiple sorts and filter combination

Both editions keep an ordered list of sorts and send every sort to list actions.
React's sort menu adds a clicked column as the lowest-priority sort, reverses it
on the next click and removes it on the third, numbering priorities when more
than one sort applies; Vue edits the same list with one rule per sort. With two
or more advanced filter rules, both editions offer "Match all / any condition"
(`filters.match`, `filters.combination`, `filters.match_all`,
`filters.match_any`), stored as the rules' `joinOperator` in views and URLs.
Playwright `e2e/views.spec.ts` checks the combination round trip in both
editions.

### Default sort

The sort a table starts from is, in order: the URL (`<tableId>-sort`), the
saved or initial view, then `columns.sort`. Without any of them no sort is
sent and every mode keeps the order `list` returns; the table adds no implicit
order (by id, date or anything else). Modes that define their own order when
nothing is sorted keep it: Feed sends its date column descending. Reset
returns to `columns.sort`. Both editions apply this to every hook of the table
(React reads `columns.sort` through `TableStateSyncProvider`, which now wraps
the whole table, Vue starts its sorting state from it); React used to start
from no sort and only applied `columns.sort` when the default view was chosen
again, so a host that orders by id when nothing is sorted showed React by id
and Vue by the configured column. Playwright `e2e/default-sort.spec.ts`
(`?example=default-sort`, the same rows and list handler in both demos) checks
table, Kanban, Gallery and Gantt with and without `columns.sort`, and that a
URL sort wins.

Initial rows follow the same default. `initialData` (with `initialPageCount`
and `initialRowCount`) is the host's first page of the table's default state:
page 1 at `table.defaultPageSize`, no filters or search, sorted by
`columns.sort` when it is set. Both editions show it at once, on the server and
in the first client render, when the table starts in that state, the
configured sort included. React used to take it only when no sort was set, so
from 3.6.1 a table with `columns.sort` and initial rows rendered no rows on the
server and skeletons until its first request. Unless the host names the sort
it produced the rows with, rows shown under `columns.sort` load again once on
mount in that sort, which corrects rows produced in another order. With
`initialDataSort` equal to `columns.sort` the rows are current: neither edition
requests that page on mount, and an invalidation still reloads it. Rows are
the default state's only: a table starting on another page or page size, with
a filter or a search, or in a URL or view sort that differs from `columns.sort`
waits for its own request, as before (React shows its loading state instead of
them, Vue keeps them under its loading overlay). One earlier difference
remains: rows without `initialDataSort` for a table with no sort at all are
kept by React for its query's stale time (30 s), while Vue loads that page
again on mount; `initialDataSort: []` avoids the request in both.
`utils/initial-rows.ts` (copied to Vue) decides for both editions and
`tests/initial-rows-suite.ts` runs in both suites; `tests/initial-rows.test.tsx`
and Vue `initial-rows.test.ts` check server rendering, the single reload and
its absence, and Playwright `e2e/default-sort.spec.ts` (`&initial=list` or
`&initial=sorted`) checks that the first table each demo paints already holds
the host's rows, without skeletons.

## List view

`displayModes: ["list"]` renders one line per record in both editions: the
selection checkbox, the title column, the chosen properties and the row actions.
`table.list` sets `titleColumn`, `cardColumnIds` and `showCardLabels`; without
`cardColumnIds` every non-title data column is shown. The grouped column is
omitted from properties and lines are sectioned by the first grouping level
(`maxGroups: 1`), headed "Column: value" with a count; empty values read
"No value" ("Aucune valeur" in French), like Kanban and Gallery. Settings are saved in views and in the `<tableId>-list` URL key, and
resetting a view restores `table.list`. The list uses the current page, like
Gallery and Kanban. Density applies to lines as to table rows: both editions
size them from the shared `TABLE_DENSITY_METRICS`, and the density control is
offered in List mode through the registry's `capabilities.density`. Covered by `tests/list-view.test.ts`, Vue
`use-table-state.test.ts` and Playwright `e2e/views.spec.ts` in both editions.

## Manual order per view

`table.manualOrder: true` plus `actions.reorder` offer "Manual order" in both
sort menus (`sorting.manual`; Vue `manualOrder`). It is the sort
`[{ id: "__manual", desc: false }]`, replaces column sorts, and is saved with
views and URLs like any sort. List requests with it also carry `viewId`, the
active saved view or `null` for the default view; the host sorts by that view's
own order. Records are never modified.

While the List view uses this sort and editing is allowed, each line shows a
drag handle driven by pointer events in both editions, so mouse, touch and pen
behave alike (native drag and drop ignores touch), and a focused line moves
with Alt+ArrowUp/ArrowDown. Lines move only within their group; the target
line shows a top marker. The move shows immediately, calls
`reorder({ viewId, id, previousId, nextId }, { row })` and refetches; a failure
shows the error and the next result restores the server order. `canEditRow`
applies. Shared helpers live in `utils/manual-order.ts`; covered by
`tests/manual-order-suite.ts` in both editions and Playwright
`e2e/views.spec.ts`, including a touch drag sent through Chromium's input
protocol.

### List options

`table.list` and saved views also accept `wrap` (default `false`),
`showActions` (default `true`), `propertyAlign` (`"end"` by default, or
`"start"` right after the title), `maxProperties` and `mobileMaxProperties`
(below 768px; the lower limit wins). Both editions normalize and resolve them
through the shared `utils/list-view.ts` and offer them in the List settings
panel. Covered by `tests/list-view-suite.ts` in both editions and Playwright.

The line title has priority over its properties in both editions: with
end-aligned properties the title keeps its natural width (`flex: 1 1 auto`)
and truncates last, while properties shrink three times faster
(`flex: 0 3 auto`) and never exceed 60% of the line, so a long email truncates
before the name. Start-aligned properties keep following the title, with the
same 60% cap. Covered by `tests/list-title-priority.test.tsx` and the Vue
`list-title-priority.test.ts`.

## Number and date formats

`utils/value-format.ts` (synced to Vue) formats numbers and dates in both
editions. `numberFormat` accepts the historical presets (`"space"`, `"dot"`,
`"comma"`, `"locale"`, which keeps two decimals at most everywhere), React's
`decimals` and Vue's `decimalPlaces`, and adds `style` (`decimal`,
`currency`, `percent`, `compact`, `unit`), currency and unit display, min/max
fraction digits, separators applied to any style, `prefix`/`suffix` (the
affixes and separators keep their spaces as stored, e.g. `" kg"`),
`signDisplay`, `negative: "parentheses"`, `percentBase` (`fraction` or
`whole`) and `display: "bar"` with `max` for a progress bar. Dates share the
17 presets, `dateFormat` patterns, `timeZone` and `hour12`. A pattern wins
over the preset (React table cells now honour it, and `timeZone`/`hour12`,
instead of the table's default preset), `timeZone` applies to presets and
patterns alike, and date-only strings are local calendar days that no zone
shifts. `"relative"` uses `Intl.RelativeTimeFormat` in the table locale. Date
columns without a preset take the table's `dateDisplayPreset` in both
editions (Vue's `defineTableConfig` did; React now fills it when it resolves
the config). Date columns without a zone take `table.timeZone` the same way
(see [Server rendering](#server-rendering)). An unknown zone shows local time
and an invalid pattern falls back to the preset instead of failing.

Known difference kept for compatibility: a number column without
`numberFormat` shows the raw value in React cells and card properties
(`1234.5`) and a locale-grouped value in Vue (`1,234.5`); the shared surfaces
(footers, group headings, charts, feed, map, record view, exports…) use the
locale's grouping in both. Set `numberFormat` for identical output.
`tests/value-format-suite.ts` runs in both editions.

### Amounts in several currencies

`numberFormat.currencyColumn` names the row field holding each row's ISO 4217
code (case-insensitive; anything else counts as no currency); `currency` is
the fallback. Cells, cards and titles read in their row's currency
(`rowNumberFormat`, `formatColumnNumber(value, column, locale, row)`,
`fieldText`). Sums, averages, medians, extremes and ranges are computed per
currency and never mixed: the footer shows one amount per currency joined
with " · " (`"1 200,00 € · 300,00 $"`, codes in alphabetical order, amounts
without a currency last); one currency reads as a plain total. Counts and
shares are unchanged. `numberFormat.currencyConversion`
(`{ currency: "EUR", rates: { USD: 0.92 }, display?: "converted" | "both" }`,
plain JSON; rates are units of the target per unit of each code) shows one
converted total instead; an optional `convert(amount, from, to)` callback
answers codes without a rate. When any currency cannot be converted, the
per-currency amounts stay. Local calculations convert each value first, so
every calculation converts; a host's `byCurrency` answer converts for sums
only.

Server footers: `actions.aggregate` receives `currencyColumns`
(`{ amount: "currency" }`) when a calculated column has a `currencyColumn`
and may answer `{ amount: { raw: null, byCurrency: { EUR: 1200, USD: 300 } } }`
without a label; both editions format it (`currencyAmountsResult`). A host
label still wins. The list fallback and Vue local footers use
`calculateCurrencyColumn`. React's grouped-table subtotals (number columns'
aggregated cells, React only as before) total per currency too. Kanban lanes
show counts only, so they have no totals to split. Charts and dashboard
metrics keep their own aggregation and are not currency-aware.
`tests/currency-totals-suite.ts` runs in both editions, with edition tests of
the React list/aggregate footer path and the Vue `calculateColumn` and cells.

## Footer calculation scopes

Both editions compute a footer calculation over every row matching the
filters and search (local rows, `actions.aggregate`, or the list fallback).
While rows are selected, the footer shows the calculation over the selected
rows instead, labelled with the selection's size (`"Sum · Selection (2)"`),
computed in the browser from the selected records and per currency like every
local calculation. Selected records stay known after their page is left: Vue
through its selection cache, React through the footer's own cache of the
records it saw selected. The result's tooltip (Vue `title`, React
`TableTooltip`) gives the other scopes, joined with " | ": the page shown when
the matching rows span several pages (`"This page: 10"`), and every matching
row under a selection (`"All rows: 40"`). Without either, React keeps its
"Calculate" tooltip. Translation keys: `calculations.selection`,
`calculations.page`, `calculations.all` (React `calcSelection`, `calcPage`,
`calcAllRows`). Covered by `calculation-menu.test.ts` (Vue) and
`tests/footer-calculation-menu.test.tsx` (React).

## Editing and frozen footer calculations

The View settings switch "Edit calculations" (React `menu.edit_calculations`,
`_on`, `_off`; Vue `editCalculations`, `editCalculationsOn`,
`editCalculationsOff`) replaces the former "Footer calculations"
shown/hidden toggle. It starts off on every visit and is never saved in a view.
Off, the footer shows each column's current calculation (the viewer's choice,
else `defaultCalculation`) as plain text, and nothing on columns without one:
no "Calculate" button. On, every calculable column offers its menu, as before.
Turning it on also shows a footer that a legacy view saved hidden
(`footerCalculationsVisible: false`).

The developer can freeze calculations: a column's `lockCalculation: true`, or
the table's `lockCalculations: true` for every column (a column's own
`lockCalculation` wins, so `false` keeps one column editable), always shows the
column's `defaultCalculation` as plain text, even while editing; a choice the
viewer made before is ignored. A frozen column without a `defaultCalculation`,
or with one its type does not allow, shows nothing. The switch is hidden when
every calculable column is frozen. When no visible column has anything to show,
neither edition draws the footer row. Selection and page scopes and their
tooltip work as above. Covered by `calculation-menu.test.ts` and
`saved-views.test.ts` (Vue), `tests/footer-calculation-menu.test.tsx` and
`use-global-column-calculations.test.ts` (React).

## Formats apply everywhere

A format set on a column (`numberFormat`, `dateDisplayPreset`, `dateFormat`,
`timeZone`, `hour12`, else the table's `dateDisplayPreset`) applies wherever
the field shows, in both editions, through one shared helper per value type:

- `formatColumnNumber`, `formatColumnDate` and `formatColumnValue`
  (`value-format.ts`): a value in its column's format and the table locale.
- `formatColumnDay`: a calendar day (chart day and week buckets, filter
  values, dashboard date chips, Gantt days, form answers) in the date part of
  the column's pattern or preset, never with a time, never shifted.
- `formatColumnCalculation`: sums, averages, medians, extremes and ranges in
  the column's format (date extremes in its date format, date ranges in days,
  "9d"/"9j"); counts stay plain whole numbers and `percent_*` plain percents,
  in the table locale.
- `fieldText` (`table-contracts.ts`): a value as one line of text for titles,
  headings and labels read aloud (option labels, number and date formats,
  places); `groupedValueLabel` takes the column to use it.

Surfaces, in both editions: table cells of every type and inline cells when
not editing; footer calculations (local, list fallback, and server results
without a label); table group headings; List lines and group headings; Kanban
cards, lane titles, card names read aloud and the server Kanban's cards and
titles; Gallery cards, alt text, viewer titles and group headings; Calendar
event titles and tooltips; Gantt bars, tooltips, day titles, label tooltips
and the planning dialog (names, days, changed fields, through
`planningFormatters` and `PlanningSurfaceOptions.formatters`); Chart axes,
data labels, tooltips, legend and "Show as table"; Dashboard numbers (KPIs
are charts) and date filter chips; Feed titles, date line, properties and
group headings; Map marker titles, list panel and popups; File tree number
and date columns (a `numberFormat` on the size column wins over file units;
the Updated column reads relative for a week, then in its format); the
record view for every field and the activity's before/after values (fields
listed in `details.sections` inherit their column's formats; a field's own
Intl `numberFormat` still wins); filter chips and active filter summaries
(React; Vue edits rules inline and has no chips) and the date filter button;
Form view answers once typed or picked and the review step; the Import
preview; Export "as displayed" and the `exportFile` request; connector
previews and conflict lists.

Values stay raw where that is the point: `list`, `update`, `aggregate` and
the other server contracts, connector pushes and syncs, the Raw export,
editors while editing (inline inputs, filter value inputs, a number question
while focused, catalogue form fields), and import mapping samples (the file's
own text). Copying selected text copies what is displayed; the bulk Copy
action (a host `onBulkCopy`/`bulkCopy`, or React's built-in JSON fallback)
works on the stored records.

Kept on purpose:

- Chart month, quarter and year buckets keep their period names
  ("Sep 2026", "Q3 2026").
- The feed's relative date line reads relative time (the column's format is
  in its hover title), and so does the file tree's Updated column during its
  first week.
- Calendar events and Gantt bars sit on the browser's local day; the column's
  `timeZone` applies to their text.
- Patterns print date-fns tokens, so their month and day names are English;
  presets are localized.
- Catalogue form date pickers (create, edit, bulk edit) show the picked day in
  the table language.

Coverage: the format matrix `examples/value-formats.ts` (currency EUR, percent
progress bar, unit, compact, a pattern in Europe/Paris, a date and time
preset, spaced prefix, suffix and separator), `tests/format-matrix-suite.ts` and `tests/value-format-suite.ts` in
both editions, and `e2e/value-formats.spec.ts` on both demos in English and
French (`?example=formats`, `?example=formats-dashboard`, `&locale=fr`).

## Visual parity

React is the visual reference. Vue matches its toolbar (compact search with an
icon), table header (14px medium text, column separators, column menus revealed
on hover or focus), checkboxes, Kanban (bordered board and lanes, 18rem lanes,
compact cards with number and date chips) and gallery (bordered panel, image
placeholder). Both editions offer Create, Edit, Delete and Duplicate only when
the matching action exists, omit the row-actions column when no action can be
offered, and show every card property by default. Pixel baselines differ by
platform fonts, so Playwright checks measurable styles in both editions
instead: header font, row height, checkbox size, search width and card titles.

### Shared theme tokens

React styles come from shadcn/ui (Tailwind and the shadcn CSS variables); Vue
keeps its own stylesheet, whose `--yayaw-*` tokens now read the same shadcn
variables with the neutral theme as fallback, so a host theme applies to both
editions. Controls use `rounded-md` (`--radius` − 2px), inputs and outline
buttons `--input` at 30% with a light shadow, badges a 0.35rem radius, the
header row `--muted` at 20%, the selection column 48px with a centered
checkbox, and text is antialiased. Both editions show the default description
`Manage your <tableType>` when none is configured.

### Generic per-mode settings

A registry entry with `configKey` and `normalizeConfig` has its settings handled
generically in both editions: `GenericModeViewConfigs` types `table.<key>` and
saved views, `<tableId>-<key>` stores them in the URL, and state, snapshots,
view application, sharing and reset loop over `GENERIC_MODE_CONFIG_KEYS`.
Kanban, gallery and Gantt keep dedicated code for their historical migrations.
Adding such a mode needs its registry entry and type, its renderer and settings
panel per edition, labels and tests. `tests/generic-mode-config-suite.ts` runs
in both editions.

## Calendar view

The calendar ships as optional registry items so the table block keeps no
calendar dependency: `yayaw-table-calendar` (React, `@fullcalendar/react`) and
`yayaw-table-vue-calendar` (Vue, `@fullcalendar/vue3`), both FullCalendar 7
with the classic theme mapped to the shadcn tokens. A host installs the item,
passes `displayModeRenderers: { calendar: calendarRenderer }` and lists
`"calendar"` in `displayModes`; without the renderer the mode is withheld like
Gantt without a planning session (`requiresRenderer` in the registry).

The shared `calendar-model.ts` resolves settings (first date column and first
other column by default), turns rows into all-day events with an exclusive
end, builds the `dateRange` scope of the visible range for `loadScopedRows`
and writes moves back in the stored format (date-only stays date-only, ISO
keeps its time). Both editions render their own toolbar (previous, today,
next, title, Month/Week/List) and the same event pills with tag colors from
`colorColumn`. `cardColumnIds` adds one line per column under the title
(none by default; an empty list hides a table default), each read with
`fieldText` as the table formats its column, and `showCardLabels` prefixes
them with the column header; empty values add no line. Both settings panels
offer them as the "Fields" properties list with "Show labels", like Kanban
cards, and the event tooltip lists the title and every field. Dragging calls
`actions.update` and reverts on failure;
stretching needs `endColumn` or `durationColumn`; clicking a day opens the
create form with the date (and end date, or `defaultDuration`) prefilled.
Layout changes are view settings.

Without `endColumn`, the end can be derived from the start plus a duration:
`durationColumn` holds a number in `durationUnit` (`"minutes"` by default,
`"hours"` or `"days"`) or an ISO 8601 duration (`"PT1H30M"`, `"P2D"`, weeks,
days, hours, minutes and seconds; years and months are refused as
ambiguous), and `defaultDuration` (same forms) covers rows without one, or
every row when there is no duration column. The end is exclusive (24 hours
from midnight stays on the start day; whole days follow the local calendar).
A move writes the start only; stretching writes the duration, never an end,
in the stored form (ISO stays ISO, numbers keep the unit). `endColumn` wins
when both are set. All three keys are plain JSON view settings
(`calendarCanResize`, `calendarCreateValues` and `parseDurationMinutes` are
shared). Limitation: the server scope filters on the start only, so an event
that starts before the visible range and lasts into it is not requested.
Gantt keeps its own `gantt.startColumn` / `gantt.endColumn` mapping and does
not read durations.

Renderers receive a framework-neutral context: settings and their setter,
current list parameters and action, local rows, row id, permissions,
`updateRow`, `openRow`, `createRow` and a `revision` that changes after each
mutation. In both editions `rows` stays the same array, and `revision` the
same number, until the page data changes: renders (a host passing new
callbacks for the same actions included) and column-order changes reload no
display mode. The rows keep the order `list` returns; `<tableId>-order` is the
column order only (`tests/table-page-rows.test.tsx`, Vue
`components/page-rows.test.ts`).
React translation keys are `views.calendar.*`; Vue keys are
`calendar.*` with English and French defaults (`calendar.properties`
« Champs affichés », `calendar.showLabels` « Afficher les libellés »).
`tests/calendar-model-suite.ts` runs in both editions and
`e2e/calendar.spec.ts` covers both demos, card fields included.

## Chart view

Charts ship as optional registry items, like the calendar:
`yayaw-table-chart` (React, shadcn/ui `chart` with Recharts; the item lists
the `chart` shadcn component and `recharts`) and `yayaw-table-vue-chart` (Vue,
`@unovis/vue` and `@unovis/ts`, the engine behind shadcn-vue charts; the item
ships its own markup and tokens, like the rest of the Vue edition). Both load
their view lazily (React `lazy` + `Suspense`, Vue `defineAsyncComponent`), so
the chart library is fetched with the first chart shown. Hosts pass
`displayModeRenderers: { chart: chartRenderer }` and list `"chart"` in
`displayModes`; `table.chart` holds table defaults and `table.chart: false`
removes the mode (`withoutDisabledModeRenderers`).

The shared `chart-model.ts` owns everything but the drawing:

- Settings: `type` (`bar`, `horizontalBar`, `line`, `area`, `combo`,
  `donut`, `funnel`, `number`), `xColumn`, `bucket`, `weekStartsOn`,
  `metric`, `metricColumn`, `seriesColumn`, `stacked`, `stacking`, `curve`,
  `lineMetric`, `lineMetricColumn`, `stageOrder`, `sort`, `cumulative`,
  `hideEmpty`, `topN`, `showDataLabels`, `showLegend`, `colors`, `fill`. Saved with
  views and in `<tableId>-chart`. Defaults: bars, first option column (else
  date, else any groupable column), count, `stacking: "stacked"`,
  `curve: "smooth"`, `lineMetric: "count"`; views saved before these settings
  resolve as they did. A metric (or line metric) reading a column falls back
  to a count without a fitting column; choosing it in the settings picks the
  first one. Series apply to bars, lines and areas. The settings panel is
  `chartSettingFields`, rendered by each edition's `ViewSettingsPanel`, so
  both show the same fields in the same order, followed by the funnel's
  stage order (`chartStageList`).
- Contract: `actions.aggregate` receives the table's query plus
  `groupBy: [{ columnId, bucket? }]` (at most two levels), `metrics`,
  `timeZone` (the x column's `timeZone`) and `weekStartsOn`, with empty
  `calculations`; it answers `{ groups: [{ keys, values }], truncated? }`.
  Keys: `null` for empty values, `YYYY-MM-DD` days, the first day of `YYYY-MM-DD`
  weeks, `YYYY-MM` months, `YYYY-Qn` quarters, `YYYY` years; multi-select values
  count in each of their groups. Combo charts ask for both metrics in one
  request (`metrics: [bars, line]`, `values` in that order). `loadChartData`
  falls back to `loadScopedRows` + `aggregateChartRows` when there is no
  aggregate action, when it fails, when it answers without `groups` (column
  calculations only) or with fewer values than metrics. The demo host uses
  `aggregateChartRows` as its in-memory implementation, and rejects column
  calculations so they keep the list fallback.
- Model: date buckets in the column's zone (date-only values stay calendar
  days, so DST never moves them), missing buckets and options filled unless
  `hideEmpty`, sort (automatic: option order for selects, label for dates,
  numbers and booleans, value otherwise), top N with an "Other" group for
  additive metrics (count, sum), cumulative totals for bars, lines and areas,
  at most ten series (the rest folded into "Other"), option colors (explicit
  option `color`, else the tag hue when tags are colored) or the
  `--chart-1…5` palette, value formats from the metric column's
  `numberFormat`, number groups in the x column's format, day and week
  buckets in the date column's format without its time (months, quarters and
  years keep their period names), round value ticks (`chartValueTicks`, whole numbers for
  counts) and EN/FR labels (`chart.<key>` overrides the built-in text in both
  editions). `chartValueText` gives tables and tooltips the same text.
- Areas: one area per series, stacked on each other (`stacking: "stacked"`,
  ticks fit the totals), stacked to 100 % (`"percent"`: `categories[].shares`
  are drawn, ticks 0–100 %, tables and tooltips show "2 (50%)") or
  overlapping (`"none"`, ticks fit each value); a single series is one area.
  `curve` (`smooth` or `linear`) is shared with lines and the combo's line.
- Combo charts: bars for `metric`/`metricColumn` and a line for
  `lineMetric`/`lineMetricColumn`, as series `bars` and `line` with their own
  formats. Each metric's unit comes from its column's number format
  (`chartMetricUnit`: count, `currency:EUR`, `percent:fraction`, `unit:…`,
  number); when they differ the line gets a right axis whose ticks
  (`secondaryTicks`, `chartAlignedTicks`) have as many steps as the left
  axis', so both share the grid lines. Sorting and top N follow the bars;
  "Other" needs both metrics additive; an empty group has both metrics at
  zero. The legend lists both metrics; there is no series column.
- Funnels: one stage per x value in `stageOrder`, then the automatic order
  (the option order for selects); records without a value are in no stage.
  Each stage has its value (count or metric), its share of the first stage
  and its conversion from the previous one (`—` after a zero), and the texts
  "100% of first" / "67% from previous". `chartFunnelLayout(stages, width)`
  draws the same shapes in both editions: stages side by side (vertical
  funnel, 320 px tall) when each gets 120 px and the chart is 480 px wide,
  otherwise stacked from top to bottom (horizontal funnel, 76 px per stage);
  a stage's leading edge is as long as its value against the largest, its
  trailing edge as the next stage's, and zero stages keep a 2 px sliver. Both
  renderers measure their width (`ResizeObserver`), so funnels fill a
  dashboard widget or a phone. Settings: axis, metric, hide empty stages,
  legend, colors, and the stage order list for option columns: drag a stage,
  or use its "Move … up/down" arrows (focus stays on the moved stage); an order
  equal to the table's is not saved, "Reset the order" removes the view's.
- Click to filter: a group becomes the advanced filter rules the filter menus
  write for its column: the column's filter type (`dataTypeFilter`: yes/no
  columns are selects, emails and links text) with one of its operators
  (select `isAnyOf` with the stored value, `true`/`false` for yes/no groups,
  multi-select `contains`, date bucket `between` first and last day, empty
  groups `isEmpty`, others `equals`), so hosts, saved views and the filter
  menus read them like any rule. They are appended to the view's rules with
  `and`, then the table (else the list) opens. Renderers call the new
  `showRecords(rules)` of the context, which also exposes `aggregate` and
  `advancedFilters`. "Other" groups are not clickable; when the view's filters
  match any rule (`or` with two rules or more) groups cannot be added and the
  hint says so. Area and combo charts filter the category whose band is
  clicked (bars, points or the area); funnels have a button over each stage.
  React's filter menus show and edit yes/no and number values of such rules
  against their text choices. We chose opening the table over an inline list
  so the records keep every table feature and the filter stays visible and
  editable in the filter menus.

Accessibility: a "Show as table" toggle lists the chart's numbers in a table
whose group names are buttons ("Show the records of …"), the keyboard path to
filtering; the funnel's table lists stage, value, "% of first" and
conversion. Recharts adds its keyboard layer (arrow keys move the tooltip);
Unovis marks are hidden from assistive technology and rely on the table. The
funnel is an SVG `img` named by the chart title and described by every
stage's numbers, with a real button over each stage ("Show the records of …",
in the tab order, a visible focus ring).

Rendering differences the engines impose: React labels segments with
Recharts `LabelList`, Vue with Unovis `XYLabels` (grouped, unstacked bars have
no per-bar labels in Vue; the table lists the values) and scatter labels for
lines; donut values are shown in the legend in both editions; tooltips follow
each engine's positioning. Both use the same legend markup, title, hint,
table fallback, ticks and colors. React draws areas and combo charts with
Recharts `AreaChart` and `ComposedChart` (two `YAxis`) and reads the clicked
category from the tooltip index (pointer events are not throttled, so a tap
selects the category under it); areas skip x labels that would overlap. A
Unovis container holds one value axis, so the Vue combo chart draws the right
axis' labels as text over fixed margins; Vue areas and combo charts take the
category from the crosshair on the next frame. As for lines, React pads the
x axis by 40 px and Vue by half a category. The funnel is the same SVG in
both editions. Vue charts shrink with their container (the chart grid has a
`minmax(0, 1fr)` column), as React's `ResponsiveContainer` does. On narrow
charts, x labels of lines and areas that would overlap are skipped (Recharts'
default interval) or hidden (Unovis `tickTextHideOverlapping`), and
horizontal bars with data labels keep `chartBarLabelRoom` pixels past the
longest bar so its value is not cut at the edge (both checked at 390 px).

`fill: true` (a chart setting, set by dashboards on their embedded tables)
makes the chart take the height of its nearest size container (`100cqh`)
instead of 320px, without title, table toggle or hint. Each edition measures
the room left and follows `chartFillLayout` (shared): the legend beside a
donut in a wide box, under a chart when the plot keeps 96px, beside it when
that fits, else none; data labels only with room per category; no value axis
under 220px or when bars carry their values; category labels thinned (Recharts
`preserveStartEnd`, Unovis every `categoryStep`-th tick with overlapping ticks
hidden); small donuts show their total alone.

Verification: `tests/chart-model-suite.ts` runs in both editions (settings,
request and parameters, buckets incl. DST and week starts, labels, every
metric, multi-select, series, sorts, filled and hidden groups, cumulation,
top N and Other, formats, colors, filter rules, server and fallback parity,
ticks, settings fields; the new settings and their defaults, area stacking
with shares of 100 %, combo requests, units, aligned ticks, Other and the
one-metric fallback, funnel order, rates, texts and shapes in both
orientations, the stage order list, and group rules of every column type,
checked with the shared matcher to select exactly each group's records).
`e2e/chart.spec.ts` covers both demos: the "Revenue by category" view with
and without `aggregate` (`?example=views-fallback`), type/axis/metric changes
kept in the URL, legend and data labels, donut totals, clicking a bar, the
table fallback opening a group and the "Projects over time" view.
`e2e/chart-types.spec.ts` covers the new types on both demos: "Revenus et
marge" (combo, both axes, legend, table numbers with and without
`aggregate`, clicking a bar), switching a chart to a combo with a line metric
and a straight curve, "Pipeline" (funnel texts, vertical then horizontal on a
phone, table, clicking a stage, reordering by arrows and by drag, reload,
reset), "Livraisons cumulées" (stacked areas, table, 100 % stacking, clicking
a week) and yes/no groups (checked, unchecked, no value) filtering the table
with select rules that survive a reload. The views demo shows three saved
views as tabs (`viewTabs.maxVisible: 3`) so the toolbar stays on one line;
the others (Projects over time, Revenus et marge, Pipeline, Livraisons
cumulées, Updates, Sites) are under "More". It gains two hidden columns read
by charts: Margin (a percent) and Invoiced (yes/no, empty for Foxtrot).

## Feed view

`displayModes: ["feed"]` shows each record as a post in a centered column
(720px at most) in both editions. The mode ships in the table items like the
Form mode: `withFeedRenderer` plugs the built-in `feedRenderer` in (a host
renderer for `feed` wins) and `table.feed: false` withholds it. Its view loads
lazily, like the Chart and Map views (React `lazy` + `Suspense`, Vue
`defineAsyncComponent` with `delay: 0`): the fallback is the feed's own loading
state (skeleton posts and "Loading…" for screen readers), so nothing jumps when
the code arrives; the settings panel stays in the table's code. Posts show the
title (a button opening the record view like a row click), the author (text,
or `{ name | label | email, avatarUrl }` with initials otherwise) and the date,
the body, media and properties. Dates are relative by default ("3 hr. ago",
"il y a 3 h", "yesterday"; calendar days compare by local day) with the date
in the column's format in `title` and `<time datetime>`, or absolute (the
column's format).

The body is plain text (`white-space: pre-wrap`), clamped to `bodyLines` lines
with a 1.5 line height; "Show more" / "Show less" is a button with
`aria-expanded` and `aria-controls`, offered when the measured body overflows
(the length estimate applies before layout). `table.feed.renderBody(value,
row)` renders markdown or HTML (React node, Vue VNode or string), clamped by
height; nothing is set as HTML by default. Media reads the media column's
items with the gallery media contract (URLs, lists or `{ url, type, mimeType,
poster, alt, tracks, name }`, same safe URL rule as the gallery). Up to four
images show `loading="lazy"` and `decoding="async"` with `width`/`height`, in
boxes of a fixed ratio (16:10 alone, squares side by side), so nothing shifts
when they arrive. Videos (`type: "video"`, a `video/*` MIME type, or an untyped
video URL; two at most, the others listed as files) show their poster with
native controls, never autoplay and load nothing before they play
(`preload="none"` with a poster, `"metadata"` without); caption `tracks` are
rendered. When the table's gallery media contract is on
(`table.gallery.media.enabled`) for the feed's media column (its `urlColumn`,
else the gallery image column), the source it resolves is used, with
`getMedia` and the type, MIME type and poster columns. Other files are links.
Properties are tags for option columns (colored-tags settings apply) and
formatted numbers, dates and links; empty values are left out.

Settings live in `utils/feed-view.ts` (synced to Vue), are saved with views and
in `<tableId>-feed`, and resolve defaults, then `table.feed`, then the view:
`titleColumn`, `authorColumn`, `dateColumn`, `dateDisplay`, `bodyColumn`,
`mediaColumn` (`null` for none), `propertyColumnIds`, `showPropertyLabels`,
`bodyLines` (4; 0 for the full text), `density` (`comfortable`, `compact`),
`pageSize` (10) and `infiniteScroll` (on; a table or a view turns it off).
Unset columns are guessed by type and name (author, posted/created date,
update/body text, image column; option columns as properties). Both editions
build the same settings panel from `feedSettingFields`. `table.feed.windowing`
is a host option, never saved in views: the number of loaded posts past which
the feed windows (60, `FEED_WINDOW_THRESHOLD`, with `true` or unset), or
`false` to always render every post (e.g. for the browser's find in page).

Pages come from `list` with `page` and `pageSize`, sorted by the date column
descending when the view has no sort, plus `grouping` when the view is
grouped. Both editions subscribe to the same framework-neutral store
(`utils/feed-controller.ts`, synced to Vue; React `useSyncExternalStore`, Vue
`shallowRef`): the first page for a new query, the pages shown so far again
after a mutation (`revision`), the next page appended without repeating
records, one request at a time (calls while one runs are ignored; a newer
query drops older answers). Without `list`, local rows are paged the same way.

With `infiniteScroll`, a sentinel after the posts is watched by an
`IntersectionObserver` whose root is the nearest ancestor that scrolls (a
dashboard widget, a scrolling panel), else the viewport, with a bottom margin
of one root height (`FEED_PREFETCH_MARGIN`): the next page loads a screen
before the end. After each page the sentinel is observed again, so short pages
keep coming until the end is out of reach; at the last page loading stops and
"You're all caught up" shows. A failed page keeps the posts shown, shows "More
posts could not be loaded." (`role="alert"`) and pauses loading on scroll; the
button then reads "Retry" and loads that page again. The "Load more" button
stays as the accessible fallback: visually hidden but in the tab order (shown
when it gets focus) while scrolling loads pages, visible without
IntersectionObserver, with `infiniteScroll` off and after an error, and while a
page loads ("Loading more…", `aria-busy`, disabled yet focusable). Focus stays
on it while pages remain; when the last page removes it, focus moves to the
first new post instead of being lost. A polite live region announces each page
("10 more posts loaded, 30 shown.", "1 more post…", then "You're all caught
up."). With `prefers-reduced-motion` nothing animates: no smooth scrolling
(focus moves scroll instantly), no spinner or skeleton animation.
`aria-setsize` is the host's `totalCount` while pages remain (else -1), then
the number of posts.

Past the windowing threshold, only the posts within one screen above and below
the scroll root's visible part render (`utils/feed-dom.ts`: bisection over the
posts' boxes, recomputed on scroll, resize and each render); the others are
`aria-hidden` placeholders (`[data-feed-placeholder]`) of their last measured
height, cached per record id (never-measured posts use the average), so
positions and the scroll position hold, in document order, and
`aria-posinset`/`aria-setsize` keep the order for assistive technology. The
post holding focus and posts playing a video stay rendered; "Show more" is kept
per record id, so an expanded post comes back expanded. A grouped view (one
level) shows sections headed by the option label and a count, in order of
appearance; windowing works across sections. Loading shows skeleton cards, an
empty feed the table's empty state, a failed first page an error with "Retry".
Renderer contexts gain `groupBy` in both editions. Labels are `feed.<key>`
with English and French defaults. React now hides the table's pagination in
this mode, as Vue does for renderer modes, and its `useOnScreen` treats
elements as visible without IntersectionObserver instead of throwing (the
table no longer breaks without it).

Covered by `tests/feed-view-suite.ts` in both editions (defaults, the
windowing option, videos, posters, captions and the gallery contract, the
store: one request at a time, the end, a failed page paused then retried, the
reload of the pages shown and dropped stale answers, the first load's error,
the live region texts in English and French, the window range and height
cache, the scroll root) and Playwright on both demos: `e2e/feed.spec.ts`
(picker, the "Updates" view, Show more/less by keyboard, Load more with focus
moved at the end, record view, body setting in the URL, groups, short pages
loading until the end, phone and wide layouts, card measures) and
`e2e/feed-loading.spec.ts` (`?example=feed`: pages requested in order while
scrolling, one request each, and announced; the button shown on focus; the
fallback without IntersectionObserver and with loading on scroll off; lazy
images in fixed boxes and a video showing its poster without any video
request; 120 posts with a bounded number rendered, in order, with the right
positions; focus and "Show more" kept across windowing with placeholders of
the expanded height; Retry after a failed page; reduced motion; the view's
module requested only when a feed first shows).

The views demo gains the hidden columns Update, Author and Posted at, and its
`list` now answers one page of `pageSize` rows. Import mapping no longer
guesses "Échéance" by its values alone there, since two date columns fit. Its
"Updates" view turns loading on scroll off (`infiniteScroll: false`) and keeps
the "Load more" path. Both demos add `?example=feed` (`examples/feed.ts`): 120
team posts with photos and a video, ten per page, loaded as you scroll;
`&fail-page=N` fails the first request for page N once, `&delay=ms` slows the
host's answers to show the loading states.

## File tree view

The File tree ships in the core items of both editions (no new dependency),
like the Form view: `withFileTreeRenderer` plugs the built-in renderer in when
`isFileTreeAvailable(table.filetree, columns)` finds a parent column
(configured, or a column named `parentId`, `parent_id`, `parent`, `folderId`,
`folder_id` or `folder`) and hosts list `"filetree"` in `displayModes`;
`table.filetree: false` removes it and a host renderer for `filetree` wins.
The full specification, with its deviations from the draft, is
[docs/FILETREE.md](FILETREE.md).

Everything but the markup is shared and synced to Vue:

- `filetree-model.ts`: settings (`normalizeFileTreeViewConfig`, saved in views
  and `<tableId>-filetree`), parent/name column detection, EN/FR labels
  (`filetree.<key>` overrides), the tree index with Unfiled for orphans and
  cycles, folders-first natural sorting, flattening with ARIA positions and
  status rows (loading, empty, error, Show more, new folder), move validation,
  the keyboard state machine (arrows, Home/End, Enter, Space, `*`, F2,
  Ctrl/Cmd+X/V/A/Z, Delete, Alt+Shift+↓/↑, Shift+F10, type-ahead),
  selection clicks, search helpers, formats (sizes, relative dates, values),
  windowing, the settings fields and the `<tableId>-folder` URL key
  (`<instanceId>-folder` for a table with an `instanceId`).
- `filetree-controller.ts`: a framework-neutral store both views subscribe to
  (React `useSyncExternalStore`, Vue `shallowRef`). It loads with the
  `children`, `subtree` and `tree-matches` scopes (`params.scope.kind`,
  `meta.scope: "applied"`), falls back to the capped all-rows loader, pages
  folders by 200, keeps focus, selection, cut, drag, rename and new-folder
  state, and runs moves (optimistic, `actions.tree.move` or `update` of the
  parent column, rollback, undo), `tree.createFolder` or `create`, renames
  through `update` and deletes through `delete`.
- `filetree-dom.ts`: pointer drags (threshold, floating label with the reason,
  not-allowed cursor, auto-scroll, 600 ms hover expansion through the
  controller), desktop file drops for `onDropFiles`, and the details pane
  resize. Both editions attach the same helper to the view's root.
- `filetree.css`: one stylesheet for the treegrid, header, breadcrumbs,
  selection bar, details pane, dialogs and drag label. Tokens resolve
  `--yayaw-*` first (Vue), then the shadcn tokens (React), with dark values.

Each edition renders the same DOM with the same classes: React
(`filetree/filetree-view.tsx`, `filetree-parts.tsx`, shadcn `Checkbox` and
`DropdownMenu`) and Vue (`filetree/FileTreeView.vue` and its parts,
`TableCheckbox`, reka-ui `DropdownMenu`). Move and delete dialogs are native
`<dialog>` elements in both. The render context gained additive fields for
it: `title`, `tree`, `patchRow` (update answering its error), `deleteRow`,
`canDeleteRow`, `media`, `imageColumn`, `selection`, `syncUrl` and `refresh`.
`TableActions.tree` (`path`, `move`, `createFolder`) and the list `meta`
fields (`scope`, `childCounts`, `sizes`, `ancestors`, `truncated`) are typed in
both editions.

Differences imposed by the frameworks: none observable. React hides the
table's page pagination in this mode, as Vue already does for renderer modes.
A Vue dark-theme fix came with it: checked `TableCheckbox`es kept the unchecked
input background in dark mode.

Verification: `tests/filetree-model-suite.ts` (39 tests) runs in both editions
against the demo host of `examples/assets.ts`: settings, detection, sorting,
Unfiled, flattening, Show more, expand-all order and cap, serialization, move
validation, keyboard, selection, formats, labels, icons, search, windowing,
server loading, the client fallback, paging, expand/collapse all with and
without the subtree scope, search with and without `tree-matches`, moves with
undo, rollback and the `update` fallback, cut/paste, drags, rename clashes,
folder creation, deletes, deep links and phone drill-down.
`e2e/filetree.spec.ts` covers both demos (`?example=assets`,
`?example=assets-fallback`): lazy loading with the `children` requests, one
request per folder at load and per search (see First load), expand
all with the `subtree` request and collapse all, the details pane, drag and
undo, an invalid drop into a descendant, cut/paste and Move to…, new folder,
F2 rename with a clash, keyboard navigation and type-ahead, search with
ancestors, a deep link, Unfiled in the fallback, phone drill-down and the view
settings. `E2E_REACT_PORT` / `E2E_VUE_PORT` override the demo ports so
checkouts can run the suite side by side.

### New folder and the folder filter in every view

When a table's rows form a file tree (a parent column, see above), its other
views offer what the File tree does, the same in both editions:

- "New folder" in the toolbar of the table, list, gallery, Kanban and other
  views (not the File tree, which has its own, nor the Form view or Gantt),
  when folders can be created (`actions.tree.createFolder`, else `create`
  with `allowCreate`). Its dialog asks for the name and the parent folder in a
  searchable picker (the root first, then every folder with its location);
  it starts in the folder the view is filtered on, else the root, and names
  follow the File tree's rules (a blank name is "New folder";
  `canCreateFolder(parent)` is asked). The table reloads after it.
- The parent column filters with a folder picker in the filter menus: the
  root or folders (with their location, searched), written `isAnyOf` with the
  folder ids, or `isEmpty` for the root; React's chips read "In" and the
  folder's name, Vue's rule shows the picker under "In". Facets on the
  parent column list the same folders.
- `table.filetree.newFolderAction: false` and `folderFilter: false` turn them
  off.

The shared `folder-directory.ts` (synced to Vue, server-safe) owns the rules:
`folderTreeOf`, `folderTableOptions`, `loadFolderDirectory` (every folder
through `list` with the `subtree` scope from the root and a kind rule, else
the capped all-rows loader), `buildFolderDirectory` (the tree's order, paths,
Unfiled), `searchFolders`, `folderLocationText`, `folderFacetLabel`,
`toggleFolderChoice`, `folderChoiceText`, `newFolderShownIn`,
`newFolderName`, `canCreateFolderUnder`, `createFolderRecord` and
`defaultNewFolderParent`; the File tree's controller now uses the same
creation helpers. React: `components/folders/folder-picker.tsx`,
`new-folder.tsx` (shadcn `Dialog`), `components/filters/folder-filter.tsx`,
`hooks/use-folder-directory.ts` and `use-folder-filter-config.ts`. Vue:
`components/folders/FolderPicker.vue`, `NewFolderButton.vue` (reka-ui
`Dialog`), the picker in `FilterValueEditor.vue` and
`composables/use-folder-directory.ts`. New EN/FR labels (`filetree.<key>`):
"Root", "Parent folder", "In", "No folders", "The folder could not be
created."

Verification: the facets suite covers the directory, the picker's choices,
names and creation in both editions; the component tests create a folder
under a chosen parent from the gallery. `e2e/facets.spec.ts` on both demos
(`?example=assets&assets-display=gallery`): "New folder" creates a folder
under the chosen parent (its count in the folder facet), and the folder
filter shows only that folder's files, or the root's items.

## Location columns

`location` is a column type in both editions (`TABLE_DATA_TYPES.location`:
form, inline and filter editors `location`). Values are
`{ lat, lng, label?, address? }`; the shared `location-model.ts` also reads
`latitude`/`longitude`, `lon`, GeoJSON points and "lat, lng" text, formats a
place as its label, else its address, else its coordinates (five decimals at
most), and validates stored values (`dataTypeValueError`).

- Cells: a pin and the formatted place (title with the coordinates). Record
  details: "label · address".
- Editor (`LocationEditor` in React, `LocationEditor.vue` in Vue): address
  search, name, latitude, longitude, Clear; inline editing adds Cancel and
  Done, floats above the table (fixed, under its cell, with the table's
  theme) and saves when focus leaves it, like the other inline editors.
  Typing "lat, lng" in the address fills the coordinates. Suggestions come from
  the new `actions.geocode(query, { locale, signal })`
  (`createGeocodeSearch`: 300 ms debounce, three characters, the previous
  request aborted, at most eight results, arrow keys move through them).
  Without `geocode` the editor is an address and coordinates form. React
  reaches the action through a `LocationProvider` around the table (cells,
  record forms, the Form view); Vue through the table context.
  The Form view keeps a place as JSON text in its draft; its conditions see
  that text (use "is empty"/"is not empty"); fixed values do not accept places.
  Invalid or incomplete input remains in the host's draft and blocks record
  submission, public form submission and step advancement, including optional
  locations. It never falls back to a previously valid value. The editor emits
  `onInvalidDraft` in React / `invalid-draft` in Vue, separately from valid
  changes. Invalid inline drafts show the same localized error and remain open
  after Done, Enter or blur. Clear emits `null`; required field validation still
  applies. Typed or pasted coordinate text fills the coordinate inputs while
  remaining editable in the address until blur or a direct coordinate edit;
  old coordinate-looking addresses cannot override edited inputs.
  Controlled resets replace the draft, while value echoes preserve numeric
  typing such as `2.`. Invalid serialized drafts survive navigation.
  Coverage: React `tests/location-editor.test.tsx`, Vue location, catalogue form
  and inline tests, shared `tests/map-model-suite.ts`, and Chromium
  `e2e/location-validation.spec.ts` against both runnable examples.
- Filters: `isEmpty`, `isNotEmpty`, `withinDistance` (`values: [lat, lng, km]`,
  haversine) and `withinBounds` (`values: [west, south, east, north]`,
  `west > east` crossing the antimeridian), in `matchesContractFilter` (both
  local engines and the demo hosts) and both filter UIs (labelled number
  inputs). Incomplete rules match every row, as for other types.
- Import: "lat,lng" (also `;` or a space) and JSON places; addresses are
  geocoded before planning when the host has `geocode` (one request at a time,
  first suggestion), otherwise they are `invalid_location` errors. Export:
  formatted values are the label, raw values "lat,lng" (read back by import).
- Connectors: `normalizeSyncValue(value, "location")` compares places as
  "lat, lng" text; Notion rich text and Google Sheets cells receive that text.
  Values pulled back are stored as that text (the table reads it as a place;
  the label is not kept). A sheet with separate latitude and longitude columns
  is not combined into one place: map one text column.

## Map view

Maps ship as optional registry items, like charts: `yayaw-table-map` (React,
[mapcn](https://www.mapcn.dev/) — its `Map`, `MapMarker`, `MarkerContent`,
`MapPopup` and `useMap` — on MapLibre GL; the item depends on
`https://mapcn.dev/r/map.json` and `maplibre-gl`, and the demo vendors that
file as `src/components/ui/map.tsx`) and `yayaw-table-vue-map` (Vue, MapLibre GL
directly: mapcn-vue installs Tailwind and shadcn-vue components the Vue
edition does not use, so the item draws the same markers, clusters, popup and
controls with its own CSS). Both views load lazily. Hosts pass
`displayModeRenderers: { map: mapRenderer }` and list `"map"` in
`displayModes`; `table.map: false` removes the mode.

The shared `map-model.ts` owns everything but the drawing:

- Settings (saved views, `<tableId>-map`): `locationColumn` (first location
  column by default), `titleColumn`, `colorColumn` (select, multi-select or
  tag columns), `popupColumns` (three by default), `showPopupLabels`,
  `cluster` (default on), `style`, `initialView` (`fit`, or `saved` with
  `center`/`zoom`: choosing it stores the map's current position),
  `searchOnMove`. The settings panel is `mapSettingFields` (fields plus the
  popup properties list) in each edition's `ViewSettingsPanel`.
- Host options in `table.map`: `style`, `styles`, `attribution`, `maxRows`,
  `workerUrl`. No tiles and no keys ship; without a basemap the map is blank
  and a notice names `table.map.style`. The worker comes from unpkg for the
  installed MapLibre version (mapcn's default) unless `workerUrl` is set.
  MapLibre 6's worker imports `./maplibre-gl-shared.mjs` relative to its own
  URL, so a self-hosted `workerUrl` needs both `maplibre-gl-worker.mjs` and
  `maplibre-gl-shared.mjs` (from `node_modules/maplibre-gl/dist/`) in the same
  folder; the shared suite checks where the sibling resolves and the React
  tests check that the installed worker imports nothing else.
- Markers (`mapMarkers`): records with a place; the others are counted
  ("1 record without a location"). Colors: the option's `color`, else its tag
  hue (also when the table shows plain tags). Clustering: a MapLibre GeoJSON
  source (`mapFeatureCollection`, radius 50, up to zoom 14) with an invisible
  layer; `attachMapItems` reads the rendered clusters and records and both
  editions draw them as DOM buttons (MapLibre markers), so every marker is
  focusable and has a name. A cluster zooms to its expansion zoom.
- Popup: title (the title column as the table shows it), place, the popup
  properties formatted like the table (`mapPopupProperties`), a close button and "Open", which opens the record
  like a row click (the details drawer in the demo). Clicking the map
  background closes it (`isMapBackgroundClick`: MapLibre reports marker
  clicks as map clicks). Opened from the keyboard, focus moves to "Open";
  Escape closes it and returns to the marker.
- Area: `boundsFromMap` normalizes the view (wrapped longitudes, whole world);
  "Search this area" appears after a user move (or `searchOnMove` searches at
  each move) and `loadMapRows` sends `scope: { kind: "bbox", field, west,
  south, east, north }` with the usual list parameters. We kept the existing
  `kind` discriminant of list scopes (`dateRange`) rather than a `type` key.
  A host that filters by it answers `meta.scope: "applied"`; otherwise
  `loadScopedRows` filters the loaded rows (`rowInScope`), capped at
  `maxRows`, with a notice. The demo host applies it and records the scopes
  it receives for the end-to-end tests.
- List panel: the records in view (`markersInBounds`), at most 300, beside the
  map on desktop and as a bottom sheet under 768 px (closed by default there);
  hovering or focusing a row highlights its marker and the reverse; clicking a
  row flies to the marker and opens its popup.
- Themes: light and dark basemaps follow `.dark`/`.light` or `data-theme` on
  the document, else the system preference (mapcn's rule, reproduced in Vue).

Verification: `tests/map-model-suite.ts` runs in both editions (parsing,
formats, distances and bounds, filters, editor drafts, geocoding search,
import/export, connector text, settings, basemaps, markers and colors,
clustering input and items, bbox scope with server and browser filtering,
notices, labels, the cluster layer on a fake map, the settings panel).
`tests/fixtures/data-types.json` covers the new type. `e2e/map.spec.ts` runs on
both demos with WebGL through SwiftShader (tiles and the unpkg worker and its
`maplibre-gl-shared.mjs` served locally): markers and the cluster, popup and Open, keyboard, color by status,
settings in the URL, the list panel and highlights, "Search this area" sending
a bbox scope, the inline editor with geocoder suggestions, and the phone
layout.

## Row click and display mode picker

Both editions resolve `rowClickMode: "default"` the same way: the edit form
with `enableRowClickEdit`, the link of a row-link column, otherwise the record
view (`onOpenDetails`, else the built-in details derived from the columns).
`details: false` removes the built-in view. The view menu and the view settings
offer the display mode as Notion does: a "Display mode" row (current mode's icon
and name) opens a screen of layout tiles, three per row, the mode's icon over its
name, the current one marked (`aria-pressed`), on every screen size (React
`DisplayModeRow` + `TableDisplayModeSwitcher`, Vue `LayoutPicker`). The create button reads the
`add_an_item` key in both editions.

## View tabs

Both editions show saved views as tabs on wide toolbars once a table has at
least one (`table.viewTabs`, default on, `{ maxVisible }` default 4). The
shared `view-tabs.ts` decides which views are tabs and which go under "…",
keeping the active view visible. "…" is an icon button (Lucide `Ellipsis`)
named "More views" ("Plus de vues"; `views.more` in React, `moreViews` in
Vue) with the same tooltip: no text and no chevron, since the chevron next to
it opens the view menu. Its menu shows the views' full names (at least 11rem
wide in React, 180px in Vue). The default view is always the first tab;
each tab shows its layout icon and the modified dot. "+" opens the save
dialog, which offers the layout of the new view (the current one by default);
creating a view in another layout switches to it. With tabs, the view menu
trigger is an icon button labelled "View actions". Compact toolbars and
touch layouts keep the named trigger, whose menu lists every view: they have
no "…". `tests/view-tabs-suite.ts` runs in both editions and
`e2e/view-tabs.spec.ts` covers both demos, "…" and its label included.

## View order

Each user orders their saved views, with the same rules in both editions: the
shared `view-order.ts`, synced into Vue by `contracts:sync` and server-safe.

- The view menu moves the current saved view one step: "Move left" and "Move
  right" (Lucide arrows) next to tabs, "Move up" and "Move down" where the
  menu lists the views (compact toolbars and phones, `viewTabs: false`). The
  actions follow the favorite. They are `aria-disabled` at the ends and during
  a write rather than `disabled`, so the focus stays on the pressed action
  and Enter moves again. A polite live region (`<output aria-live="polite">`)
  announces "View “{name}” moved to position {position} of {count}", counting
  the built-in default view first. Moves need no save permission, like the
  favorite.
- System views (`isSystem`) and the default view (`isDefault`, a dashboard
  screen's default) stay first in their list order and have no move actions.
  The order names the others; views it does not name (new ones) come last in
  their list order, and unknown ids are ignored. Fewer than two such views
  offer no moves.
- The order applies to the tabs, the "…" list and the menu's list of views
  (and its name filter). The arrival view does not depend on it.
- Contract: optional `actions.views.setOrder({ tableId, tableType, viewIds })`
  → `{ success, data?: { viewIds }, error? }` with every ordered view, first
  to last. With it, `list` answers `order` (the ids `setOrder` last received),
  or lists the views in that order. A refused write keeps the previous order
  and shows its error in the view manager's alert. Vue, as for other view
  actions, also accepts an answer without `success`.
- Without `setOrder`, the order stays in localStorage under
  `yayaw-table-view-order:<JSON [tableType, tableId]>` (the favorite's
  scope). `createLocalTableViewActions()` has no `setOrder`: the managers keep
  this fallback (`readLocalTableViewOrder`, `storeLocalTableViewOrder`). Both
  share it between the managers of one table on a page (React through its
  query cache, Vue through a shared map). React reads it after mounting, so
  server-rendered tabs hydrate in the list order; Vue reads it on mount.
- On phones the Vue view menu's rows are now 44px touch targets, as in React.

Coverage: `tests/view-order-suite.ts` (placement, unknown views, moves at the
ends, list answers, the local fallback) runs in both editions;
`tests/table-view-order.test.tsx` and Vue
`components/toolbar/view-order.test.ts` cover moves, focus, announcements,
the shared local order, `setOrder`, refusals, the "…" button and the vertical
labels;
`e2e/view-tabs.spec.ts` moves a view right by mouse and keyboard, reloads the
demo (localStorage) and moves one up on a phone in both demos.

## Toolbar hierarchy

Both editions split the toolbar into a view switcher on the left and the view
settings on the right. The switcher shows tabs on wide toolbars (default view
included from the start) with a "View actions" chevron for the write actions,
and on compact toolbars a named trigger whose menu lists the views (scrolling,
name filter beyond seven) followed by the same actions. "View settings" holds
presentation only (layout, density, properties, filter, sort, group, cards)
and a "Data" section with Export, Share and, on compact toolbars, the
application toolbar actions. Search is a field on wide toolbars and a button
that opens it on compact ones. There is no separate data actions drawer.

## Data destinations

Both editions read `actions.destinations` and list them in the View settings
"Data" section: sync destinations (kind `"sync"`, alias `"export"`) under
Sync, share destinations under Share after "Copy link" (`table.share: false`
hides the link; without share destinations Share copies the link directly). The shared
`data-destinations.ts` groups them (declared order, first id wins, `hidden` and
`requiresSelection` honoured), normalizes the view's query into the `list`
shape and runs one destination at a time, turning failures into a message.
React icons are nodes, Vue icons are components; both default to a send icon.
`tests/data-destinations-suite.ts` runs in both editions.

## Export screen

Both editions open the same Export screen from the Data section (format,
records, columns, values, file name) and hand the choice to the shared
`export-model.ts`: `runExport` sends an `ExportFileRequest` to
`actions.exportFile` when the host builds files, otherwise it loads the rows
(or uses the selection), builds the matrix with the shared value formatting
and downloads a CSV or prints a page from a hidden frame. The request carries
each column's type, options and formats and the table `locale`, so a server
file "as displayed" can match the table. `availableExportFormats`
offers Excel only with a writer and honours `table.exportFormats`. The
writer is the server (`exportFile`) or `table.excelWriter`: the optional
Excel item (`yayaw-table-excel`, `yayaw-table-vue-excel`) ships one
framework-agnostic file, `xlsx-writer.ts`, copied into the Vue package by
`contracts:sync`. `writeXlsx` turns the export matrix into a store-only ZIP
of a minimal SpreadsheetML workbook (one worksheet named after the table, a
bold header, numbers as numeric cells, other values as inline strings, column
widths from the content); `tests/xlsx-writer-suite.ts` runs in both editions,
the export-screen tests choose Excel without `exportFile` in both, and
`e2e/view-tabs.spec.ts` downloads the views demo's `.xlsx` in both.
`tests/export-model-suite.ts` runs in both editions.

Columns. The screen offers Visible, All and "Choose columns": a checklist of
the exportable columns in display order (visible ones checked, "Select all"
and "Select none", Export disabled with an announced hint while none is
checked); the export writes exactly the checked columns in that order
(`ExportSettings.columns: "custom"` with `columnIds`), client CSV and PDF as
well as the `exportFile` request. `isExportableColumn` leaves out the
selection and actions columns and `enableExport: false` ones from every list,
the request and the bulk CSV (React `createCsvContent` through
`table-component.tsx`, Vue `rowsToCsv`), and from the `columns` of
`DataDestinationContext` and the connector screen's Visible and All mapping
lists (React through `csvExportColumns` and `connectorColumns`, Vue through
`destinationContext` and `connectorColumns`; both export-screen tests and
`e2e/connectors.spec.ts`). The checklist uses each edition's
checkbox (Base UI, Reka) with a label per column and a screen-reader-only
legend. The default file name is `defaultExportFileName(title, view)` with
the active saved view's name in both editions (React reads the saved views
from the query cache, Vue from `SavedViews`).

Labels. `exportLabels(locale, translate)` gives every Export screen label in
English or French, overridable with `exportScreen.<key>` translations, and
`exportRecordCount` the PDF subtitle with the locale's plural rule ("0
enregistrement", "2 records"). As displayed, yes/no values read
`exportScreen.yes`/`no` ("Yes"/"No", "Oui"/"Non"); a boolean column with
`options` keeps their labels, and Raw keeps `true`/`false`.

Safe CSV. Both browser writers (`csvFromMatrix` and the bulk CSV) start
with a UTF-8 BOM, separate cells with `table.exportCsvSeparator` (`","`,
`";"` or tab) and prefix text starting with `=`, `+`, `-`, `@`, a tab or a
carriage return with an apostrophe (`csvField`). Numbers are left alone: a
number value, numeric text in a `number` column, the displayed text of either
("-12", "1 234,5"), and raw places ("lat,lng"). Option labels and headers are
text. React `tests/export-screen.test.tsx` and Vue
`src/components/export-screen.test.ts` cover the screen, the file name, the
French labels and the bulk CSV alike.

The bulk bar's Export opens this screen with the selection chosen, in both
editions (React through the menu open-to-view atom, Vue through
`optionsRequest`), keeping the selection so it is what gets exported.

## Data button

Both editions put Export, Connect and Share in a Data menu opened from a
database icon next to View settings (React `TableDataMenu` with its own
open-to-view atom, Vue a second `ToolbarMenu` whose `optionsRequest` handling
routes `export` to it). The bulk bar's Export opens its Export screen.
Destinations of kind `"connect"` (aliases `"sync"`, `"export"`) list under
Connect.

## Connect schedules

A Connect destination that declares `schedule` (`load`, `save`, optional
`status` and `frequencies`, all receiving the destination context, so the
schedule belongs to `viewId`) gets a clock button on its row in both
editions; the row itself still runs it. The button opens a screen in the Data
menu (React a `StackMenuView` named `schedule:<id>`, Vue `dataView
"schedule:<id>"`, back returns to Connect) with the same fields: frequency,
minute (hourly), time (daily, weekly, monthly), day of the week in the
locale's order, day of the month or last day (shorter months use their last
day), start date and time zone (browser default, `Intl.supportedValuesOf`
when available). Only the fields of the chosen frequency are shown. The shared
`schedule-model.ts` validates the settings, computes the next run with
`Intl.DateTimeFormat` offsets (skipped times move forward, repeated times run
once), describes the schedule and holds the English and French labels; both
editions read `schedule.<key>` host translations first. `table.schedule: false`
hides scheduling. `tests/schedule-model-suite.ts` runs in both editions and
`e2e/view-tabs.spec.ts` saves and reopens a weekly schedule on both demos.

## Server connectors

The Notion, Google Sheets and Microsoft Excel connectors are
framework-agnostic server modules in `src/components/ui/yayaw-table/connectors/`
(`connector-model.ts`, `notion.ts`, `google-sheets.ts`, `microsoft-excel.ts`). `bun run contracts:sync` copies them to
`packages/yayaw-table-vue/src/connectors/`, so both editions ship identical
files as optional `registry:lib` items (`yayaw-table-connector-*` and
`yayaw-table-vue-connector-*`), excluded from the table items. They have no
UI and no framework code; the host provides credential storage,
authorization, server entry points and workers ([connectors](connectors.md)).
`tests/connectors-notion-suite.ts`, `tests/connectors-google-sheets-suite.ts`
and `tests/connectors-microsoft-excel-suite.ts` run against both copies with a
fake `fetch` and clock.

The two-way sync engine `connectors/sync-engine.ts` (`planSync`,
`applySyncPlan`, `nextSyncState`, `summarizeSyncPlan`, `normalizeSyncValue`,
`hashSyncValues`, `toSyncMapping`) is synced the same way and ships in both
connector items of each edition, next to `connector-model.ts`. It is pure:
directions (`push`, `pull`, `two-way`), per-column three-way merge with
`baseValues` (record hashes otherwise), conflict rules (`table-wins` default,
`target-wins`, `latest-wins`), delete policies (`ignore`, `flag` default,
`propagate`), adoption by key and duplicate reporting behave identically in
both editions. The provider reads (`readNotionDatabase`, `readSheetRows`,
`sheetValuesToRecords`, `fromNotionPropertyValue`) and sync targets
(`createNotionSyncTarget`, `createSheetSyncTarget`) live in the provider
modules. `tests/connectors-sync-engine-suite.ts` runs in both editions, and
the Notion and Google Sheets suites cover reads, sync targets and unchanged
round trips of every column type.

## Connector screens

A Connect destination that declares `connector` (`targets`, optional
`allowTargetInput`, `describe`, `modes`, `load`, `save`, `push`, `labels` and
`help.notShared`) opens one screen in the Data menu instead of running `run`,
in both editions (React a `StackMenuView` named `connector:<id>`, Vue
`dataView "connector:<id>"`; back and Done return to Connect; the schedule
clock stays). The screen is driven by the shared, framework-neutral
`createConnectorFlow` state machine in `connector-flow.ts`, and both editions
render the same `connectorScreenFields` list through `ViewSettingsPanel`
(new optional `heading` and `inline` fields; React `after`, Vue
`#after-<id>` slot), so long selects open as choice lists in the drawer on
touch layouts. Order: target (with the optional paste input), child, visible
or all columns, one mapping per column (same header first, type-compatible
fields first, a new field when `allowNewFields`, or Don't send), key field
("ID" by default), mode with its one-line explanation when several are
offered, and records (all in the view or the selection). Send validates,
saves the settings with `save`, pushes with scope-aware context
(`scope`, the sent `columns`, and for a selection `selectedRowIds` and
`loadRows` limited to the selected records), then shows the counts, first
failures, warnings and truncation with Done and Send again. Errors (thrown,
or returned as `{ error: { code, details } }`) show inline with a localized
message; `not_shared` names `details.serviceAccountEmail`. Labels are English
and French in the shared model, overridable with `connector.<key>`.
`table.connectors: false` keeps the row running `run`.
`tests/connector-flow-suite.ts` runs in both editions and
`e2e/connectors.spec.ts` covers mapping, send and send again, selected
records, a target that is not shared and the phone drawer on both demos (the
in-memory "Spreadsheet" connector in `examples/views-spreadsheet.ts`).

## Data › Import and column mapping

Both editions list "Import" in the Data menu between Export and Connect when
the table can create rows (`allowCreate` and `actions.create`), update them
(`allowEdit` and `actions.update`) or import in bulk
(`actions.import.importRows`), unless `table.import` is `false` (declared in
the React config and the Vue `types.ts`; default on). React opens a
`StackMenuView` named `import`, Vue `dataView "import"`; Cancel and Done
return to the Data menu. The screen is driven by the shared, framework-neutral
`createImportFlow` state machine in `import-flow.ts` over the pure
`import-model.ts` (both synced to Vue):

- Source: a CSV or JSON drop zone and file picker (accepts `.csv`, `.tsv`,
  `.txt`, `.json`, `.jsonl`, `.ndjson`; `decodeCsvFile`: UTF-8, else
  Windows-1252), pasted text, and the host's `actions.import.sources`
  (`{ id, label, description?, load(context) }` returning headers and rows or
  CSV or JSON text; used later by Notion and Google Sheets imports).
  `actions.import.csv: false` hides CSV and JSON.
- JSON: text whose first character (after whitespace and BOM) is `[` or `{`
  is read by `parseJsonRecords` (files named `.csv`/`.tsv` stay CSV): an
  array of objects, an object whose only list of objects holds the records
  (`{ "records": [...] }`; other keys are ignored), a single object, or JSON
  Lines (one object per line). Headers are the union of keys in first-seen
  order; nested objects become dot-path columns (`address.city`), lists of
  plain values join with ", ", other values stay JSON, `null` is empty. The
  rows then go through the same mapping, value checks, preview and batches as
  CSV; there is no separator select or header checkbox
  (`state.format === "json"`, `hasHeaders: false`, so record 1 is "Row 1" in
  errors). Invalid JSON is reported with `importJsonErrorMessage` (labels
  `jsonError`, `jsonErrorLine`, `jsonErrorAt` with the line, and the column
  when the engine reports it; JSON Lines always name the line) and
  `jsonNotRecords` when the JSON holds no list of objects. Neither CSV nor JSON
  has a row limit. Coverage: the shared `tests/import-model-suite.ts` (React
  `bun test`, Vue `vitest`).
- Mapping: `parseCsv` (RFC 4180, BOM, CRLF/LF, delimiter detected among
  `,` `;` tab `|`, blank lines ignored) with a separator select and a "First
  row is headers" checkbox; one row per source field from
  `importMappingRows` with a sample value, a badge (the column's type, or how
  many of the first 20 values won't convert), and a select of the table's
  columns plus Ignore; `defaultImportMapping` matches by header or column id
  (accents, case and separators ignored, same type family first, then the one
  remaining column that converts the field's values); "Match existing records
  by" (none by default unless a mapped column is an id); a preview of the
  first 5 rows as the table will show them (option labels, number and date
  formats), invalid cells highlighted with their error as a title. Choosing a column already taken moves it.
- Values (`coerceImportValue`): numbers with decimal commas, grouping,
  currency symbols and percents (the column's `numberFormat` decimal
  separator and percent base win; a single ambiguous separator follows the
  locale), dates as ISO, day-first or month-first (`detectDateOrder` over the
  whole column, else the locale) and Excel serials (`YYYY-MM-DD`, or ISO with
  a time), checkboxes (true/false, yes/no, oui/non, 1/0, x), select and
  multiSelect by option value or label (accents and case ignored; unknown
  options are errors unless `allowNewOptions`), links, emails and JSON.
  Empty cells are `null`; required columns reject them on creates, while
  updates leave empty cells unchanged.
- Review (`planImport`, `summarizeImport`): rows whose key matches a record
  update it, the others are created; a key repeated in the file is an error
  on its later rows. Counts of rows to add, to update and with errors, the
  first errors ("Row 5, Status: not one of the options"), and "Skip rows with
  errors" (on by default; off blocks Import). Keys are looked up with
  `actions.import.lookup({ columnId, keys })` or, by default, all the table's
  records loaded through `list` with an empty query (the loaded rows without
  `list`).
- Run (`runImport`): batches of `batchSize` (50) through
  `actions.import.importRows(batch, context)` when provided, else the
  table's `create` and `update` actions; a progress bar and Stop (between
  batches); failures are collected per row and only 401/403 or
  `unauthorized`/`forbidden`/`invalid_credentials` errors stop the import.
  The result shows added, updated and failed rows with the first failures,
  then Done or "Import another file"; the table refreshes (React invalidates
  `["tableData", tableId]`, Vue `context.refresh()`).

Labels are English and French in the shared model, overridable with
`import.<key>` translations. On touch layouts every select opens as a
full-screen choice list in the drawer; the file line and header checkbox
(`ViewSettingsPanel` `intro`, Vue `#intro` slot) hide while a list is open.

The mapping UI is the reusable `ColumnMapping` component (React
`components/toolbar/column-mapping.tsx`, Vue
`components/toolbar/ColumnMapping.vue`): direction-agnostic `rows`
(`ColumnMappingRow` in the shared `field-matching.ts`: label, value, options,
sample, badge), `before` and `after` settings, an optional `keyField` and
`preview`. The connector push screen now renders through it
(`connectorMappingSections` splits its screen fields), and both screens share
`matchFieldsByName` (`defaultConnectorMapping` keeps its behaviour, with
same-type fields now preferred over merely compatible ones).
`tests/import-model-suite.ts` runs in both editions and `e2e/import.spec.ts`
covers upload, auto-mapping, Ignore, the key column, the error count, import
with errors skipped, the new and updated rows in the table, a re-import that
only updates, blocking without skipping errors, and the phone drawer, on both
demos (`e2e/fixtures/import-projects.csv`). The views demo's `list` now
returns copies of its records, as a server would.

### The person's own account and the provider's picker

`connector.account` (`status`, `connect`, `disconnect?`, `connectLabel?`)
makes the connector work with the person's own account (e.g. Google OAuth
with the `drive.file` scope) instead of a shared service account. The
shared flow reads `status` before anything else: while the account is not
connected, both editions show only "Connect your account to choose a
destination." and a **Connect your account** button (`connectAccount`), and
neither `targets` nor `load` is called. Once connected, "Connected as
{account}" sits above the target with **Disconnect** when `disconnect` is
set (`disconnectAccount` clears the targets and the settings on screen). An
`unauthorized` or `invalid_credentials` failure while listing offers the
connect button again. `connector.pickTarget` (`label?`, `pick`) adds
**Browse…**: the provider's own picker (e.g. Google Picker) returns the
chosen target, which joins the list and is described like a pasted link;
`null` (picker closed) changes nothing. The flow state gains `account` and
`connecting`, with the actions `connectAccount`, `disconnectAccount` and
`pickTarget`. React renders `AccountGate`, `AccountBar` and
`PickTargetButton` in `connector-panel.tsx`; Vue renders the same in
`ConnectorPanel.vue`. Coverage: `tests/connector-flow-suite.ts` (both
editions) and `e2e/connectors.spec.ts` ("My Drive" demo destination, React
and Vue).

### People as avatars

`displayVariant: "avatars"` on a `select`, `multiSelect` or `tag` column draws
each value as an avatar instead of a tag: the option's `image` (a person's
photo), or initials on a stable color from its label when there is none or it
fails to load, overlapping with a ring of the background. Up to four people show; past four, three show and "+N" names the others (`avatarStack`, `AVATAR_STACK_LIMIT`). Each avatar is
keyboard-focusable, reads as the option's label (`role="img"`) and shows it in
a tooltip. Options gain an optional `image`. Filters, editors and exports keep
reading the option labels. React renders `OptionAvatars` in
`data-type-cell.tsx` with `RecordAvatar`, Vue the same markup in
`CellRenderer.vue` with `InitialsAvatar` and `TableTooltip`; the shared styles
are in `initials-avatar.css`. Coverage: `tests/option-avatars.test.tsx` and
`option-avatars.test.ts` (Vue).

## Sync in the connector screen

A connector may declare `directions` (default `["push"]`), `conflictRules`
(default all three), `preview(settings, context)` and `sync(settings,
context)`; pull and two-way are offered only with `sync`, and
`table.sync: false` (React config and Vue `types.ts`; default on) keeps push
only. The string unions (`SyncDirection`, `ConflictRule`, `DeletePolicy`) are
mirrored in the shared `connector-flow.ts` so the browser bundle never imports
the server `sync-engine.ts`; `toSyncPreview(plan, { limit, rowLabel })` and
`toSyncRunResult(result, plan)` turn the engine's plan and result into what
`preview` and `sync` return (structural types, no import). `ConnectorSettings`
gains `direction`, `conflictRule` and `deletePolicy` (optional in the type,
always set by the screen: preset, else remembered when still offered, else
push, table-wins and flag).

Both editions render the same `connectorScreenFields`: target and child, then
"Direction" (Send to <target> / Import from <target> / Keep both in sync, only
with more than one direction), columns, the mapping, key field, then for push
mode and records exactly as before (push still calls `push`), and for pull and
two-way the conflict rule (two-way only, with its one-line explanation) and
"Deleted records" (Only flag, Ignore, Delete on the other side, each
explained). Pull and two-way map each target field to a table column
(`field:<name>` rows, "Don't import"/"Don't sync"; picking a column already
used frees it), with the field's first `sample` value and a badge counting
samples the column cannot take (`coerceImportValue` from the import model);
two-way also lists new fields the sync will add. "Delete on the other side"
shows a confirmation checkbox; "Sync now" (or "Import now") stays disabled
until it is checked and, when the connector can preview, until a preview of
the current settings (`connectorSyncBlocker`; any change clears the preview).
"Preview changes" shows a two-column grid (In <target> / In this table:
create, update, delete), flagged and unchanged notes, a duplicates warning
and the first conflicts with both values and which one wins. A sync always
covers the view (never the selection), saves the settings, reports "In
<target>: … · In this table: …" with failures, flagged records, truncation
and a stop reason, offers Done and "Preview again", and reloads the table
(React invalidates `["tableData", tableId]`, Vue `context.refresh()`).

Data › Import lists each connector that can pull as a source ("From
<destination>") that opens the connector screen with the direction preset to
pull (React `StackMenuView` `connector-pull:<id>`, Vue `dataView
"connector-pull:<id>"`, back and Done return to Import). The schedule summary
of a connector destination ends with its saved direction when there is a
choice ("Every day at 09:00 (Europe/Paris) · Keep in sync";
`connectorScheduleSuffix`, a new optional `summarySuffix` of the schedule
panels). Labels are English and French, overridable with `connector.<key>`.

`tests/connector-sync-suite.ts` runs in both editions (directions and rules,
settings defaults, fields per direction, validation, mapping orientation,
preview and confirmation, preview and result formatting, schedule suffix) and
`e2e/sync.spec.ts` covers, on both demos, a two-way preview with its counts
and conflict, the sync and an empty second preview, a pull importing the
sheet-only rows, the confirmation and preview required to delete, and the
Import source. The demo "Spreadsheet" connector has a "Live projects" sheet
synced once and then edited on both sides, planned and applied by the real
`planSync` and `applySyncPlan` with in-memory adapters.

## Conflict rules in code

The sync engine (`connectors/sync-engine.ts`, copied to the Vue connector
items) takes optional `ownership`, `columnRules` (`ConflictRule`, `merge`,
`manual`) and `resolveConflict` inputs, applied per conflicting column in that
order before the global `conflictRule`; it reports `overridden` columns,
`resolution`/`source`/`value` on each conflict and keeps manual conflicts in
`SyncState.pendingConflicts`, settled by `resolvePendingConflicts` and
`applyConflictResolutions`. `validateConflictConfig` checks a configuration
against a mapping and direction. Hosts that pass none of these inputs get the
same plans as before.

The shared `connector-flow.ts` adds the declared, display-only
`connector.conflicts` (`ownership`, `columnRules`, `lock`, `allowManual`) and
the optional `listConflicts(settings, context)` and
`resolveConflicts(resolutions, settings, context)`; `SyncPreview` gains
`overridden`, `overriddenCount` and `pendingConflicts`, and each preview
conflict an optional `source` and `value` with `resolution` widened to
`table | target | merged | custom | manual | skipped`. The flow state gains
`conflicts`, `conflictsOpen` and `resolvingConflicts`, with
`loadConflicts`, `showConflicts` and `resolveConflicts` actions; conflicts are
listed after the target is described, after a sync and after each
resolution. Both editions render the same helpers:
`connectorConflictRulesView` ("Rules set by your app", lock icon and hint
when `lock` is set; under the conflict rule in two-way, under "Deleted
records" for a pull with ownership only), `describeSyncPreview` (the
"Changed on both sides" and "Kept from the side that owns them" groups, each
line labelled "<side> wins", "Owned by <side>", "Merged" with its result,
"Needs your decision", "Decided by your app" or "Left as is for now") and
`describePendingConflicts` ("Conflicts to resolve (N)" entry on the settings
and on the result, a list with "Keep table value" / "Keep <target> value" per
conflict and both bulk actions, "All conflicts are resolved." and Back).
Values are formatted by column type in the table's locale
(`formatSyncValue(value, t, { type, locale })`). A locked conflict rule is a
disabled select in both editions (`ViewSettingField.disabled` in React, the
Vue settings panel's `disabled` field, passed to `TableSelect` and the
compact button), and `flow.update` ignores it. React renders the list in
`connector-panel.tsx`; Vue in `ConnectorConflicts.vue` and the rules in
`ConnectorAppRules.vue`. A resolution reloads the table like a sync (React
`onSynced`, Vue `synced`). Labels are English and French, overridable with
`connector.<key>`.

`tests/connectors-sync-engine-suite.ts` runs in both editions (precedence,
ownership in each direction with drift write-back, merge, every resolver
outcome and a throwing or asynchronous resolver, the pending-conflict
lifecycle including partial reads and blocked rows, resolution, failure and
idempotence, validation) and `tests/connector-sync-suite.ts` covers the
rule sentences, the locked select, preview labels, value formatting and the
list, resolve and reload flow. `e2e/sync.spec.ts` runs on both demos: the
locked rules list, the preview labels ("Owned by Spreadsheet", "Needs your
decision"), resolving one conflict by keeping the sheet value (the table
updates) and resolving all at once. The demo "Live projects" connector owns
prices in the sheet, leaves status conflicts to a person and lets the table
win names. The demo has no multi-select column (adding one would change the
Form view and other end-to-end tests), so "Merged" is covered by the unit
suites only.

A column a record never synced (a record adopted by key, a column mapped
after the first run, or unknown on one side then) is filled from the side with a value whatever the
rules, reported in `SyncPlan.initialized`, counted by `summarizeSyncPlan` and
returned by `toSyncPreview` as `initialized`; `describeSyncPreview` adds the
note "N empty values will be filled in from the other side." in both
editions (`filledNote`, `filledNoteOne`). Hash-only links store their hashed
`columns`. The shared engine suite covers each rule and direction, owned and
manual columns, adopted records, both-empty and removed columns, a field added by Prepare,
a column the target lacks (a sheet header added later: written from the table),
partial reads, hash-only and legacy links and idempotence.

## Connector target health

The shared `utils/connector-schema.ts` (synced to the Vue source root by
`contracts:sync`, imported by `connector-flow.ts`, pure and safe on the
server) holds the type compatibility matrix per direction
(`typeCompatibility`), field resolution by id, name, then shifted sheet
position (`resolveMappedField`, `keyIndexShift`, `upgradeMapping`),
`checkTargetSchema` with its issue codes and additive fixes,
`schemaBlocksRun`, `schemaRenames`, `missingOptions` and `notionColorFor`.
Both editions' connector items gain the same server functions:
`notionTargetSchema`, `prepareNotionDatabase`, `planNotionPrepare`,
`listNotionPages`, `createNotionDatabase`, `planNotionDatabase`,
`sheetTargetSchema`, `getSheetTargetSchema`, `prepareSheet` and
`planSheetPrepare`; Notion pushes, reads and sync targets resolve properties
by `propertyIds` / `SyncField.fieldId` first, and reads also return formulas,
created and edited times and unique ids.

`connector-flow.ts` adds `fieldId` / `fieldIndex` to mapping entries,
`keyFieldId` / `keyFieldIndex` to settings, `id` / `index` to fields,
`provider` to schemas and `options` to columns, the optional connector
functions `checkSchema`, `prepareTarget` and `createTarget` (`label`,
`parents`, `create`) and `help.missingTarget`. The flow state gains
`schemaReport`, `checking`, `renames`, `prepareOpen`, `preparing`,
`prepared`, `createOpen`, `createParents`, `creating` and `refreshing`, with
the actions `checkSchema`, `showPrepare`, `prepare`, `updateMapping`,
`refreshTargets`, `showCreate` and `createTarget`. Both editions render the
same helpers: `describeSchemaReport` ("Target check" grouped by severity,
"Update mapping", "Prepare Notion database" / "Prepare sheet", "Fix this
first: …"), `describeSchemaFixes` (the confirmation lines),
`connectorSchemaBlocker` (Send, Sync now and Preview disabled),
`connectorFieldOptions` / `connectorScreenFields` (disabled choices with the
reason, "used by", the Notion page title row first, "Create one from this
table’s columns…" in the target list) and `connectorNewTargetColumns`. Both
toolbars pass static column options (`connectorColumnOptions`). React
renders `TargetCheck`, `PrepareConfirmation`, `TargetTools` and
`CreateTargetForm` in `connector-panel.tsx`; Vue `ConnectorTargetCheck.vue`,
`ConnectorCreateTarget.vue` and the confirmation and tools in
`ConnectorPanel.vue`. Disabled options are a new optional `disabled` on
choices of the React `ViewSettingField` (select and phone radio list), the
Vue settings panel (radio list) and Vue `TableSelect`. Labels are English
and French, overridable with `connector.<key>`.

`tests/connector-schema-suite.ts` runs in both editions (the compatibility
matrix, every issue code per direction, status options, pull samples, key
types, providerless targets, id / name / position resolution, sheet renames,
colors, and the screen flow: rename and Update mapping, a blocking issue
stopping Send, Prepare and re-describe, disabled choices and the title row,
creating a target, a host `checkSchema`, refreshing targets).
`tests/connectors-schema-health-suite.ts` runs against both copies of the
server modules with a fake `fetch` (one idempotent Notion PATCH that never
deletes, renames or retypes, a push following a renamed property, formula
reads, database creation not retried, page listing, sheet sampling, an
idempotent `prepareSheet`, and sheet writes following a renamed header:
`pushRowsToSheet`, the sync target and `prepareSheet` write the renamed
column in place without adding a header, and an unusable saved position
throws `field_missing` before anything is written). Sheet writes resolve
headers with the shared `resolveSheetColumns` rule (by header, then by the
saved position shifted like the key column when the header there is not
mapped elsewhere), the same rule as the check's `field_missing` issue. `e2e/schema-health.spec.ts` runs on both demos:
the demo "Notion" destination's "Live projects" database drifted (Price
renamed Cost, Progress became a Select, two Category options and "ID"
missing, a formula and a people property), so the check lists each issue,
Send is disabled with the reason until Progress is not sent, disabled
choices say why, Update mapping and Prepare clear their issues, and "New
database from this table’s columns…" creates a clean one.

## Connector languages

`DataDestinationConnector.languages` (`ConnectorLanguages`: `options`,
optional `default` and `headers(locale)`) and `ConnectorSettings.locale` are
declared once in the shared `connector-flow.ts` (synced to Vue), so both
editions get the same behaviour without framework code. With two or more
options, `connectorScreenFields` adds a `language` select ("Language" /
"Langue", label key `language`) after `columns` (after the target and child
before a target is described), in the `before` section of
`connectorMappingSections`; React `connector-panel.tsx` and Vue
`ConnectorPanel.vue` render it like the other settings, and
`applyConnectorField` calls the new `flow.setLocale`. The flow state gains
`locale` (initial `connectorLocale(languages)`, then the loaded
`settings.locale` when offered, else `default`, else the first option);
`resolveConnectorSettings` takes `languages` and `locale` and sets
`settings.locale`, so `save`, `push`, `preview` and `sync` receive it. The
name proposed for a new field (`connectorFieldOptions` `newName`,
`defaultConnectorMapping` `fieldNames`, `connectorNewTargetColumns`
`fieldNames` for "Create one from this table’s columns…") is
`headers(locale)[column.id] ?? column.header`. `setLocale` renames only
mapping entries still named as proposed in the previous language and absent
from the target schema. Without `languages` the screen and the settings are
unchanged (no select, no `locale`).

Coverage: `tests/connector-flow-suite.ts` (both editions: no select and no
locale without languages, translated proposals, a language change that keeps
existing and typed names, locale in `save` and `push`, saved/default/first
precedence, a single language, a created target's headers, duplicate
validation) and `e2e/connectors.spec.ts` on both demos (the demo
"Spreadsheet" connector offers English and Français: "Due" becomes
"New field “Échéance”", is sent, and the language is remembered).

## Form view

The Form display mode ships in the core items of both registries: it needs no
dependency beyond the shadcn primitives and `react-day-picker` already in the
React item, and Reka UI with `@internationalized/date` (its date model) in the
Vue item, unlike the calendar. Both editions plug a built-in `formRenderer` into
the display mode renderers (`withFormRenderer`) when the table can create
records (`actions.create` and `allowCreate !== false`) and `table.form` is not
`false`; otherwise the registry withholds the mode like any renderer mode
(`requiresRenderer`). A host renderer passed for `form` wins. `table.form` may
also be an object of default settings.

The shared `form-view.ts` (synced to Vue) holds the model: settings
normalization (`normalizeFormViewConfig`, saved in views as `config.form` and
in the `<tableId>-form` URL key), eligible columns (`formColumns`: text,
textarea/code, number, date, select/tag, multi-select, boolean, URL/image;
JSON, custom, dynamic and computed columns are excluded and listed in the
form builder, and so are columns forms may not write, see "Columns a form may
ask" under "Form builder"), questions as an ordered array of `{ id, columnId, label, help,
placeholder, required, optionLabels }` with a stable `id` (room for future
conditions and a step-by-step layout; texts may be localized, and consents and
hidden fields join the array, see "Form languages, consent and hidden
fields"), move/toggle/update helpers, draft coercion, validation
codes (`validateFormValues`), the record sent to `create` (fixed values of
columns not asked, then answers), English and French labels overridable with
`form.<key>` translations (React accepts flat `"form.submit"` keys), and the
public-link contract.

Settings: the form is edited in the form builder ("Edit form" above the Form
view, or View → Form settings, which now summarize the form); see "Form
builder". Texts are saved on blur or Enter.

The standalone component (React `form/yayaw-table-form.tsx`, Vue
`form/YayawTableForm.vue`) takes `columns`, `form`, `onSubmit(values, {
context }) → { ok: true } | { errors, message }`, optional `validate`,
`onSuccess({ values, redirectUrl })` (the host decides whether to redirect),
`translations`, `translate`, `locale`, `context`, `closed` and host fields
(React `extraFields`, Vue `extra-fields` slot). It imports no nuqs, jotai,
TanStack Query or table provider, and renders one question per
`FormQuestionField` / `FormQuestion.vue` so a stepper can reuse it. Questions
use the controls the table's forms are built from, not native widgets: React
shadcn `Field`, `Input`, `Textarea`, the base-ui `Select` with the create
form's `FormSelectContent`, `Checkbox`, `Switch`, and a `Popover` + `Calendar`
date picker (the registry points it at the table's internal calendar copy);
Vue the same shapes with Reka `Select`, `Checkbox`, `Switch`, `Popover` and
`Calendar` (`@internationalized/date` is now a Vue registry dependency). The
create-form field components themselves (`TextField`, `SelectField`, …) are
not reused: they need the table provider and a TanStack form field and carry
no `aria-describedby`/required hooks. Select and multi-select options render
as the column's tags when `displayVariant: "tag"` (colored per
`coloredTags`); dates show in the date part of the column's format, else in
the form's language (`formDateDisplay`, `formWeekStart` for the calendar) and
are stored as `YYYY-MM-DD`; numbers are
typed plainly and shown with the column's `numberFormat` once the field is
left (`formNumberDisplay`); yes/no columns are a switch row. Accessibility is
the same in both: labels, `required`/`aria-required`, help and error ids in
`aria-describedby`, `aria-invalid`, an error summary alert (the only live
region), focus on the first invalid question's control (`data-form-focus`),
and the calendar opens on the picked day or today. The form is a centered
card (640px max) with a bordered header; "sent" and "closed" use the table's
empty-state layout (icon, title, message, "Submit another response").

Public links: optional `actions.formLinks` (`status`, `publish(viewId)` —
the snapshot is built by the host, see "Form conditions and steps" —,
`unpublish`, `setAcceptingResponses`) adds a "Share form" button
to a slim bar above the form of a saved view (unsaved state asks to save
first). It opens a popover (React `StackMenu`/`ResponsiveMenu`, Vue
`ToolbarMenu`), a bottom drawer below 768px like the Data menu: "Publish to
the web" switch, the read-only public link with Copy (icon button, "Link
copied" for two seconds) and Open icon buttons, "Accept responses" switch and
"Update public form" with its hint.
Republishing is explicit so unsaved edits never go live. `publicFormSnapshot`
keeps only the asked columns (id, header, type, options and, when set,
`displayVariant`, `coloredTags`, `numberFormat`, `dateDisplayPreset`,
`dateFormat`), the form settings and
the fixed values (kept server-side); `acceptPublicFormResponse` re-validates a
response against the snapshot, drops other fields and adds the fixed values;
`formSettingsFromView` reads a saved view. The demo host
(`examples/form-links.ts`) stores snapshots and responses in localStorage and
serves `?example=form&form=<viewId>`; the views demo ships a "Request" form
view and `?example=form` shows the standalone component.

Renderer context additions (both editions): `createRecord(values)`, `viewId`,
`formLinks` and `coloredTags` (the table setting, applied to the form's tags
unless a column sets its own); the settings context (and so the render
context) also has `formFields`, the fields of the table's create form when the
host declares them. `tests/form-view-suite.ts` runs in both editions and
`e2e/form.spec.ts` covers configuring questions in the form builder (order,
required, help text),
error focus, the number format shown after typing, success and the new row in
the table, picking a date in the standalone form, publishing, copying and
opening the link, a public response reaching the table, closing responses,
unpublishing, the save-first prompt and the standalone page, on both demos.

## Form conditions and steps

Both editions share one conditions engine, `utils/form-conditions.ts` (synced
to Vue as `form-conditions.ts`; pure, no UI dependency, usable on a server).
A rule is `{ id, when, then }`: `when` is `{ join: "and" | "or", items }`
where items are conditions `{ fieldId, operator, value? }` or nested groups
(the engine supports any depth, the editors offer one nested group); `then` is
`{ action: "show" | "hide" | "require" | "set", questionIds? | fieldIds?,
value? }`. Operators by type — text: `is`, `isNot`, `contains`,
`notContains`, `startsWith`; number: `eq`, `neq`, `lt`, `lte`, `gt`, `gte`,
`between`; date: `on`, `before`, `after`, `between`, `inLast`/`inNext` (N
days); select: `is`, `isNot`, `isAnyOf`, `isNoneOf`; multi-select:
`containsAny`, `containsAll`, `containsNone`; checkbox: `isChecked`,
`isUnchecked`; `isEmpty`/`isNotEmpty` for all but checkboxes. Text compares
trimmed and case-insensitively, select values as text, dates by day
(`YYYY-MM-DD…` or `Date`), numbers typed as text are coerced.

`evaluateForm(rules, values, fields, { now, mixed, groups, context })`
returns `visible`, `hidden`, `required` (static `required` or a matching
`require`, only while visible), `setValues` and `matched`. A target of any
`show` rule is hidden until one matches; `hide` wins; hidden answers are
cleared before other conditions read them, so chains settle (bounded loop).
`groups` hides children with their parent (a section's questions); `mixed`
fields never match. `validateRules` reports `missingField`, `unknownField`,
`operator` (operator/type mismatch), `missingValue`, `unknownOption`,
`emptyGroup`, `noTargets`/`unknownTarget`, `selfReference`, `cycle` and, with
`layout: "steps"`, `laterQuestion` for `require`/`set` rules reading a later
question (`show`/`hide` may). `sanitizeRules` keeps the JSON structure of
unfinished rules (settings save them while they are edited);
`normalizeRules` returns the rules that can act and the dropped ones with
their reason; `detectRuleCycles` drops the rule that closes a loop.
`describeRule` builds summaries from translatable words.

Form view (`config.form.rules`, conditions on question ids, effects on
question or section ids): the page layout hides questions and sections by
rule and marks `require`d questions (label asterisk, `required` and
`aria-required`); `validateFormValues(questions, values, evaluation)` skips
hidden questions and uses the rules' required set; `formSubmission` removes
hidden answers and applies `set` values; `acceptPublicFormResponse` evaluates
the snapshot's rules on the server (required if visible, hidden answers
ignored, `set` applied). `publicFormSnapshot` keeps the rules that can act,
sections, `layout` and `review`.

Section breaks are items of `questions`: `{ id, kind: "section", title?,
description? }` (form builder: "Add" → "Add section", move, edit title and
description, remove; removing drops rules left without target). The page
layout renders them as headings.

Steps layout (`form.layout: "steps"`, `form.review` for a final review):
`formSteps(settings, evaluation)` gives one step per visible question, or one
per section (questions before the first section form a "start" step), and
skips what the rules hide; `formStepOptional` offers Skip when no visible
question of the step is required. React renders it with the shadcn
Questionnaire (Base UI flavour, `src/components/ui/questionnaire.tsx`, the
registry item lists `questionnaire` in `registryDependencies` and
`@shadcn/react` in `dependencies`); Vue with a copy of the shadcn-vue
Questionnaire under `components/questionnaire/` (Reka `Primitive`, styled
with the registry's CSS, excluded from lint as vendored code; the Choice,
Input and Error parts are not shipped). In both, the Questionnaire provides
the fieldset per step, hidden/inert inactive steps, the progress (named
progressbar with our "Step X of Y" `aria-valuetext`), Back/Next/Skip/Submit
visibility and ArrowLeft; navigation and validation are the form's own
(controlled `item`, Next validates the step's questions with the engine and
focuses the first invalid control) because questions keep the table's
controls (dropdowns with tags, the calendar, number formats), which the
Questionnaire does not validate natively. Enter in a single-line input goes to
Next; a failed submission jumps to the first step with an error; the review
lists answers as displayed (`formAnswerText`) with "Change" buttons.
`YayawTableForm` gains controlled answers and step (React `value` /
`onValueChange`, `step` / `onStepChange`; Vue `v-model:value`,
`v-model:step`) and `draftStorageKey` (answers and step in localStorage until
sent, via `readFormProgress` / `writeFormProgress`). The Form view keys the
form by view id so answers never leak between views.

Rule editor (form builder, both editions): a question's properties end with
"Conditions": the rules' summaries ("Shown when Category is Hardware and
Budget > 1000"), each rule's card (`FormRulesList`, in place: the properties
column and the phone tab have room for it), "Always shown." without rules and
"Add a condition"; the outline marks conditional questions. Changes join the
builder's draft. A rule has its action ("Show / Hide /
Require this question when…"), an All/Any segmented control (two radios under
a "Match" legend) when it has several items, condition cards, "Add
condition", "Add group" (one level) and removal buttons. A condition card
stacks question, then comparison and value, by container queries on the card:
comparison and value side by side from 18rem, all three in a row from 34rem
(lists and ranges take the card's width below that), remove button at the
top right. Comparisons use short complete labels (`cmp*` keys, e.g. "is",
"is not", "contains", "is empty", "before", "after", "between", "in the
last"; FR "est", "avant le"…; `formOperatorLabel` returns them). Values use
the table's controls: the option dropdown with tags for tag columns,
checkboxes for lists, the calendar popover for dates (and From/To ranges), a
decimal input for numbers, a days input with its "days" unit. A nested group
is an indented card with its own All/Any control and removal. Each card shows
its first problem (`issue*` labels) with its id in `aria-describedby` of the
card's controls and `aria-invalid` on the control concerned. `set` rules are
engine- and JSON-only.

Record create/edit forms (`FormConfig.rules`, conditions on field names,
effects in `fieldIds`): the runtime puts a `formRules` set on the form context
(`formRuleSet(config)` with the fields as `ConditionField`s); `fieldIsHidden`
and the new `fieldIsRequired` read the evaluation, `validateForm` applies `set`
values before validating, `formSubmissionValues` drops hidden fields, inline
edits refuse rule-hidden fields. Backward compatibility: a field's `hidden`
flag or predicate is converted at load into a rule with a code-only `custom`
condition (`predicateRule`) that receives the full context and the answers as
given, so existing predicates behave as before; `custom` conditions are never
serialised. Contexts without `formRules` (cell renderers, host code) keep
using the predicate directly. Collection items drop the parent's rules. The
create-form conditions are configured in code (there is no create-form
settings UI); the form builder is the only rule editor. React's form also
re-validates shown errors when values change so a rule change never leaves a
stale error blocking Save; Vue's catalogue form is `novalidate` so the rules,
not the browser's constraint bubbles, decide.

Bulk edit: the declared rules (not the legacy predicates, which keep running
per row) read the draft or the value every selected row shares
(`bulkConditionState`); a field whose value differs and is not in the draft is
"mixed" and conditions on it never match. Fields hidden only because of mixed
values are listed disabled in "Add a field" with "Depends on Category, whose
values differ across the selection. Set Category first."; added fields whose
rules read mixed values show "Values of Category differ across the selection:
the condition is treated as not met." (`bulkConditionMessages`, EN/FR).

Public links (security): `formLinks.publish(viewId)` — hosts build the
snapshot on their server from the saved view and their own columns with
`buildPublicFormSnapshot({ view, columns, allowedColumnIds?, defaults? })`:
only existing, creatable (form editor, not computed) and allowed columns are
kept, fixed values must fit their column (`validHiddenValue`: known option,
number, date, URL, boolean), rules and layout are included. The Share popover
still passes the browser-built snapshot as a deprecated second argument for
older hosts; hosts must ignore it. The demo host resolves the saved view
(built-in or saved by either example table) and ignores the argument.

Vue record forms (`DynamicField.vue`) now use the Form view's controls like
React: the table's dropdown (`FieldSelect.vue`, typed values, "Choose…"
placeholder, also in "select with add new"), a popover calendar in the table's
language (`FormDateField`, which gains `min`/`max`; React record forms also
move from the native date input to it), Reka switches and checkboxes,
checkbox lists for multi-selects and a Reka radio group. The Vue form dialog
keeps itself open while a portalled picker is used.

Demos: the "Request" form has rules (Hardware shows "Serial number" and
requires "Budget"; Other shows "Tell us more"); a second "Guided request"
view uses the steps layout with a review; the record presentation form
requires "Description" for Hardware (and shows the mixed note in bulk edit).
The views columns gain `serialNumber` and `notes` (hidden in the table by
default) and the category option "Other".

Verification: `tests/form-conditions-suite.ts` (operators per type, AND/OR,
nesting, chains, `set`, mixed, groups, cycles, validation, sanitation,
summaries, legacy predicates), `tests/form-view-rules-suite.ts` (settings,
sections, steps, submission stripping, public snapshot and server acceptance,
server-built snapshots against tampering, editor helpers) and
`tests/form-rules-runtime-suite.ts` (record and bulk forms) run in both
editions; `tests/form-links-demo.test.ts` checks the demo host ignores a
tampered snapshot. `e2e/form-conditions.spec.ts` covers, on both demos, the
page layout showing/hiding/requiring by rule, the steps layout (progress,
Enter, Back/Next/Skip, a conditional step appearing and disappearing, review,
submit), the rule editor (conditions in the builder's properties, the problem
linked to its control, a condition, a nested Any group, short comparisons,
the summary, saving and the form following it), the create form's
condition and date picked in the calendar, and the bulk edit mixed note.

## Form languages, consent and hidden fields

Forms placed on bilingual pages (a CMS, a site with several languages) get
localized texts, a GDPR consent question and hidden context fields. The model
is shared (`utils/form-text.ts`, new, and `utils/form-view.ts`, both synced to
Vue) and additive: saved settings with plain strings are valid as they are and
nothing is migrated.

Localized texts (`FormText`): every text of a form is a plain string, as
before, or one string per language, `{ en: "Name", fr: "Nom" }`: the title,
description, submit label, success message, the new `closedMessage` (shown
instead of the built-in "no longer accepting responses"), question label,
help and placeholder, section title and description, consent statement and
link, and the new per-question `optionLabels` (option labels by option value,
e.g. to translate a column's options). `YayawTableForm`'s `locale` prop (the
Form view passes the table's locale) picks the version: the exact locale, then
its language ("fr" for "fr-CA", or "fr-FR"), then the form's `defaultLocale`
(else the first of its `locales`); a plain string reads the same in every
language. A text with a default of its own then falls back to it, never to
another language's translation: a question label to the column name, an
option label to the column's, the submit label, success and closed messages
and the consent statement and link text to the built-in labels (with the
host's `form.<key>` overrides). Other texts (title, description, help,
placeholder, sections, the consent's address) show the first version
available. `resolveFormSettings(columns, defaults, view, locale, translate)`
resolves every text (`formTextVersion`, `resolveFormText`,
`formLocaleMatch`), so the renderers, steps, review, rule summaries and
validation keep working on strings. Language tags are
normalized (`fr_ca` → `fr-CA`, malformed tags dropped), empty versions
removed, and a text written only in the default language stays a plain string
(`setFormText`). Built-in labels still come in English or French (`fr*`) and
stay overridable with `form.<key>`. Snapshots keep every language, so one
published form serves every page language.

`table.form.locales` lists the host's languages (every form of the table has
them) and `table.form.defaultLocale` the language of plain texts; a view may
extend them (`locales` of the view, written by "Add language"). A form's
languages (`formViewLocales`, the same computation in both editions because
Vue seeds a view's settings from `table.form`) are its default language, its
`locales` and every language its texts use.

Form builder (both editions): an "Editing" switcher in the top bar (above the
preview and the properties on phones; one radio per language, named in itself:
"English", "Français"; arrow keys switch) and "Add language" (the host's
languages, then common ones, less those the form has); the preview follows the
language edited. Every text input edits the selected language: it shows that
language's text (`lang` set on the input), the default language's text as
placeholder, and a "Missing translation" badge (also its accessible
description) while another language has a text and this one has none; the
default language is flagged only when other languages have a text it lacks.
Question labels count the column name as a text to translate, option labels
the column's option labels; a consent's link address is never flagged (one
address often serves every language). Outline entries missing a translation
show a dot read as "Missing translation" (`formItemMissingTranslation`).
Above the properties, "Texts not translated show in English." names the
default language in the table's language, and the form's settings have a
"Default language" select (when the form has several languages) saying which
language plain texts are written in; changing it reinterprets them. Writing in another language pins
`defaultLocale` in the view when neither the view nor the table sets one
(the guess is the table's language), so plain texts keep their language
whoever edits them; hosts that know it set `table.form.defaultLocale`. The Form view shows a
"Language" switcher above the form (next to "Share form") when the form has
several languages, to preview it in each; answers are kept while switching.

The builder's properties are made of editors that stand on their own
(internal modules, not public API): React `form/form-languages.tsx`
(`FormLanguageSwitch`) and `form/form-editors.tsx` (`FormLocalizedText`,
`FormQuestionEditor`, `FormRulesList`, `FormConsentEditor`,
`FormHiddenFieldEditor`, and the small `FormSettingText`,
`FormSettingSwitch`, `FormSettingSelect`, `FormMissingTranslation`); Vue has
the same components (`FormLanguageSwitch.vue`, `FormLocalizedText.vue`,
`FormQuestionEditor.vue`, `FormRulesList.vue`, `FormConsentEditor.vue`,
`FormHiddenFieldEditor.vue`, `FormSettingText.vue`, `FormSettingSwitch.vue`,
`FormSettingSelect.vue`). Each takes its item, the language being edited
(`FormEditingLanguage`: `{ locale, defaultLocale, missingLabel }`), an id
prefix and the label function, and reports patches. The conditions dialog of
the former side panel (`FormQuestionRulesEditor`, `FormRulesDialog`) is gone.

Consent (`{ id, kind: "consent", text?, link?: { label?, href? }, version? }`,
added with "Add consent", bound to no column): a checkbox labelled by its
statement, always required ("Check this box to continue.", `errorConsent`),
`aria-required`, focused first when it is the first error. `{link}` in the
statement marks where the link goes (else the link follows in parentheses);
unset texts read the built-in "I agree to the processing of my answers." (with
a link: "… as described in the {link}.", "privacy policy"), in English or
French. Link addresses must be `https://`, `http://` or a site path (others
are dropped when saved); the link opens in a new tab, announced by
"(opens in a new tab)" read after its text. Rules cannot hide a consent: its
id is no rule target (rules aiming at it are dropped as `unknownTarget`), a
hidden section keeps its consents, and the builder offers no conditions for
it. The answer is kept in the draft under the consent's id (a consent sharing
an asked column's id is renamed `<id>-consent` when saved, never dropped),
errors are keyed by it, and it is never written to a column. In the steps layout a consent shows on the step it is
placed in (its section, or the question before it); one placed after the last
visible question, or whose step is skipped, shows on the last step, the review
when there is one (`formStepPlan`: `steps[].consents` and
`reviewConsents`); when the rules hide every question, the consents keep a
step of their own (`consents`); a step with a consent cannot be skipped and
Next validates it.

Hidden fields (`{ id, kind: "hidden", source, columnId? }`, "Hidden fields" in
the builder with "Add" → "Add hidden field", Source, Parameter name or Text, and
"Save in": "Response details" or a column): `source` is `{ type: "urlParam",
name }` (`utm_source`, `gclid`…), `pageUrl`, `referrer`, `locale` (the form's
language) or `{ type: "static", value }`. They are never shown; the browser
reads them when the response is sent (`collectFormHiddenFields`,
`formPageContext`). Bound to a column (text, long text, URL, number, date,
option or yes/no columns not asked; asking the column unbinds it), the value is
written like an answer and checked by the column's type (a number, a known
option, `YYYY-MM-DD`, an http(s) URL, `true`/`false`); a value that does not
fit is dropped, never an error people could not fix. Unbound, it goes to
`metadata.context` under the field's id. A record is built from the fixed
values, then the bound hidden fields, then the answers.

Submission and server: `onSubmit(values, meta)` receives `FormSubmitMeta`:
`context` (unchanged), `consents` (`{ id: true }`), `fields` (hidden values
read from the page), `locale`, and `metadata` as the browser sees it
(`onSuccess` also receives it). A public form's host sends `consents`,
`fields` and `locale` to its server with the values, where
`acceptPublicFormResponse(snapshot, values, { consents, fields, locale,
acceptedAt, translate })` treats them as untrusted: every consent must be
`true` (`errorConsent` otherwise), hidden fields read only the snapshot's
fields and sources, as text without control characters, cut at 500
characters; page and referrer addresses must be http(s), are dropped beyond
2048 characters and are kept without their query and fragment, which may
hold tokens (campaign parameters are read with `urlParam` fields); locale
tags are checked, fixed texts taken from the snapshot, unknown ids ignored.
It returns `{ ok: true, values, metadata }` with `metadata.consents: [{ id,
version, text, href?, locale?, acceptedAt? }]` (the statement as shown, the
link's text in place, and the language it is written in: the translation
used, or English/French for built-in statements; `translate` gives the
server the page's label overrides so built-in statements are recorded as
shown) and `metadata.context`.
`withFormServerContext(accepted, { pageId, revision, formToken })` adds what
the server knows under `metadata.server` (word-character keys; text, numbers
or yes/no values). Snapshots split hidden fields: the browser part
(`form.questions`) keeps the sources it reads, without columns or fixed texts;
`hiddenFields` and `hiddenColumns` stay on the server. `buildPublicFormSnapshot`
drops bindings to columns that are not allowed or creatable.

Contract notes: `FormItem` now also covers consents and hidden fields (use
`isFormQuestion` rather than "not a section" to narrow it), `ResolvedFormItem`
gains `{ kind: "consent" }`, `FormStep` gains `consents`, `initialFormDraft`
takes the consents, `formSubmission` the hidden values, `removeFormItem`
removes any item (`removeFormSection` is an alias), and
`acceptPublicFormResponse` also returns `metadata`.

Demos: the views table declares `form: { locales: ["en", "fr"] }`; the
Request form (and the Guided request, whose consent shows on the review step)
is in English and French except "Wanted by", left to translate, with a
consent to the privacy policy (version 2026-09) and hidden fields
`utm_source`, `utm_campaign`, `page` and `language`. The public page takes
`&lang=fr`; after a response it shows "Response received by the host" with
the record and its metadata; the demo host requires the consent, stamps
`acceptedAt` and adds `pageId` and the publication `revision`.

Verification: `tests/form-i18n-suite.ts` runs in both editions (resolution and
fallback, texts with a default of their own, plain strings unchanged,
settings writes and missing translations, languages and "Add language",
snapshots with every language, consent required/blocked/metadata and its
language, host overrides of built-in statements, rules and sections never
hiding it, renamed ids, step placement and the consent step, hidden field
collection, addresses without query or fragment, server sanitation and
column binding, server context); `tests/form-links-demo.test.ts` covers the demo host.
`e2e/form-i18n.spec.ts` covers, on both demos, switching the form builder to
French and translating a question (badge, placeholder, `lang`, the Form
view's French preview), the public form in French (texts, option and built-in
labels, consent error), an unchecked consent blocking the response and the
UTM parameters reaching the host's metadata, and adding a consent and a
hidden field in the builder; the existing form specs check the consent.

## Form builder

A view's form is edited in a near full-screen dialog in both editions (React
`form/form-builder-dialog.tsx` with `form-builder-outline.tsx`,
`form-builder-preview.tsx` and `form-builder-properties.tsx`; Vue
`form/FormBuilderDialog.vue` with `FormBuilderSession.vue`,
`FormBuilderOutline.vue`, `FormBuilderPreview.vue`,
`FormBuilderProperties.vue` and `FormBuilderFormSettings.vue`), built on a
framework-neutral controller shared by both, `utils/form-builder.ts` (synced
to Vue as `form-builder.ts`, like the file tree's controller):
`FormBuilderController` holds a draft of the view's form settings, the entry
selected, the language edited, the drag, the phone tab and the discard
question; views subscribe to `getState()` (React `useSyncExternalStore`, Vue a
shallow ref) and call its edits.

Opening: "Edit form" above the Form view (next to the language preview and
"Share form"), and View → Form settings, which now show a summary
(`formBuilderSummary` / `formBuilderSummaryLines`: "6 questions · 1 consent ·
4 hidden fields", "One page" or "Step by step, with a review", the languages),
"Edit form" and Reset. Settings' "Edit form" closes the menu (React
`useStackMenu().onOpenChange`, Vue the `settingsMenuCloseKey` the toolbar menu
provides) and asks the Form view to open its builder (React a jotai atom per
table, per instance store; Vue a request counter per table context), so one
builder opens with the view's public links. A view setting, `editButton:
false` ("Show “Edit form” above the form" in the builder), hides the button
above the form; the builder stays in View settings.

Layout, desktop and tablets from 1024px: a top bar (title "Edit form" and the
form's title, the layout as a segmented control, the Editing language switch
with "Add language", "Unsaved changes", "Form settings", "Share form" when the
host has `actions.formLinks`, Save and Close), then three labelled regions:
the outline (left), the preview (middle) and the properties (right).

- Outline: "Form settings" (the form's own settings: title, description,
  layout and review, default language, submit label, success message,
  "Offer another response", redirect URL, closed message, the Edit form
  button, Reset), then groups: the questions, sections and consents in order,
  the hidden fields, and the columns the form does not ask ("Not in the form":
  asking one, or a fixed value saved with every response), with a note on the
  columns forms cannot ask. Entries show the input's icon, the name in the
  language edited, a required mark, a conditions mark and a missing
  translation dot (each read by screen readers). "Add" lists the columns to
  ask, then "Add section", "Add consent" and "Add hidden field"; new items go
  after the selection and get selected. Reordering: drag an entry's grip
  (mouse, pen or touch; `attachFormOutlineDrag` shows where it drops and
  scrolls near the edges, Escape cancels) or Alt + ↑ / ↓ on the focused
  entry (`formBuilderKeyMove`; the entry keeps the focus and a live region
  says "Budget: position 2 of 7."); the properties also have Move up / Move
  down. The groups are a list, so a form writing several tables can add a
  group of its tables.
- Preview: `YayawTableForm` with the draft, in the language edited and the
  chosen layout, its rules applied as answers are typed; nothing is sent
  ("Answers typed here are not sent.", a success screen previews the success
  message) and "Show as closed" previews the closed message. The selected
  question, section or consent is outlined and scrolled into view (sections
  now carry their id on `data-form-section`).
- Properties: the selected entry's editors (see "Form languages, consent and
  hidden fields"), a question's conditions in place, Move up, Move down and
  "Remove from the form" (the column then shows under "Not in the form"), or
  Remove for sections, consents and hidden fields.

Saving: edits change the draft only; "Save" (or Ctrl/Cmd + S) writes it to the
view (`updateSettings`, so the view shows its unsaved-changes dot like any
view setting) and keeps the builder open; the top bar says "Unsaved changes"
until then. Close and Escape never lose work silently (a click outside does
not close the builder): with unsaved changes "Discard your changes?" offers
"Keep editing", "Discard" and "Save and close" (Escape closes an open menu or
select first). "Share form" publishes the saved form, never the draft: with unsaved
changes its panel says "Save your changes to publish them." (FormShare gains
`compact`, `iconOnly` and `note`; in the builder it is always a popover). The
dialog traps the focus, opens on the selected entry and gives the focus back to
"Edit form" when it closes.

Phones and narrow windows (below 1024px): the dialog fills the screen, the top
bar keeps the title, Share (icon), Save and Close, and Questions, Preview and
Properties are tabs; choosing an entry opens its properties, and the language
switch sits above the preview and the properties.

Columns a form may ask (`formColumns`, used by the builder, the preview, the
Form view, `resolveFormSettings` and `buildPublicFormSnapshot` alike): a form
editor (text, number, date, option, yes/no, URL, location…), and writable
(`formColumnWritable`): never columns a host flags `form: false`, `readonly`,
`readOnly`, `editable: false`, `computed`, `system` or `hidden`, nor
computed (`accessorFn`) columns, nor the metadata ids tables commonly carry
(`id`, `_id`, `uuid`, `createdAt`, `updatedAt`, `createdBy`, `updatedBy`,
`deletedAt` and their snake_case forms); `form: true` opts a column in. When
the host declares the table's create form (`getFormConfig` for
`form.createFormType`, else the table's form type, in create mode), the
contexts carry its fields (`formFields`, from `formCreateFields`: fields it
hides or disables are left out) and `withFormFields` marks the other columns
`form: false`: a Form view creates records like the create form. A form
without saved questions asks every column it may; saved questions on other
columns are not asked. The demo's "Posted at" is `readonly`.

Labels (English and French, `form.<key>`): `editForm`, `builderDescription`,
`builderOutline`, `builderPreview`, `builderProperties`,
`builderPreviewNote`, `builderShowClosed`, `save`, `unsavedChanges`,
`builderSaved`, `discardTitle`, `discardDescription`, `discard`,
`keepEditing`, `saveAndClose`, `addItem`, `addQuestion`, `noColumnsLeft`,
`notInForm`, `notInFormHint`, `askQuestion`, `removeQuestion`, `remove`,
`fixedValue`, `reorderHint`, `builderMoved`, `builderAdded`,
`builderRemoved`, `columnOf`, `untitledForm`, `questionKind`,
`hasConditions`, `languages`, `inTheView`, `editButtonSetting`,
`editButtonHint`, `resetHint`, `saveToPublish` and the `summary*` counts.

Verification: `tests/form-builder-suite.ts` runs in both editions (the
outline, languages and pinning, asking and removing, sections, consents and
hidden fields after the selection, rules, fixed values, reset, Alt + arrows,
drag and drop with hidden fields kept in place, saving and the discard
question, phone tabs, settings compared regardless of key order, the summary
in English and French, columns forms never ask, the create form's fields);
`e2e/form-builder.spec.ts` covers, on both demos, editing a question with the
preview following, Alt + ↑ and its announcement, asking a column with a
condition applied in the preview, French and the missing translation dot, the
steps layout, saving, closing and reopening; the summary in View settings
opening the builder, Escape asking before discarding (Keep editing, Discard);
a form without questions never asking the read-only column (outline, Add menu,
note); dragging an entry's grip; and the phone tabs.

## Table instances on one page

Both editions take two additive props for pages with several tables:

- `instanceId` scopes an instance's URL keys: `<instanceId>-view`,
  `<instanceId>-historyIndex` (React) and `<instanceId>-<key>` instead of
  `view`, `historyIndex` and `<tableId>-<key>`. React also gives the instance
  a jotai store of its own (`TableInstanceScope`), so two instances of one
  table never share atoms; Vue instances already keep their state in their own
  refs. Config, actions and saved views still resolve by table. Without
  `instanceId`, keys and stores are unchanged.
- The File tree's open folder follows: `<instanceId>-folder` instead of
  `<tableId>-folder` (`fileTreeFolderKey(tableId, instanceId?)`, shared by both
  editions).
- Saved views: every instance of a table lists the table's saved views, but
  each keeps its own seeds (`initialViews`, `initialViewsLoaded`), active view
  (`<instanceId>-view`) and favorite / default view (`initialFavoriteViewId`,
  `initialActiveViewId`). React caches an instance's views under
  `tableViewsQueryKey(tableId, tableType, instanceId)` and its favorite under
  `tableViewFavoriteQueryKey(tableId, tableType, instanceId)`; a create,
  update, delete or reorder invalidates the table's key
  (`tableViewsQueryKey(tableId, tableType)`), which refreshes every instance.
  Vue managers keep their views in their own refs and list them again when
  another manager of the same table changes them. Without `instanceId`, React
  keys are unchanged.
- `initialView: { id?, config, pageIndex? }` starts an instance whose URL
  sync is off from a saved view before its first request: React seeds the
  instance's store with what selecting the view writes (`seedTableViewState`),
  Vue applies it with `applyView` before loading. `pageIndex` (zero-based)
  opens another page. With URL sync on, React ignores it (use
  `initialActiveViewId`); Vue, which reads the URL during setup, starts from it
  when the URL carries none of the table's state, so a host's default state and
  a link's state both render on the server. See [Server rendering](#server-rendering).

React embedded instances share the host's single `QueryClient` (required), so
their `tableId` doubles as the cache key; Vue instances create their own
client. Dashboards pass an instance id that changes with the widget's
dashboard filters and with "Refresh all", so a widget reloads with fresh data.

Verification: `tests/table-instances.test.tsx` and
`packages/yayaw-table-vue/src/components/table-instances.test.ts` check that
two instances of one table write only their own keys (the shared `view` key
included), read only their own keys from an incoming URL, and that two
embedded instances each send their own view's filters in their first request
without touching the URL. They also check that two instances of one table
open on their own default view (`initialFavoriteViewId`) and list a view the
other saved, and that two File trees of one table open and write their own
folder (`<instanceId>-folder`) while an unscoped one keeps `<tableId>-folder`.

## Dashboard

Dashboards ship as optional registry items: `yayaw-table-dashboard` (React:
`YayawDashboard`, shadcn `alert-dialog`, `button`, `calendar`, `command`,
`dialog`, `dropdown-menu`, `input`, `native-select`, `popover`, `textarea`)
and `yayaw-table-vue-dashboard` (Vue: `YayawDashboard.vue`, reka-ui like the
table). Both list `gridstack` and load it, with its stylesheet, in a chunk
fetched by the first desktop grid (`import("./dashboard-grid-engine")`), never
by the table or on phones. The screen editor is another chunk, fetched when
edit mode starts (see [the screen editor](#dashboard-screens-the-screen-editor)).

Grid engine: gridstack.js in both editions rather than react-grid-layout and
grid-layout-plus, so dragging, resizing, collisions and top gravity are the
same code. The framework renders the items (`.grid-stack-item[gs-id]`);
`dashboard-grid-engine.ts` (shared, synced to Vue) hands them to gridstack,
applies layout changes and reports every widget's place after a drag or a
resize. Until gridstack is ready (or if it fails), `dashboard-grid.css`
(shared) places the items from CSS variables, so there is no layout shift.
Grids narrower than 640px stack the widgets in reading order, full width,
without drag, each as tall as on desktop (its rows of 120px less the
margins); the widget menu still moves them.

The shared `dashboard-schema.ts` (the JSON grammar), `dashboard-layout.ts`
(grid layouts) and `dashboard-model.ts` (loading, filters, numbers, labels)
own the contract and every rule:

- JSON version 2: `{ version: 2, id, name, description?, sections: [{ id,
  type: "grid", title?, layout: [{ widgetId, x, y, w, h }] } | { id, type:
  "flow", title?, widgetIds }], widgets: [{ id, type: "view" | "kpi" |
  "note" | "table" | "block", title?, tableId?, viewId?, view?, block?,
  props?, settings }], filters, updatedAt? }`, described in
  [Dashboard screens](DASHBOARD-SCREENS.md). `validateDashboard` reads
  versions 0 and 1 (their layout becomes one grid section `main`; version 0
  layout items keyed `i` become `widgetId`), repairs what it can and reports
  issues with a severity and a JSON path; `normalizeDashboard` throws for
  non-dashboards and newer versions.
- Layout: 4 columns, rows of 120px, widgets 1–4 wide and 1–12 tall; overlaps
  are resolved with the moved widget fixed, then everything rises (gridstack's
  top gravity). Keyboard moves swap with the neighbour above, below or beside
  (left/right fall back to one column); Wider moves the widget left at the
  edge. Menu entries that cannot apply are disabled. New widgets take the
  first free spot at a size that suits them (`defaultWidgetSize`,
  `dashboardWidgetSize`): numbers 1×1, notes 1×2, views 2×2 (table, list,
  chart, map), boards, galleries, calendars, feeds and forms 2×3, file trees
  1×3, Gantt charts 4×3 — by the display mode of the chosen view, or of the
  table's default view.
- Widgets: `view` renders the saved view (`viewId`, or the table's defaults)
  in its display mode through an embedded table (`instanceId`,
  `initialView`; URL sync, toolbar, header, saved views and row selection
  off). `kpi` renders a number (`metric`: count, sum, avg, min, max;
  `metricColumn`) over its view's records, loaded by the dashboard itself
  through the chart contract (`loadDashboardKpi`: `aggregate` with
  `groupBy: []`, else the rows `list` returns), so numbers no longer need the
  chart renderer. `note` renders `settings.text` through the host's
  `renderMarkdown` (React node / Vue `VNodeChild`) or as plain text.
- No inner scrollbars by default. Widget bodies clip (`overflow: hidden`) and
  are CSS size containers. A view widget's `settings.overflow` is `"fit"`
  (default) or `"scroll"`:
  - Fit, in table, list, gallery, board and feed modes: the embedded table
    has no pagination and loads `dashboardFitPageSize(mode, size,
    view.pageSize)` records (the view's own page size when it has one, e.g. a
    "Top 5" view; otherwise enough to fill the widget with the smallest
    records, 5 to 100). `dashboard-fit.ts` (shared DOM helper) then hides, on
    every resize and content change (ResizeObserver, MutationObserver, image
    loads, fonts), the board lanes and table columns that overflow the width
    and the records that overflow the height, from the lowest up; the first
    record always stays. Records are the elements marked `data-row-id` (table
    rows, list lines, gallery cards, board cards, feed posts — both editions),
    lanes `data-kanban-lane`, boards `data-kanban-board`; hidden ones carry
    `data-dashboard-overflow`. The widget's footer reads "+N more · View all"
    (`moreCount`, `viewAll`): N is the `list` total (`meta.totalCount`, else
    the rows sent) less the records shown, and View all calls `openView`.
    Board lanes share the width (`minmax(9rem, 1fr)`), feeds lose their "Load
    more" footer.
  - Scroll: the body scrolls, and table, list, gallery, board and feed views
    keep their pagination (every other mode has none in a widget).
- Charts fill their widget: the embedded table's chart defaults get
  `fill: true` (a new chart setting, also usable by hosts): the chart takes
  its size container's height (`100cqh`), drops its title, table toggle and
  hint, and `chartFillLayout` (shared chart model) decides from its measured
  size where the legend goes (beside a donut in a wide box, under the chart
  when the plot keeps 96px, beside it when that fits, else none), whether
  data labels fit (36px per category, 18px per horizontal bar, 150px of
  height; donut values when the legend shows), whether the value axis stays
  (220px wide, and never with values on bars) and which category labels show
  (Recharts `preserveStartEnd`; every `categoryStep`-th tick with
  `tickTextHideOverlapping` in Unovis). Small donuts keep only their total.
- Numbers: `settings.dateColumn` enables `compare: { period: "previous",
  days?: 30, better?: "up" | "down" }` (or `true`) and `sparkline: { bucket?:
  "month", buckets?: 6 }` (or `true`), normalized by `dashboardKpiSettings`.
  `dashboardKpiPlan` builds the requests: the current period is the
  dashboard's date range on `dateColumn` when a date filter targets it (both
  ends; a start alone runs to today, an end alone `days` back), otherwise the
  last `days` days up to today; the previous period is as long, just before
  it. Each request replaces the dashboard's rules on `dateColumn` by its
  period (`between`), keeps the others and goes out as `requiredFilters`. The
  trend groups the metric by `bucket` over the `buckets` buckets ending with
  the current period (`dashboardSparklineKeys`, missing buckets are 0).
  `dashboardKpiDisplay` formats the figure with the column's format
  (`chartValueFormatter`), the change as "+12% vs previous period" in the
  locale's percent format (`dashboardComparisonText`; one decimal under
  10 %, "Nothing in the previous period" when only the current period has a
  value) with a tone (`better` decides whether up is good) and a tooltip
  naming both periods, and the trend as an SVG polyline
  (`dashboardSparklinePoints`) titled with each bucket's value. Number cards
  are compact (title above the figure, no header rule) so the figures of a
  row line up.
- Compact filters: outside edit mode each filter is one button showing its
  name, then its value ("Due date" "Any date", "Category" "All"); its legend
  and "Applies to …" stay for screen readers (`aria-describedby`). Edit mode
  shows them as before, with the remove buttons and "Add filter".
- The widget dialog's settings: views choose "Records that do not fit" (fit or scroll);
  numbers choose a date column, "Compare with the previous period" with its
  period (7, 30, 90 or 365 days) and "Better when it" goes up or down, and
  "Trend line" (6 months). The draft is shared (`emptyWidgetDraft`,
  `dashboardWidgetFromDraft`, `dashboardDateColumns`,
  `dashboardCompareDayOptions`).
- Filters: `dateRange` (`{ start?, end? }` calendar days → `between`,
  `greaterThanOrEqual` or `lessThanOrEqual`) and `select` (values →
  `isAnyOf`), each with `targets: [{ tableId, columnId, widgetIds? }]`.
  `withDashboardFilters` wraps a table's `list` and `aggregate`:
  `mergeDashboardFilters` appends the rules to the view's active rules (AND)
  and also sends them as `requiredFilters`, which hosts must AND. A view that
  matches any of its rules (OR, two or more) keeps its `advancedFilters` and
  relies on `requiredFilters`, as a flat list cannot say "(A or B) and C".
  The demo hosts honour `requiredFilters`. Filter values picked in view mode
  stay in the URL (`<dashboardId>.<filterId>`), never in the document; edit
  mode adds and removes definitions and sets their default values.
- Labels: EN/FR `dashboardLabel`, host overrides `dashboard.<key>`
  (`translations`). `locale` reaches every widget (numbers, dates, table
  labels) and `tableTranslations` (the page's `DataTableTranslations`) is
  passed to every embedded table: React has no built-in French table labels,
  so a French page passes its own; Vue picks its built-in French from
  `locale` and applies `tableTranslations` as overrides.
- Phones: widgets stack in reading order. Numbers and notes take the height
  of their content and charts a 16:10 body (11–20rem) from the phone's width
  (`dashboard-grid.css`, via `data-widget-type` and `data-widget-mode`);
  record widgets keep their rows' height, which sets how many records fit.

Behaviour, identical in both editions: the header shows the name (an input in
edit mode), "Refresh all", "Add widget" and "Add section" (edit), "Edit"/"Done" when `canEdit`;
"Done" saves through `actions.dashboards.save` and toasts. Each widget card
has its title, "Open full view" (`openView(tableId, viewId | null)`, table
and number widgets) and, in edit mode, a drag handle and the menu (Move
left/right/up/down, Wider/Narrower, Taller/Shorter, Remove), with moves
announced in a polite live region. A widget shows "Loading…" while its views
load, an error when its table or view is missing or its `list` fails (with
Retry), and an error boundary (`WidgetErrorBoundary` / `onErrorCaptured`)
keeps a failing widget from breaking the others.

Filter controls are the library's own: a date range filter opens the Form
view's popover calendar in range mode (react-day-picker in React, reka-ui
`RangeCalendar` with the form calendar's styles in Vue), its button reading
"Any date", "From Sep 1, 2026", "Until …" or "Sep 1, 2026 – Sep 10, 2026"
(`dashboardDateRangeText`, the days in the first target column's date format); a select filter opens an option dropdown with
"All" and a checkbox per option, and shows the chosen options as the table's
tags (`tagAppearance`, the first target table's `coloredTags`).

Found on the way, now aligned in both editions:

- Vue number charts drew nothing; they now show the figure and what it
  counts, as React does.
- Booleans render as a checkbox-style mark everywhere a cell renders them
  (table, list, board and gallery cards): filled with a check for true, an
  empty box for false, `role="img"` named by `common.true`/`common.false`.
  React used a green or red (destructive) "True"/"False" badge, Vue a ✓ or
  "—" chip.
- Compact board cards (no property labels) leave out properties with
  nothing to show (`isBlankCardValue`: null, blank text, empty list; false
  and 0 are values). Vue board cards now default to the visible columns, as
  React does, instead of every column (hidden ones showed "—").
- Card pagination (list, gallery, board) shows when there is more than one
  page by the server's page count or by the row count, as React decides;
  Vue used the server's page count only.

Verification for these: `tests/boolean-cell.test.tsx`,
`packages/yayaw-table-vue/src/components/card-value-parity.test.ts`, the
shared `value-format` suite, the picker test (booleans, board cards) and the
last test (list pages) of `e2e/dashboard.spec.ts`.

Demo: "Projects overview" (`?example=dashboard`, `examples/dashboard.ts`,
identical in both editions), laid out to fit 1280×800 without a scrollbar
and to stack on phones. Its own data follows today (32 projects due from
six months ago to next month, 10 tasks), so the numbers, comparison and
trends always look current. Row 1: four numbers — Revenue (sum of Revenue,
last 30 days by Due vs the 30 before, 6-month trend), Projects (count,
6-month trend), Needs attention (count of the "Delayed or On hold" view) and
Due this week (count of the "next 7 days" view). Rows 2–3: "Revenue by
month" (line, 2×2), "Revenue by category" (horizontal bars with values,
1×2), "Projects by status" (donut, legend beside, 1×2). Rows 4–5: "Top
projects by revenue" (list sorted by revenue, 5 per page, 2×2) and "Open
tasks" (table, 2×2), both "+N more". Filters: "Due date" on Projects › Due
and Tasks › Deadline, "Category" on Projects › Category. In-memory storage
mirrored in `sessionStorage` (key `yayaw-demo-dashboards-v2`). `?readonly`
removes edit rights; `?theme=dark` shows the dark tokens; `?lang=fr` shows it
in French (React passes French pagination labels as `tableTranslations`). Requests are
logged in `window.yayawDashboardRequests`; "Open full view" and "View all"
show what the host received in a corner.

Verification: `tests/dashboard-model-suite.ts` (normalization, collisions,
keyboard moves and resizes, phones, grid changes, widgets, KPI configs,
titles and labels, views, filter rules per widget, AND merge and
`requiredFilters`, action wrapping, filters, validation and versions, default
sizes, fit page sizes and "+N more" counts, KPI settings, periods,
comparisons and their text, sparkline buckets, values and points, KPI plans,
loading through `aggregate` and through `list`, KPI display, picker drafts)
runs in both editions; `tests/chart-model-suite.ts` covers `chartFillLayout`
and the `fill` setting in both. `e2e/dashboard.spec.ts` on both demos: at
1280×800 every widget renders from its own view, with the numbers, the
revenue comparison ("+38% vs previous period", positive, up) and trend
lines, filled charts without titles, and no element inside the dashboard
scrolling either way (nor the page); fit widgets show whole records inside
their card, "+N more" matches the total less the records shown, View all
opens the full view, and widgets have no pagination nor selection; the due
date filter reaches `list`/`aggregate` as `requiredFilters` and becomes the
revenue's period (its comparison text checked against the demo data), the
category filter narrows the projects; keyboard moves and resizes are saved
and kept after a reload; a one-row donut drops its legend and narrow charts
still draw, without scrollbars; drag to move and the resize handle; the
picker adds a tasks table (2×2, booleans as marks), a board (2×3, cards
inside, "+N more") and a number comparing 90 days with its trend, and a note
has nothing to open; phones stack in reading order without drag or
scrollbars, numbers at their content's height, charts at 16:10 and record
widgets at their rows' height; a French page (`?lang=fr`) shows French
dashboard labels and a scrolling widget's pagination in French; "Open full
view" calls the host and readers cannot edit.

### Dashboard JSON version 2 (screens)

Version 2 turns a dashboard into a screen: sections in order (grids of cards
and full-width flows), widgets placed by id (views and numbers over saved or
inline views, notes, full-page tables, host blocks), and localized texts
(`string | { en, fr }`, the form texts' type and resolver). Both editions
share the grammar and its tools, synced to Vue by
`scripts/sync-table-contracts.mjs`:

- `dashboard-schema.ts`: types and constants, `validateDashboard` (versions
  0, 1 and 2 read, version 2 written; errors and warnings with JSON paths;
  `DASHBOARD_LIMITS`), `normalizeDashboard`, `checkDashboardReferences`,
  `dashboardJsonSchema`, `canonicalDashboardJson`, `dashboardFingerprint`
  (pure SHA-256), the KPI settings (`dashboardKpiSettings`, moved from the
  model) and the builders (`createDashboard`, `addDashboardSection`,
  `addDashboardWidget`, `removeDashboardWidget`, `moveWidgetToSection`,
  `moveDashboardWidget`, `resizeDashboardWidget`,
  `applyDashboardSectionLayout`).
- `dashboard-sources.ts`: source summaries, the lazy `DashboardSources`
  contract and `createDashboardSourceLoader` (cache, shared concurrent loads,
  unavailable kept, errors retried, `tables` first).
- `dashboard-layout.ts`: the grid layout helpers, per section;
  `dashboard-model.ts` still exports what moved.
- `utils/view-config.ts` (the table's): `sanitizeViewConfig`, strict and
  hostile-proof, for inline views and any saved-view settings a server
  receives; synced to `packages/yayaw-table-vue/src/view-config.ts` with
  `../planning/` read as `./planning/`.

These modules import no React, Vue or CSS
(`tests/server-safe-modules.test.ts`), so hosts validate documents and AI
tool inputs on their servers.

Rendering, identical in both editions (`YayawDashboard`,
`dashboard-section.tsx` / `DashboardSection.vue`):

- Sections render in order; empty ones are skipped. A grid section is its own
  gridstack grid with its own layout (stacked on phones); a flow section
  (`[data-dashboard-flow]`) stacks its widgets at full width and their natural
  height: record views keep their pagination instead of fitting, charts take
  a 16:10 body (11–24rem), bodies do not clip (`dashboard-grid.css`).
- A titled section shows an `h3` (`data-section-title`) and its widgets'
  titles as `h4`; untitled sections keep widget titles at `h3`.
- Inline views (`widget.view`) reach the embedded table as its `initialView`
  (id `null`) and the numbers' requests as their filters; "Open full view"
  calls `openView(tableId, null, { view })`.
- Names, section and widget titles and filter labels show in `locale`
  (`dashboardText`, `dashboardFilterLabel`); renaming in edit mode changes
  the text of the current language (`setDashboardText`).
- `table` and `block` widgets render full-page tables and host blocks (see
  [Dashboard screens: sources, blocks and full-page tables](#dashboard-screens-sources-blocks-and-full-page-tables)).
- Edit mode: grid cards drag, move and resize as before; flow widgets have no
  drag handle and their menu moves them up and down (no resizing). "Add
  widget" adds to the first section that takes the widget (see
  [the screen editor](#dashboard-screens-the-screen-editor)). "Done" saves
  version 2.

Verification: `tests/dashboard-schema-suite.ts` (migration round trips,
refusing version 3, unknown widget types, unknown keys at every level,
limits and `tooLarge`, id slugs and remapped references, orphan and
misplaced widgets, `conflictingView`, settings per type, block props and
`validateProps` success, problems and throws, severities and `ok`, hostile
documents, references, JSON Schema enums against the constants, sources and
blocks in the schema, fingerprints and SHA-256 against the platform's,
builders), `tests/view-config-suite.ts` (fixed point on the demo views and
every mode, unknown keys at every level, wrong types, caps, historical names,
OR rules, hostile JSON, JSON copies) and `tests/dashboard-sources-suite.ts`
(shared loads, caching, unavailable, error then retry, `tables` first) run in
both editions; `tests/server-safe-modules.test.ts` walks the modules'
imports in both; `tests/dashboard-sync.test.ts` checks the Vue copies;
`tests/dashboard-model-suite.ts` covers version 1 saved back as version 2,
inline views and localized titles. `e2e/dashboard.spec.ts` on both demos:
the version 1 demo saved back as version 2 (sessionStorage) and shown again,
a version 2 document with a titled grid and a flow (inline number filter,
paginated inline list, a full-page table, an unknown block, note, no
scrollbar, "Open full view" of an inline view), its texts in French, and flow
widgets moved in edit mode and saved with their sections and localized name.

### Dashboard screens: sources, blocks and full-page tables

`YayawDashboard` renders screens the same way in both editions (React
`yayaw-dashboard.tsx` with `dashboard-hooks.ts`, `dashboard-page-table.tsx`,
`dashboard-block.tsx`; Vue `YayawDashboard.vue` with
`dashboard-composables.ts`, `DashboardPageTable.vue`,
`DashboardWidgetContent.vue`). New props, identical in both: `sources` (a
lazy `DashboardSources<DashboardTableSource>`; `tables` stays and wins),
`blocks` (`Record<key, DashboardBlock>`), `dashboard` (a document to show;
`actions` is then optional, and "Edit" needs `actions.dashboards.save`),
`showTitle` (default true), `unavailableWidgets` (`"show"` | `"hide"`),
`syncUrl` (default true) and `openView(tableId, viewId, context?: { view })`.
The shared modules own every rule:

- `dashboard-sources.ts`: `dashboardSourceIds` (the sources the screen's
  `view`, `kpi` and `table` widgets read, in display order: the only ones
  loaded), `dashboardWidgetAvailability` (loading, ready, error, unavailable,
  unknown block) and `dashboardUnavailableWidgetIds`.
- `dashboard-model.ts`: `resolveWidgetView` (inline, saved or default view;
  loading until the source's views load; missing), `dashboardTableInstanceId`
  (the screen's first table keeps the table's URL keys, the others use their
  widget id), `dashboardScreenView`, `dashboardScreenViewId`,
  `isDashboardViewId`, `dashboardTableViews` and `withDashboardTableViews`
  (the inline view as a system default view `screen:<dashboardId>:<widgetId>`
  first of `initialViews`, a `viewId` marked default in `views.list`),
  `withMutationSignal` (create, update, delete, duplicate, bulk actions,
  `import.importRows`, the file tree's `move` and `createFolder` call back
  once settled), `dashboardVisibleSections` (hidden widgets out, grids
  compacted, empty sections dropped, for display only), relative date presets
  (`DASHBOARD_DATE_PRESETS`, `resolveDashboardDateRange`,
  `dashboardDatePresetOptions`), readers' filter values
  (`dashboardFilterUrlKey`, `encodeDashboardFilterValue`,
  `decodeDashboardFilterValue`, `readDashboardFilterValues`,
  `writeDashboardFilterValues`, `setDashboardViewerFilter`,
  `withDashboardFilterValues`, `dashboardFilterValues`), notices
  (`dashboardListNotice`, `withNoticeCapture`, `dashboardNoticeText`,
  `dashboardUnavailableText`) and `dashboardOpenViewContext`. New EN/FR
  labels: the unavailable reasons, "Unavailable block", "Screen default",
  "Full-page table", "Block", the six periods, a notice's fallback.
- `dashboard-schema.ts`: `DashboardBlockSchema` (`label`, `description`,
  `group`, `placement`, `defaultSize`, `defaultProps`, `validateProps`,
  `propsSchema`; `DashboardBlockDefinition` is its alias), date range values
  with a `preset` (validated, in the JSON Schema), `dashboardWidgetOrder`.
- `dashboard-url.ts` (DOM, shared): reads and writes the readers' filter
  values in the page URL with `history.replaceState`, leaving the table's
  keys (nuqs in React, the History API in Vue) as they are.

Behaviour, identical in both editions:

- Widgets of a loading source say "Loading…"; a failed load shows its error
  and Retry; an unavailable source a muted notice (the host's message, else
  the reason's text); a block key the host lacks "Unavailable block". These
  widgets stay in the document and in edit mode (removable), and "Done" saves
  them as they are. `unavailableWidgets: "hide"` leaves them out of the view
  and compacts the grids; a section left empty disappears.
- `table` widgets render the source's `DataTable` / `YayawDataTable` with
  its toolbar, saved views, selection and URL sync, without a card
  (`data-widget-frame="page"`, an edit bar in edit mode, a heading only for a
  title of its own). `tableProps` (host code, never stored) and
  `renderTable(props)` come from the `DashboardTableSource`. The config's
  `showToolbarHeader` is off (the screen names the table). Screen filters
  reach it as `requiredFilters`; new rules mount it again (React also resets
  its cached rows). Its inline view is the screen's default view, after the
  reader's favorite.
- Blocks receive `{ widgetId, props, size?, editing, locale, revision,
  filters, refresh(tableId?), openView? }`, `props` over the block's
  `defaultProps`. A throwing block is contained (`WidgetErrorBoundary` /
  `onErrorCaptured`). A block rendering nothing collapses in a flow section
  (`:empty`, not while editing) and stays an empty card in a grid. Vue renders
  block components raw (`toRaw`), so a registry kept in reactive state does
  not make them reactive.
- "Refresh all" reloads numbers, views and blocks (their revision), retries
  failed sources and reloads full-page tables: React invalidates the table's
  query (`invalidateTableDataQuery`; a remount would show rows cached for 5
  seconds), Vue calls `YayawDataTable`'s exposed `refresh()` (new
  `defineExpose({ refresh })`) or, for a host's `renderTable`, invalidates the
  query client it passes. Changes made in a full-page table reload the other
  widgets of its source and the blocks, once for a burst (150 ms).
- Filter values picked in view mode are view state in the URL
  (`<dashboardId>.<filterId>`, never in the document, no `change` event);
  edit mode shows and changes the document's defaults, entering it drops the
  URL values, and only "Done" saves. Date range filters list the six
  relative periods beside the calendar (`[data-filter-presets]`, pressed
  when chosen); widgets send their days (`YYYY-MM-DD`), resolved in the
  reader's time zone.
- `meta.notice` in a `list` or `aggregate` answer shows a muted notice
  (`[data-widget-state="notice"][data-widget-reason]`) instead of the
  number, the view's records or the full-page table, kept mounted behind it.
  Both editions type it (`TableNotice`: `{ code?, message? }` or a text) in
  `TableActions.list`'s answer and in `TableAggregateResponse`.
- Phones: blocks, like numbers and notes, take the height of their content.

Demo: "Content admin" (`?example=screen`, `examples/screen.ts`, identical in
both editions): ten sources loaded on demand (`audit` forbidden, `billing`
not configured, `analytics` answering `meta.notice`), an overview grid (two
numbers over inline views, the storage, an "Audit events" number shown as
unavailable, the `shortcuts` and `attention` blocks, a gallery of recent
uploads) and the Pages list page wrapped by the host's `renderTable`, with
period and author filters. `window.yayawScreenSourceLoads` logs the sources
loaded; `?readonly`, `?hide` and `?lang=fr` as for the dashboard demo.

Verification: `tests/dashboard-model-suite.ts` (`resolveWidgetView`, the
table instance-id rule, the screen's default view and marked views,
`withMutationSignal`, the visible compacted sections, `meta.notice` in
numbers, the new EN/FR labels, relative presets and their rules, texts,
comparisons and validation, readers' URL values) and
`tests/dashboard-sources-suite.ts` (the sources a screen loads, widget
availability, hidden widgets) run in both editions;
`tests/dashboard-schema-suite.ts` checks the presets in the JSON Schema and a
block's label in its description. `tests/dashboard-screen.test.tsx` and
`packages/yayaw-table-vue/src/dashboard-screen.test.ts` render a given
document without storage or title: `tables` before the catalogue, which loads
only the forbidden source, a number, an unavailable notice, a `meta.notice`,
block props over defaults with the screen's period, an unknown block, a
contained failing block, an empty block, and readers' URL values over the
default (and not without URL sync); the Vue test also calls the table's
exposed `refresh()`. `e2e/screen.spec.ts` on both demos: sections and
numbers from the demo's data, only three of ten sources loaded, unavailable
notices and `?hide` closing the gap (and keeping the layout on save), the
page table's screen view, list page links (`pages-sort`) kept over a reload,
saved views and the reader's favorite before the screen's view, the author
filter and the last 7 days in `requiredFilters` and in the URL (the document
untouched), blocks, an unknown block, an empty block collapsed in a flow, a
bulk deletion reloading the numbers, "Refresh all" asking `list` and
`aggregate` again, a hostile document repaired and an unknown block kept on
save, phones and French, and `meta.notice`.

### Dashboard screens: the screen editor

The editor is the same in both editions and loads in a chunk of its own when
edit mode starts: React `dashboard-editor.tsx` (`React.lazy`) with
`dashboard-widget-dialog.tsx`, `dashboard-source-picker.tsx` (shadcn
`command`, cmdk), `dashboard-view-editor.tsx` and the filter dialog from
`dashboard-dialogs.tsx`; Vue `DashboardEditorLayer.vue`
(`defineAsyncComponent`) with `DashboardWidgetDialog.vue`,
`DashboardSourcePicker.vue` (reka-ui Listbox), `DashboardViewEditor.vue`,
`DashboardKpiFields.vue`, `DashboardBlockProps.vue` and
`DashboardAddFilter.vue`. The section bars (`dashboard-section-bar.tsx`,
`DashboardSectionBar.vue`, `DashboardEmptySection.vue`), the "Add section"
menu and the widget menu's new entries stay with the screen. The shared
`dashboard-editor-model.ts` (synced to Vue, server-safe) owns the rules;
`dashboard-model.ts` the dialog drafts (`dashboardWidgetFromDraft`,
`dashboardWidgetDraft`, `dashboardTextInput`, `editDashboardText`) and the
editor's EN/FR labels; `dashboard-schema.ts` adds `checkDashboardBlockProps`,
exports `dashboardAcceptedSections` and takes `blocks` in widget placements.
React's `AddWidgetDialog` and Vue's `DashboardAddWidget.vue` are gone.

Behaviour, identical in both editions (see
[Dashboard screens](DASHBOARD-SCREENS.md#the-screen-editor)):

- Sections: "Add section" (Grid of cards, Full width, up to 12); in edit mode
  a bar with the title input ("Section title", the current language's text)
  and a menu (Move up, Move down, "Add widget here", Remove, confirmed by an
  alert dialog `[data-dashboard-dialog="remove-section"]` when the section
  holds widgets); empty sections show in edit mode only
  (`[data-section-empty]`, "Add widget here").
- Widget menus in edit mode: "Edit…", "Edit view…" (view, number and
  full-page table widgets whose source is ready), "Use a copy of this view"
  (a saved view the screen knows), "Make the current view the screen
  default" (full-page tables), "Move to section" (a submenu of the sections
  that take the widget), then the moves, resizes and Remove as before. Long
  menus scroll inside the window.
- The widget dialog (`[data-widget-step]`: `what`, `source`, `settings`,
  "Step 1 of 3"): kinds (`[data-widget-kind]`: Number, View, Table page in
  flows, Note) then the blocks the section takes under their group; the
  catalogue (`loader.list()`, searched and grouped, unavailable sources
  `aria-disabled` with their reason, the first available one highlighted,
  Enter picks it; picking loads it once and a failure shows its reason); the
  settings (Start from the default, a saved or a custom view with "Edit
  view…", a view's overflow, a number's fields, the title, a note's text, a
  block's `settings` component with props over its `defaultProps` or JSON
  checked by `checkDashboardBlockProps`). Editing opens on the settings step
  and keeps the widget's id and place (`updateDashboardWidget`).
- The view editor (`[data-view-editor]`): a near full-screen dialog (full
  screen on phones) with the source's live table (`dashboardViewEditorConfig`,
  `dashboardViewEditorActions`: no URL sync, saved views, selection or
  writes; the host's `translations`, `getRowId` and `displayModeRenderers`
  from `tableProps`), "Unsaved changes" (`[data-view-editor-status]`),
  "Apply" (`[data-view-editor-apply]`, `dashboardViewToApply`) and a close
  button; closing with changes, or Escape, asks
  (`[data-view-editor-confirm]`: Keep editing, Discard, Apply and close);
  clicks outside are ignored.
- Full-page tables record their reports (`onViewConfigChange` /
  `view-config-change`, after a host's own handler in `tableProps`) for "Make
  the current view the screen default".
- "Done" runs `validateDashboard` with the host's blocks; errors keep edit
  mode and show in `[data-dashboard-issues]` (`role="alert"`, each item's
  `data-issue-code`, named by `dashboardIssueTarget`), else the repaired
  document is saved.

Demo: the `attention` block of `?example=screen` has an `items` prop
(`validateProps`, `propsSchema`) and a `settings` form (checkboxes); the
`shortcuts` block's props are JSON.

Verification: `tests/dashboard-editor-suite.ts` runs in both editions
(`tests/dashboard-editor.test.ts`,
`packages/yayaw-table-vue/src/dashboard-editor.test.ts`): section limits,
moves, removal with its widgets and filter targets, titles per language,
move targets and moves between sections, the dialog's kinds per section and
block placement, the catalogue's search, groups and reasons, view editor
sessions (start, changes, what "Apply" stores, the page size rule, hostile
reports), the read-only table config and actions, inline copies of saved
views, block props as JSON, drafts to widgets and back,
`updateDashboardWidget` and issue targets. `tests/dashboard-editor-chunk.test.ts`
walks both editions' static imports: readers never load the editor's modules
and the editor's chunk holds them. `tests/server-safe-modules.test.ts` walks
both `dashboard-editor-model.ts`; `tests/dashboard-sync.test.ts` checks the
Vue copy. `e2e/screen.spec.ts` on both demos: the editor's chunk requested
only once editing; a number picked from the catalogue whose view is edited in
the live table (a search), saved and shown after a reload; the view editor
asking before closing with changes; a saved view becoming a copy; the page
table's current view (sorted by title) becoming the screen default; sections
added, renamed, moved and removed, and widgets moved between them; a block's
JSON props refused (invalid JSON, `validateProps`), accepted and edited; a
block's `settings` form; "Done" refusing a screen with errors and naming the
widget, then saving once fixed; unavailable sources listed disabled with
their reasons. `e2e/dashboard.spec.ts` adds widgets through the new dialog.

### Dashboard screens: blocks set screen filters

Blocks can drive a screen's filters, the same in both editions. Block props
gain `setFilter(filterId, value)`, which changes a filter's value exactly as
the filter bar does (the reader's value in the URL; in edit mode the
document's default) and answers `DashboardSetFilterResult`: `{ ok: true,
value }`, or `{ ok: false, code, message }` for a filter the screen does not
have (`unknownFilter`) or a value it cannot take (`invalidValue`: another
type, an option the filter does not have, days out of order), in which case
nothing changes. `undefined`, `null`, an empty list or an empty range clears
it. They also gain `filterRules(tableId, { exclude? })`,
the rules the screen's filters give a source (the ones in `exclude` left
out), to join to a block's own requests. The rules are pure, in
`dashboard-model.ts`: `checkDashboardFilterValue` (select values among the
filter's options when it lists them, else the source column's; date ranges
as days, `start` before `end`, or a known `preset`) and
`dashboardSourceFilterRules`.

The library ships a "Facet list" block over the same model as the facet
panel: `createFacetBlock({ filterId, tableId, column, actions?, label?,
description?, group?, placement?, defaultSize?, layout? })` (React
`dashboard-facet-block.tsx`, Vue `dashboard/dashboard-facet-block.ts` with
`DashboardFacetBlock.vue`) lists a column's values with their numbers of
records under the screen's other filters (`dashboard-facets.ts`, shared:
`facetBlockSchema`, `facetBlockColumn`, `loadFacetBlockCounts`,
`toggleFacetBlockValue`, `facetBlockEntries`), and a click sets the select
filter through `setFilter`; "All" clears it. Its props are `{ filterId?,
layout?: "chips" | "list", showCounts? }`. New EN/FR labels: "Facet list",
"All", and the refusals' messages.

Demo: `?example=screen` adds a `section` column to the pages, a "Section"
filter and a "Sections" block (`pages.sections`) above the Pages table.

Verification: the facets suite checks `checkDashboardFilterValue`,
`dashboardSourceFilterRules`, the block's schema, props and counts in both
editions; `tests/facet-panel.test.tsx` and
`packages/yayaw-table-vue/src/components/facets.test.ts` set a valid value,
an invalid one and an unknown filter from a block. `e2e/screen.spec.ts` on
both demos: the Sections block's counts match the pages, a click sets
`content-admin.section` in the URL and the filter bar, the Pages table and
the numbers follow (`requiredFilters`), the block's counts leave its own
filter out and follow the author filter, and "All" clears it.

## Tags columns

Both editions read `tags` on a column (`true` or `{ create, manage, bulk }`)
and `actions.tags` (`list`, `create`, `update`, `merge`, `remove`, each called
with the catalog's `{ tableId, tableType, columnId }`), and share
`tag-catalog.ts` (server-safe, synced to Vue) for everything that is not
rendering: column resolution, the cached catalog query
(`["yayaw-table", tableId, "tags", tableType, columnId]`, five minutes), the
catalog as options, search and create-on-the-fly names, what Enter does in a
picker (`tagPickerEnter`), bulk plans (`planTagBulkUpdate`, values or
`{ add, remove }` patch, `applyTagPatch` for hosts), merge and delete effects
on records and catalogs, usage counts from `aggregate` groups and the EN/FR
labels (overridden by `tags.<key>` translations).

- Catalog options: React's `TableProvider` loads the catalogs with
  `useQueries` and hands a `getTableConfig` whose tags columns carry the
  catalog's options, so every `useTableConfig` reader (cells, cards, filters,
  forms, details, charts, maps, kanban lanes) sees them; Vue's `YayawDataTable`
  turns `config.columns.definitions` into a shallow reactive array and swaps
  each tags column for a copy with the catalog's options as it loads or
  changes. Before the catalog loads, cells show pulsing placeholders for ids
  it would name; static `options` stay until then, and without
  `actions.tags` for good.
- Colors: `tagAppearance(value, coloredTags, map, color)` takes a tag's own
  color (a `TAG_COLOR_NAMES` palette name or a CSS color, as a tinted chip)
  over `tagColorMap` and the automatic palette color, in cells, cards (Vue through
  `CellRenderer`), the Feed and pickers; filter menus show a swatch.
- Tag picker: React `components/tags/tag-picker.tsx` (Base UI combobox),
  Vue `components/tags/TagPicker.vue` (Reka combobox), same keyboard: arrows
  move, Enter picks the highlighted tag after typing or moving (else a typed
  name is picked or created, else the cell saves or the list closes),
  Backspace removes the last chip, Escape cancels a cell. Used by inline
  editing of tags columns, record form fields bound to a tags column (by
  `inlineEdit.formField`, `accessorKey` or id) and the bulk dialogs.
- Bulk "Add tags" / "Remove tags" (after bulk edit in the bulk bar, for tags
  columns holding lists, with `allowBulkEdit`, `canEditRow` and `bulkUpdate`
  or `update`): "Remove" offers the selection's tags with how many rows use
  each; applying patches the loaded rows at once (React: the `tableData`
  cache; Vue: the rows), then puts back the rows that fail (`failedIds` or a
  failed call), which stay selected, and reloads.
- "Manage tags" (column menu: React's header menu, Vue's column options):
  rename (Enter or leaving the field; empty and duplicate names refused),
  recolor (Default and the palette), merge into another tag and delete, both
  confirmed in the dialog (deletion with the records counted by one
  `aggregate` call). Changes are optimistic and restored on failure; merges
  and deletions rewrite the loaded rows. `table.canManageTags` and
  `tags.manage` gate it.
- Vue editable cells no longer open the record on a click: like React's
  editable cells (buttons), a double-click or Enter edits them.
- Facets: both facet panels read the column options the catalog fills (React
  through the provider's `getTableConfig`, Vue through the reactive column
  definitions), so a tags facet lists tag names, each counted once per record
  (by `aggregate` or from the rows), and a click writes a `contains` rule. The
  Assets demo lists Tags in its facet panel; its `aggregate` groups by tags
  only, so folders and kinds still count the rows `list` returns.

Verification: `tests/tag-catalog-suite.ts` runs in both editions
(`tests/tag-catalog.test.ts` with React Query's client,
`packages/yayaw-table-vue/src/tag-catalog.test.ts` with Vue Query's): column
resolution, list answers, catalog options, one load per table and column and
reload after invalidation, search and create names, create on the fly and
selection, patches, values and patch plans, the selection's tags, merge,
delete and update effects, usage counts, labels, colors, the picker's Enter
and a tags column's facet (names, counts from rows and from `aggregate`, the
`contains` rule); `tests/tag-catalog.test.ts` also checks the Vue copies are
identical.
Component tests: `tests/tags.test.tsx` and
`packages/yayaw-table-vue/src/components/tags/tags.test.ts` (catalog names
and colors loaded once, create on the fly in a cell, bulk add in patch mode,
bulk remove in values mode with a partial failure, Manage tags, the record
form's field; Vue also static options without `actions.tags`).
`e2e/tags.spec.ts` on both demos (`?example=assets&assets-display=table`):
a tag created on the fly in a cell, a tag added to three rows in bulk then
filtered by, a rename and a merge in "Manage tags", and the Tags facet (the
catalog's names and counts, a click filtering).

### Dashboard visual hierarchy

React and Vue use the same dashboard presentation: a wrapping dashboard name,
semibold section labels, subordinate widget headings (up to two lines), compact
card surfaces. Compact KPI feedback remains suitable for a single grid row.
Narrow KPI cards prioritize the figure over the optional sparkline while keeping
its accessible description. The comparison percentage remains visible; its
contextual suffix may ellipsize. Header actions move below the name
when the available width requires it, including embedded narrow panels.
KPI bodies up to 160px wide use a 24px value, retaining 28px on wider cards
and a 32px line height throughout. The narrow-card regression checks both the
inherited platform font and Verdana to cover wider host font metrics.

The widget editor starts with its title, then groups source, value, and period
and comparison settings. Field labels are secondary to group headings; checkbox
controls reuse each edition's accessible table primitives. Widget and filter
dialogs retain their heading and footer while the field area scrolls. Comparison
fields and footer actions stack on narrow screens in both editions. Stored
configuration and the semantic h2/h3/h4 hierarchy are unchanged.

Verification: the shared dashboard browser suite covers editor access, scrolling,
working drafts and narrow layouts in both frameworks. The explicit harness in
`scripts/visual` captures desktop/mobile, light/dark, grid/flow, editing, and long
titles in a narrow host panel without adding capture work to the normal gate.

## Kanban lanes per view

Both editions read lane order and visibility from `kanban.lanes`, keyed by the
grouping column id: `{ "status": { "order": ["won", "lead"], "hidden":
["lost"] } }`. Saved views carry it (`config.kanban.lanes`), so switching views
switches lanes, and `table.kanban.lanes` sets the default; a view's settings
replace the default's for the columns it names (`mergeKanbanLanes`). Lanes the
order does not name follow in their usual order (configured `groups`, then
values as rows bring them); the order never creates empty lanes. Hidden lanes
hide their cards, and the board lists them under it ("Hidden lanes: …"). Each
column keeps its own lanes, so changing the grouping column and back restores
them.

The Kanban settings list the lanes of the grouping column (configured groups,
loaded values, the column's options, values the settings name) with a "Show
<lane>" checkbox and "Move <lane> up/down" buttons; at an end, a move stays
focusable but inactive. "Reset lanes" removes the view's settings for the
column. The changes are view state: the blue dot, Save changes and Reset view
treat them like the card properties. Server boards (`kanban.server`) arrange
and hide the lanes their source returns the same way; hidden lanes still load.
`sanitizeViewConfig` keeps well-formed lanes (at most 200 per column) and
reports malformed ones as invalid values.

## Kanban lane colors

Both editions color each lane by its value, as Notion's boards: the lane is
tinted with the value's color, its title is a pill of that color with a dot,
its count is tinted, and cards keep the card surface with an edge of the lane's
color. The shared `kanban-colors.ts` (`kanbanLaneColor`) picks the color: a
palette color chosen for the lane (`kanban.lanes[column].colors`, e.g.
`{ "won": "green" }`) wins, then the host's `kanban.groups[].color`, then the
option's `color`, then an automatic palette color from the stored value; the
lane without a value is gray. Lane colors do not follow `coloredTags` (which
only concerns tags). `kanban.laneColors: false` (table default or saved view)
draws neutral lanes. The look lives in the shared `kanban-colors.css`; every
color is a theme token (see Theme tokens), in light and dark themes.

The Kanban settings show a "Color lanes" checkbox above the lanes and, while it
is on, a swatch and a color picker per lane ("Color of <lane>": Automatic or a
palette color, named as in "Manage tags"). Both are view state, saved with the
view like the lane order. Server boards color their lanes the same way.
`sanitizeViewConfig` keeps `laneColors` and palette colors only (at most 200
per column). Shared `tests/kanban-colors-suite.ts`; React
`tests/kanban-lanes-avatars.test.tsx`; Vue
`components/kanban-lanes-avatars.test.ts`.

## Kanban undo

Both editions keep a history of the card moves made on a board
(`createKanbanMoveHistory` in the shared `kanban-move.ts`). Ctrl/Cmd+Z moves
the newest moved card back to its lane, and Ctrl/Cmd+Shift+Z (or Ctrl+Y) moves
it forward again; a toast says "Move undone" / "Move redone" ("Déplacement
annulé" / "Déplacement rétabli"; keys `views.kanban.moveUndone` /
`moveRedone` in React, `kanbanMoveUndone` / `kanbanMoveRedone` in Vue). Each
step writes through the board's own move path (`actions.update`, permissions,
refresh), so a refused step leaves the history unchanged; a new move clears the
redo steps. The board registers a nested shortcut scope
(`registerSelectionShortcuts`): it only answers undo and redo while it has a
move to take back, and everything else (Select All, duplicate, the table's
record-activity undo) falls through to the enclosing table. A shortcut typed
in a field, a menu or a dialog is left alone. The history keeps 50 moves and is
cleared when the grouping column (or a server board's `queryKey`) changes.
Server boards record a move only once the server confirmed it
(`session.move` resolves `true`).

## Initials avatars

`avatar` (`true`, or `{ nameColumn, imageColumn, shape }`) shows a generated
avatar where a record has no image: up to two initials and a hue derived from
the name (`avatarInitials`, `avatarHue`, `initialsAvatar`), the same in both
editions. On an image column it replaces the image placeholder in table cells
and card properties; its name comes from `nameColumn`, else the record's
`name`, `title` or `label`, and it is labelled with that name (`role="img"`).
`kanban.avatar` and `list.avatar` add an avatar before each title: the image of
`imageColumn` when it loads, else the initials of `nameColumn` (default: the
title as shown). `gallery.avatar` replaces the placeholder of cards without an
image with large initials. Beside a shown title, avatars are decorative
(`aria-hidden`, images with empty `alt`). `shape` is `"circle"` (default) or
`"square"`. The colors are tints readable in light and dark themes, with an
outline in forced colors. Card avatar options are saved with the view's mode
settings.

### Page selection shortcuts

Ctrl/Cmd+A selects the currently displayed page in both React and Vue, respecting row selection permissions and keeping previous selections. It makes no list request. The bulk bar's explicit Select all action still selects every matching server row. Page headings and controls may retain focus; a unique visible table in the same main/dialog region, or the last active one, owns the shortcut. Text editors and other overlays retain their native shortcuts.

### External connector pickers and record IDs

React and Vue keep the Connect menu mounted while a provider picker or account popup takes focus outside it. Cancellation, success and failure release that dismissal guard; ordinary menu dismissal then works again. The shared example opens a separate Drive picker, and the connector browser suite checks selection and cancellation on desktop and phones in both editions.

New connectors use the neutral `ID` key field. Saved mappings keep their explicit key field, including the former `Yayaw ID`, so existing rows keep matching without a migration.

### Spreadsheet connector tab creation

React and Vue offer **New tab…** for connectors that provide `createChild`. They add and select the returned tab in the current workbook before preview or send. Connectors can independently offer a new workbook via `createTarget`.

### Record cells, table notice and detail suggestion

React and Vue draw a record cell for a column with `subtitleColumn` or, outside image columns, `avatar`: the avatar (the image of `imageColumn`, else initials of the value or of `nameColumn`), the value, and the subtitle column's value as a second line; records without a value there keep one line. Image columns keep `avatar` for their placeholder. `table.notice` draws one line above the records in every display mode, with its optional action and a dismiss button (`dismissible: false` removes it; a dismissed notice returns when its `id` changes). Record details offer `suggestion` above the fields (`onSuggestion` receives `apply` or `dismiss`, then the suggestion hides) and `emptyAction` in place of an empty field's mark, for every field or those listed in `fields`. Shared `utils/record-cell.test.ts`, `utils/table-notice.test.ts` and `utils/record-details.test.ts`; React `components/record-cell-notice.test.tsx`; Vue `components/record-cell-notice.test.ts`.

### Record subtitle tones, header actions, and saved view counts

React and Vue apply `subtitleTone(row)` to `subtitleColumn` in table, list,
and gallery cells, including card titles. The default is muted, with warning
and danger variants. `details.headerActions` adds a keyboard-accessible menu
beside the record title, with default or destructive items and an optional
native icon (React node or Vue component). A handler receives the current row.
Saved views take a numeric or asynchronous `count`; zero is shown and an
unavailable count leaves the tab usable. `initialViews` can attach a count
to a persisted view by ID. Count loaders run when the corresponding tab or
overflow item mounts or its loader changes. Both editions are covered by
`e2e/record-options.spec.ts`.

### Spreadsheet mapping and column values

Both editions remember the columns eligible when a connector mapping is saved.
When the view gains a visible column, the shared resolver proposes a destination
using the current schema. Existing mappings and explicitly skipped visible
columns are preserved. Legacy settings establish this baseline on the next save.
Spreadsheet pushes offer raw values (the default) or displayed values per
mapped column. Both view and selection row loaders use the shared file export
formatter for displayed values. Pull and two-way sync keep native values.
Shared connector and destination suites cover both behaviors, and
`e2e/connectors.spec.ts` covers the saved format selection in both editions.

## Record form experience

React and Vue draw record forms (the table's create and edit forms and the
standalone `RecordForm`) from the shared `utils/form-experience.ts` and
`utils/form-experience.css`: sections from `field.section` or a column's
`group`, a 6-column grid, anchors or tabs (`sectionNav`), required markers
and rule hints, an error summary that focuses fields, changed fields with
Revert, a status line with the Ctrl/⌘+Enter shortcut, a discard confirmation,
session drafts, "Create another", steps, automatic or immediate saving, locked
uncertain saves and separate saves. Fields share the choice control rule
(`control`, a list up to 7 options, a search above, segmented, cards or pills
on request, pills with the options' `iconUrl`, `hideLabel` keeping the label for
assistive technology),
date shortcuts, follow-ups, computed and read-only values (shown, not sent),
prefill after a choice, linked records and inline collection tables (totals,
uniqueness, a primary item, templates). `field.create` proposes similar
records, checks `canCreate`, creates inline or in a stacked form and offers
undo (a toast in React, an inline button in Vue).

APIs: React `RecordForm` (`onSubmit`, `onSavePatch`, `queryClient`),
`useFormSession`, `useFieldCreate`; Vue `RecordForm` (`submit`, `savePatch`),
`useFormSession`, `useFieldCreate`, `useStackedCreate`, `useFormUx`,
`createPanelKey`, `formUxLocaleKey`. Steps name sections by id or by the
title their fields declare.

Shared `tests/form-experience-suite.ts` (runners `tests/form-experience.test.ts`
and Vue `src/form-experience.test.ts`); React
`tests/record-form-experience.test.tsx` and Vue
`components/forms/record-form.test.ts` run the same scenarios;
`e2e/forms-experience.spec.ts` drives `?example=record-form` in both editions
(`&steps=1`, `&mode=edit`, `&create=denied`, `&lang=fr`).

## Field types

Each field type is declared once in `utils/field-types/registry.ts`
(copied into the Vue package by `contracts:sync`): its text in the reader's
language, its checks, its raw export and import (`12.5 EUR`, `10..20`,
`15%`, `12 kg`, `2027-03-01/2027-03-10`,
`2026-03-29T03:30:00+02:00[Europe/Paris]`, JSON for files and free keys)
and the value its filter reads. Columns and form fields take
`typeOptions` (currency fixed, per row or picked; unit per row; bounds;
accepted files and size; the host's `upload`, `library` and `infer`
hooks; template variables; list checks). React renders the kit's editors
with `FieldTypeEditor`, `FieldTypeField` and `FieldTypeInlineCell`; Vue
with `FieldTypeEditor.vue` and `FieldTypeInlinePanel.vue`, registered in
`DynamicField.vue` and `CellRenderer.vue`. Cells show `FieldTypeValue`
in both editions. Images keep their cell, link editor and import; their
form uses the kit's image editor. A field-type cell opens its panel as
the other inline editors do: the cell is the trigger (`data-inline-cell`,
`data-inline-trigger`, `aria-haspopup="dialog"`), a click, Enter, F2 or a
printable key opens the panel with the value as it is (a key never seeds a
field-type value), the arrows move between editable cells, and the pencil
(`data-inline-icon="pencil"`) only hints it on hover and focus; React no
longer draws a separate edit button. A cell panel saves with Enter
(⌘/Ctrl + Enter in multi-line editors), Done or a click outside, and stays
open while a part holds text that does not read as a value. A refused value
keeps the danger border on its focused input in both editions (Vue's shared
`aria-invalid` rule on `.yayaw-input`, `.yayaw-select` and
`.yayaw-textarea`, theme tokens only). Coverage: React
`field-type-editors.test.tsx`, Vue `field-type-editors.test.ts` (click,
F2 and typing) and `e2e/field-types.spec.ts` (keyboard path, error colour).


React and Vue record details edit each value in place when the record's edit form edits that field (pencil on hover, the field's own control, Enter saves a one-field patch, Escape cancels, a toast offers Undo; empty values read "Add…"). "Edit all" (⌘E / Ctrl+E) and "Delete…" move to the ⋯ menu; `details.keyFields` shows key fields in the header; `details.editMode: "form"` keeps the Edit button. "Edit all" keeps the record's title and follows the details' sections when the form declares none. Bulk edit lists up to 12 fields left to change with what they hold ("Several values (2)", detail in the tooltip). Column headers show no read-only lock unless `table.inlineEdit.readOnlyLock` is true; a double click on a read-only cell of a table that edits in place says the value is edited in the record; resize handles show on header hover, focus or resize. React `tests/record-presentation.test.tsx`, `tests/form-parity.test.tsx`, `tests/inline-edit-redesign.test.tsx`; Vue `components/forms/record-presentation.test.ts`, `components/forms/bulk-form.test.ts`, `components/table/inline-edit-redesign.test.ts`.
