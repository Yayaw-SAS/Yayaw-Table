# Configuration

Types: React `components/ui/yayaw-table/config/helpers.ts` (with the defaults
in `components/ui/yayaw-table/config/defaults.ts`), Vue
`components/ui/yayaw-table-vue/types.ts` and `components/ui/yayaw-table-vue/config.ts`.

## Shape

```ts
const config = defineTableConfig({
  id: "projects",                       // catalogue id; tableType usually matches it
  columns: {
    definitions: [/* ColumnDefinition */],
    order: ["select", "name", "status", "actions"], // starting order; unlisted columns follow, select/actions stay first/last
    visible: ["name", "status"],        // the rest start hidden
    mandatory: ["name"],                // cannot be hidden
    sort: [{ id: "name", desc: false }], // the sort the table starts from and resets to
  },
  table: { /* flags, displayModes, one object per mode (table.kanban, table.chart…) */ },
  translations: { namespace: "projects", keys: { title: "Projects", description: "…" } },
  form: { createFormType: "project", editFormType: "project" }, // catalogue forms, see forms.md
  presentation: { desktop: "drawer", mobile: "drawer" },          // record view, create, edit, bulk edit
  toolbarActions: [/* { id, label, icon?, onClick(context) } */],
});
```

`defineTableConfig()` merges `table` over the defaults and the optional
`table.layoutPreset` (`"admin"`, `"catalog"`, `"preview"`: page sizes, density,
icon actions). A table is rendered by `tableType`; `tableId` (default: the
`tableType`) names the instance in URL keys, caches, selection and saved
views, so two tables of the same type on one page need different `tableId`s
or an `instanceId`.

## Columns

| Field | Purpose |
| --- | --- |
| `id`, `header`, `type` | Identity, label, type (below). Vue also takes `accessorKey` or `accessorFn`. |
| `options` | `{ value, label, color? }[]` for select, tag and multi-select columns; values keep their primitive type. |
| `displayVariant: "tag"`, `coloredTags`, `tagColorMap` | Tags instead of plain text; colors come from the stored value or `color`. |
| `displayVariant: "avatars"` | People in a `select`/`multiSelect` column: each value as its option's `image`, or its initials, overlapping, with the label in a tooltip; past four, three and "+N" with the other names. |
| `tags` | `true` or `{ create?, manage?, bulk? }`: a tags column whose options come from `actions.tags` (see [tag catalogs](server-contracts.md#tag-catalogs)); `bulk: "patch"` sends `{ add, remove }` to `bulkUpdate`. In `table.facets`, it lists the catalog's names. |
| `numberFormat`, `dateDisplayPreset`, `dateFormat`, `timeZone`, `hour12` | Formats, see below. |
| `withTime` | On a `date` column: values are instants (ISO 8601 strings). Cells default to the `dateTime` preset, forms and inline edits show a date and time input in the column's `timeZone`, and they save an ISO instant in UTC. Filters still compare whole days, in that zone. |
| `inlineEdit` | `true` or `{ enabled, editor, debounceMs, options, readonly }`; editing is opt-in per column or with `table.inlineEdit.enabled`. |
| `enableSorting`, `enableFiltering`, `enableGrouping`, `enablePinning`, `enableResizing`, `enableCalculation`, `defaultCalculation`, `lockCalculation` | Per-column capabilities and the default footer calculation; `lockCalculation: true` freezes it (no menu even in "Edit calculations", and nothing shown without a `defaultCalculation`). Viewers change calculations only with the View settings switch "Edit calculations" (off on each visit, not saved); off, the footer shows calculations as plain text and no "Calculate" button. |
| `enableExport` | `false` keeps the column in the table: never in the Export screen's lists, `actions.exportFile` requests, the bulk CSV, Connect destinations' `columns` or connector mappings. |
| `size`, `minSize`, `maxSize` | Widths in pixels. |
| `cellRenderer(value, row)` | Custom cell (React node, Vue VNode). |
| `cellActions` | `{ id, label, icon?, href?(row), onClick?(row, value), count?(row), visible?(row), disabled?(row), reveal? }[]`: controls after the value, sized by the density in every view. `href` opens a new tab; `count` shows a number (hidden at 0); `reveal: "hover"` shows it on hover or focus (always on touch screens). Icons are React nodes or Vue components. Prefer them to buttons drawn in a `cellRenderer`. |
| `copyable` | Adds a copy action (revealed on hover) that writes the cell's value. |
| `tagItem(value, row)` | Tag columns: `{ label?, tone?, icon?, title? }` per tag, from the row's data. `tone` is `neutral`, `success`, `warning`, `danger` or `info` (theme colors: `--yayaw-success`, `--yayaw-warning`, `--yayaw-danger` else `--destructive`, `--yayaw-info` else `--primary`; shown even with `coloredTags: false`); values may be records. |
| `onTagClick(value, row)` | Tag columns: each tag becomes a button; its clicks never reach the row, inline editing or drag. |
| `filterRenderer({ value, onChange })` | Custom control inside the column filter menu; writes the normal filter state. |
| `urlDisplayMode` | `icon`, `domain`, `full` or `row-link` (the row opens the link). |
| `typeKey` | With `type: "dynamicType"`, the row field holding each row's type. |

Column types drive the generated form field, the inline editor and the filter
family (`TABLE_DATA_TYPES` in `table-contracts.ts`):

<!-- skill-check: column-types -->
| Type | Form field / inline editor | Filter family |
| --- | --- | --- |
| `text`, `string` | text / text | text |
| `code` | textarea / textarea | text |
| `number` | number / number | number |
| `boolean` | switch / boolean toggle | select (true, false) |
| `date` | date picker / date (`YYYY-MM-DD` writes) | date |
| `url` | url / url | text |
| `image` | image (link, preview, upload with `typeOptions.upload`) / url | text |
| `json` | JSON editor / JSON | text |
| `select`, `tag` | select / select | select |
| `multiSelect` | multi-select / multi-select | multi-select |
| `location` | place editor (address search with `actions.geocode`) / place | location (`withinDistance`, `withinBounds`) |
| `dynamicType` | resolved per row from `typeKey` | text |
| `custom` | needs a catalogue form field | text or `filterRenderer` |
| `actions` | none (row actions column) | none |
| `money` | amount + currency (fixed, per row, `currencyColumn` or `currencies`) | number |
| `range` | `{ min, max }`, min ≤ max | number |
| `priceOrPercent` | `{ kind: "amount" \| "percent", value }` with a toggle | number |
| `measure` | number + unit (`unit: (row) => …`, `unitColumn`, `units`) | number |
| `time` | `HH:mm` | text |
| `dateRange` | `{ start, end }` days, one calendar, end ≥ start | date |
| `zonedDateTime` | `{ at, timeZone }`, missing and repeated local times handled | date |
| `timeZone` | searchable IANA zone list | text |
| `color` | theme swatches (`typeOptions.swatches`) + `#rrggbb` | text |
| `file` | drop / pick, `accept`, `maxSize`, `upload`, `library` hooks | text |
| `richText` | light editor, sanitized HTML or Markdown (`format`) | text |
| `templateText` | text with `{{variables}}` declared in `typeOptions.variables`, preview | text |
| `pastedList` | pasted lines, duplicates removed, counter, `itemPattern` | text |
| `keyValue` | free keys → typed values (`kinds`, `keys`) | text |

Field types take their options in `typeOptions` on the column or the form
field (`utils/field-types/registry.ts`). `select` and `multiSelect` with
`typeOptions.ordered`, `typeOptions.primary` or options carrying `flag`,
`avatar` or `description` use the `choices` editor; a `url` with
`typeOptions.infer` fills other fields from the link.

`location` values are `{ lat, lng, label?, address? }`; the table also reads
`latitude`/`longitude`, `lon`, GeoJSON points and "lat, lng" text.

## Value formats

A format is a column setting and applies everywhere the value is shown: table
cells and footer totals, group headings, list, Kanban and gallery cards and
lanes, record details, the Form view, feed posts, calendar and Gantt titles,
map titles and popups, chart axes, tooltips and legends, dashboard widgets and
filters, filter chips, the file tree, the import preview, connector previews
and formatted exports; imports read numbers back with the column's
separators. Values stay raw only in server requests, connector pushes and raw
exports. Shared code: `value-format.ts`.

- `numberFormat`: a preset (`"space"`, `"dot"`, `"comma"`, `"locale"`) or
  `{ style: "decimal" | "currency" | "percent" | "compact" | "unit", currency,
  currencyDisplay, unit, unitDisplay, decimals (Vue alias decimalPlaces),
  minimumFractionDigits, maximumFractionDigits, thousandsSeparator,
  decimalSeparator, prefix, suffix, signDisplay, negative: "parentheses",
  percentBase: "fraction" | "whole", display: "bar", max, locale }`.
- Dates: `dateDisplayPreset` (`localized-short` by default, `localized-medium`,
  `localized-long`, `month-name-long`, `month-year`, `dmy-numeric`, `dmy-short`,
  `mdy-numeric`, `mdy-short`, `iso-date`, `iso`, `date`, `short`, `long`,
  `dateTime`, `time`, `relative`), or a date-fns `dateFormat` pattern.
  `table.dateDisplayPreset` sets the table default. One rule in both
  editions: the column's pattern, else its preset, else the table's preset.
- Relative date filters: a date rule's value can be a token instead of days:
  `$today`, `$yesterday`, `$tomorrow`, `$thisWeek`, `$lastWeek`, `$nextWeek`,
  `$thisMonth`, `$lastMonth`, `$nextMonth`, `$thisYear`, `$lastNDays` and
  `$nextNDays` (N from 1 to 3660, today included). `before` / `after` with
  `$today` reads "before / after today". Tokens are saved as they are in views,
  links and `table.defaultFilters`, and the filter menus show their labels.
  They resolve to days in `table.timeZone` (else the viewer's zone); weeks
  start on `table.weekStartsOn` (0 = Sunday … 6), else the locale's first day.
- `table.viewerId` (string or number) is the value of the `$viewer` token in
  any rule (`{ "columnId": "owner", "operator": "equals", "values": "$viewer" }`).
  Without it, `$viewer` reaches the server as is.
- `timeZone` (IANA) applies to presets and patterns, `hour12` to presets (a
  pattern picks `HH` or `h`); an unknown zone shows local time. Charts bucket
  dates in the x column's `timeZone`.
- Days (chart day and week buckets, date filters, Form answers) show the
  date part of the column's format. Totals (sum, average, min, max…) use the
  column's format; counts and percentages are plain localized numbers.
- `prefix`, `suffix` and separators keep their spaces (`" kg"`).
- Date-only strings (`2026-09-10`) are local calendar days in both editions;
  store and return them as such. Timestamps are instants.
- Without `numberFormat`, React shows the raw number (`1234.5`) and Vue a
  locale-grouped one (`1,234.5`): set `numberFormat` for identical output.
- Send raw values from the server. Pre-formatted strings break sorting,
  filters, aggregation, raw exports and imports.

## Table flags

Defaults in brackets. Flags only shape the interface; the server decides.

- Records: `allowCreate`, `allowEdit`, `allowDuplicate`, `allowDelete`,
  `allowBulkEdit`, `allowBulkDelete` [true], `allowInlineEdit` [true, editing
  still opt-in], `canEditRow`, `canDeleteRow`, `canDuplicateRow`,
  `canSelectRow` (row guards), `rowClickMode` [`"default"`: edit form with
  `enableRowClickEdit`, a row-link column, else the record view; also
  `"activate"`, `"edit"`, `"link"`, `"none"`].
- Toolbar and data: `showToolbar`, `showToolbarHeader` [true],
  `actionsAsIcons` [false], `createLabel` (names the create button and keeps
  it labelled among icon actions), `displayModeSwitch` [true: the segmented
  mode switch beside the filter chips, with two modes or more],
  `showClearFilters` [false; alias
  `showResetFilters`], `viewResetPlacement` ["menu": the Reset view icon
  in the View settings header; "toolbar" puts it beside the settings button],
  `filterBarColumns` and `showFilterBar` [false],
  `export`, `bulkExport` [true], `exportFormats`, `exportCsvSeparator`
  [`","`; `";"` for French Excel, `"\t"`], `excelWriter` (`writeXlsx` from
  the Excel item: Excel without `actions.exportFile`), `import`, `share`,
  `connectors`, `sync`, `schedule` [true], `emptyState` (`title`,
  `description`, `show`).
- Query: `enableSorting`, `enableColumnFilters`, `enableGrouping` [true],
  `groupingScope` [`"page"`; `"all"` groups every row matching the query,
  loaded through `actions.list` without pagination], `groupingMaxRows` [2000],
  `enableAdvancedFilters` [true; the Notion-style Filter screen, chips and
  And / Or filter], `toolbarDateFilter` [none; a date column whose period
  stays in the toolbar], `searchDebounceMs` [300], `manualOrder`
  (with `actions.reorder`), `preserveSelectionOnQuery` [false],
  `selectAllMaxRows` [none; past it, Select all is disabled and asks to
  narrow the filters], `exportMaxRows` [none; past it, the Export screen
  stops and asks to narrow the filters].
- Layout: `density` [`"medium"`; `extra-extra-small`, `extra-small`,
  `small`, `large`, `extra-large`, `extra-extra-large`], `defaultPageSize` [10],
  `pageSizeOptions` [10…500], `enablePagination` [true],
  `enableAutoPageSize`, `defaultAutoPageSize` [false], `enableColumnDnd`
  [true], `enableColumnDragDropByDefault` [false], `enableColumnResizing`
  [false], `enableColumnPinning` [true], `enableCalculations` [false],
  `lockCalculations` [false] (every column's footer frozen on its
  `defaultCalculation`),
  `coloredTags` [true], `presentation` (on the config, not `table`).
- Tags: `canManageTags` [true]: "Manage tags" on tags columns when
  `actions.tags` can update, merge or remove.
- Selection: `enableRowSelection`, `enableMultiRowSelection` [true]; pass
  `getRowId` with stable record ids for server pagination;
  `bulkActionsPosition` [`"bottom"`; `"top"` pins the selection bar to the
  top of the screen], `bulkActionsTopOffset` [24 px].
- Views and URL: `enableViews` [true], `allowViewSave` [true],
  `allowViewSharing` [false], `viewTabs` [on, `{ maxVisible: 4 }`], `syncUrl`
  [true].
- Modes: `displayModes` [`["table"]`], `defaultDisplayMode`, and `kanban`,
  `gallery`, `list`, `filetree`, `calendar`, `chart`, `feed`, `map`, `form`,
  `gantt`, `planning` objects: see [display modes](display-modes.md).
- Facets: `facets` [none], see below.

## Facets

`table.facets` shows a panel of facets beside the records in every display
mode but `form` (a sheet on phones and compact toolbars, opened from the
toolbar's button, which also hides the panel on wide screens): each column's
values with their numbers of records; a click filters the table.

<!-- skill-check: table.facets -->
| Setting | Meaning |
| --- | --- |
| `table.facets.columns` | Column ids in order, or `{ id, label?, limit?, sort?: "options" \| "count" \| "label", showEmpty? }`. Select and tag columns, multi-select and tags columns, booleans (Yes, No) and the file tree's parent column (folders, with "Root"); others and `enableFiltering: false` columns are ignored. |
| `table.facets.position` | `"left"` (default) or `"right"` of the records. |
| `table.facets.defaultOpen` | Open at first on wide screens (true). |
| `table.facets.limit` | Values shown before "Show N more" (8); a search appears past it. |
| `table.facets.showCounts` | Show the numbers of records (true). |
| `table.facets.showZero` | List values no record has (false). |
| `table.facets.width` | Panel width in pixels (256, 180 to 480). |

- A click writes the rule the filter menus write, ANDed with the others:
  `isAnyOf` for selects, booleans and folders, `contains` for lists, and
  `isEmpty` alone for "No value" (folders: "Root"). It is view state: in
  `<tableId>-advancedFilters`, saved with views, listed in the filter menus.
  Tables with facets get the advanced filter menu. While the view matches
  any rule (OR), facets cannot change it and say so.
- Counts ask `actions.aggregate` for the view's query without the facet's
  own rule (so the facet keeps offering its other values), grouped by the
  column and counted as charts ask; without it, the rows `list` returns
  (2,000 at most; a notice says when counts cover fewer records). See
  [server contracts](server-contracts.md#aggregate).
- Labels: `facets.<key>` overrides (English and French built in).


## Translations

- `translations.keys.title` and `description` name the table (default
  description: "Manage your …").
- React: the `translations` prop replaces the whole dictionary and a missing
  key shows the key itself. Spread `defaultTranslations` (exported by
  `components/ui/yayaw-table/providers/table-provider.tsx`) and override; its
  built-in strings are English.
- Vue: `locale` (`"fr…"` selects French) and `translations` merge over the
  built-in English and French strings.
- Feature screens (chart, map, form, file tree, feed, import, connectors,
  schedules, dashboards, Gantt, tags) carry English and French labels and read
  overrides as `<feature>.<key>` (`chart.loading`, `connector.send`,
  `views.gantt.today`, `tags.addTags`…). A few keys differ between editions (React
  `views.calendar.*`, `views.tabs`; Vue `calendar.*`, `viewTabs`): copy key
  names from the edition's translations file.

## URL state

With `syncUrl` on, the state is in the query string, so links reproduce a
view. Keys use the prefix `<tableId>` (or `<instanceId>`):
`-q`, `-filters`, `-advancedFilters`, `-sort`, `-page` (**zero-based**, while
`list` receives `page` from 1), `-pageSize`, `-visibility`, `-order` (the
column order; rows keep the order `list` returns),
`-sizing`, `-pinning`, `-grouping`, `-display`, `-kanban`, `-kanbanGroupBy`,
`-gallery`, `-gantt`, one per generic mode (`-list`, `-filetree`, `-calendar`,
`-chart`, `-feed`, `-map`, `-form`) and, in React, `-expanded`. The active saved
view is `view` (React also writes `historyIndex`); the file tree adds
`<tableId>-folder`. Density is not a URL key.

- Precedence on arrival: explicit URL state, then `initialActiveViewId`, the
  personal favorite, the first `isDefault` view, then the configuration. A
  link with only `?view=<id>` opens that saved view with its settings. A view
  named by the link or by `initialActiveViewId` does not wait for
  `getFavorite`; the URL is read once on mount, so a write the table makes
  itself right after arrival never cancels it (React writes `-order` only
  once the user moves a column). The
  starting sort is the URL's, then the view's, then `columns.sort`; with none,
  no sort is sent and the order `list` returns is kept. The starting column
  order is the URL's, then the view's, then `columns.order`.
- The page: a link keeps the page it names, on arrival and on back and
  forward. A search, filter or sort changed in the table starts on the first
  page (repeating the current query keeps the page), as do saved views and
  resets. A page past the last one moves to the last page once `list`
  answers, so `meta.pageCount` or `meta.totalCount` must describe the whole
  result.
- Back and forward read the URL again and set only what changed: the same
  query, or another column order, loads neither the rows nor the display
  modes (File tree, Feed, Calendar, Chart, Map) again.
- Nested tables (the `tablePicker` form field) keep their state out of the
  URL unless `syncUrl: true`.
- Turn URL sync off (`table.syncUrl: false`; Vue also has a `syncUrl` prop)
  for embedded or secondary tables.

## Several tables on one page

- `instanceId` scopes an instance's URL keys (`<instanceId>-view`,
  `<instanceId>-…`); in React the instance also gets its own state store.
  Configuration, actions and saved views still come from the table type.
- `initialView: { id?, config, pageIndex? }` starts an instance whose URL sync
  is off from a saved view, before its first request (dashboard widgets and
  server-rendered hosts use it); `pageIndex` (zero-based) opens another page.
  With URL sync on, React ignores it (use `initialActiveViewId`); Vue starts
  from it when the URL carries none of the table's state.
- React instances share the app's `QueryClient`, keyed by `tableId`; Vue
  instances create their own client unless you pass `queryClient`.
- Ask a mounted table for a view: `viewRequest` (Vue `view-request`)
  `{ key, config, viewId?, replace? }`, applied once per new `key` over the
  current view (`replace` for a whole view), pushed to the history.
- The current view: React `onViewConfigChange(config)`, Vue
  `@view-config-change` (and the component's exposed `getViewConfig`), and
  `getViewConfig` in the toolbar actions' context. The config is saved-view
  settings (`canonicalViewConfig()`: sanitized, without the `select` and
  `actions` columns, keys in one order), reported on start and after each
  change, never twice for an equal view (dashboards' view editor reads it).

## Saved views

- `table.enableViews`, `allowViewSave`, `allowViewSharing` (`isGlobal`),
  `viewTabs`; `initialViews` (shown before `actions.views.list` answers) and
  `initialActiveViewId` props. With `initialViewsLoaded` (and
  `initialFavoriteViewId`), `initialViews` are the whole list: neither `list`
  nor `getFavorite` runs on mount.
- Server rendering: React shows `initialData`; Vue's `serverPrefetch` loads
  the starting page on the server into the request's `queryClient` (dehydrate
  it, give it a `staleTime`); with `syncUrl`, pass `urlSearch` (the request's
  query string) so it renders the link's state. `table.timeZone` formats every date column
  without its own zone the same on the server and in the browser.
- A view saves `displayMode`, `density`, `globalSearch`, `columnFilters`,
  `advancedFilters` (with their AND/OR join), `sorting`, `grouping`,
  `columnVisibility`, `columnOrder`, `columnSizing`, `columnPinning`,
  `pageSize`, `footerCalculationsVisible` and each mode's settings (`kanban`,
  `gallery`, `gantt`, `list`, `filetree`, `calendar`, `chart`, `feed`, `map`,
  `form`). Selection, the current page and runtime callbacks are not saved.
  Vue's older `search`, `filters` and `pinning` names are still read.
- `isSystem` views cannot be changed; `canEdit` and `canDelete` are the
  host's per-view permissions for the interface; one personal favorite per
  table opens on arrival.
- Each user orders their views: the view menu's "Move left" and "Move right"
  ("Move up" and "Move down" where it lists the views: phones, `viewTabs:
  false`) move the current view, announced to screen readers. The order
  applies to the tabs, the "…" (More views) list and the menu; system views
  and the `isDefault` view stay first and new views come last. It is kept by
  `actions.views.setOrder` and `list`'s `order`, else in `localStorage`.
- Without `actions.views`, views, the favorite and the order live in
  `localStorage` (`createLocalTableViewActions()`, the order beside it), per
  browser and not per account.
  Persistence contract: [server contracts](server-contracts.md#saved-views);
  sharing rules: [saved views](https://github.com/Yayaw-SAS/Yayaw-Table/blob/main/docs/SAVED-VIEWS.md).

## Records, selection and bulk actions

- Record view: on by default, fields derived from the columns; `details`
  (`RecordDetailsConfig`: sections, `activity`, `updatedAt`, labels) shapes it,
  `details={false}` removes it, `onOpenDetails(row)` opens your own route
  instead. Undo of an activity entry calls `onRevertActivity`.
- Creation: `onCreate(initial?)` (Vue: `@create`) opens your own create flow
  from the create button and the views' new-row clicks, instead of the
  built-in form; the button shows without `actions.create`, and
  `allowCreate: false` still hides it. See
  [record details](https://github.com/Yayaw-SAS/Yayaw-Table/blob/main/docs/RECORD-DETAILS.md).
- `presentation`: `"drawer"` (default), `"modal"`, `"inline"`, or
  `{ desktop, mobile? }` for view, create, edit and bulk edit.
- Bulk actions: `customBulkActions`, `onBulkEdit`, `onBulkDelete`,
  `onBulkCopy`, `onBulkExport` (callbacks win over the built-in behaviour),
  `rowActions` for extra row menu entries, `toolbarActions` for the toolbar.
  Tables with tags columns holding lists add "Add tags" and "Remove tags"
  (with `allowBulkEdit` and `bulkUpdate` or `update`).
- Keyboard: Shift-click ranges, Ctrl/Cmd+A (all matching rows, across pages),
  Ctrl/Cmd+D (duplicate), Ctrl/Cmd+Z (undo through record activity).

## React and Vue differences

Same names, defaults, serialized state and contracts; these differences are
framework-native or known:

| Topic | React | Vue |
| --- | --- | --- |
| Configuration | `getTableConfig(tableType)` | `config` or `getTableConfig` |
| Rows without `list` | none: write an in-memory `list` (`initialData` only hydrates) | `data` prop, filtered, sorted and paged locally |
| Providers | one `QueryClientProvider`, a nuqs adapter, a sonner `Toaster` | optional `queryClient`, a vue-sonner `Toaster` |
| Translations | replace: spread `defaultTranslations` | merged over English and French |
| Renderers | `{ View, Settings }` React components | `{ view, settings }` Vue components |
| Custom content | render props returning React nodes | render functions returning VNodes, plus slots (`#detail-<field-id>`, `form-<id>`, `#extra-fields`) |
| Icons | React nodes | Vue components |
| Events | callback props (`onRowActivate`, `onRowSelectionStateChange`, `onViewConfigChange`) | emits (`row-activate`, `row-selection-change`, `view-config-change`) |
| Bulk callbacks | receive TanStack `Row` objects | receive plain rows |
| Numbers without `numberFormat` | raw (`1234.5`) | locale-grouped (`1,234.5`) |
| Bulk Copy without `onBulkCopy` or `actions.bulkCopy` | JSON to the clipboard | hidden |
| URL | also `-expanded` and `historyIndex` | no `-expanded`, no `historyIndex` |
