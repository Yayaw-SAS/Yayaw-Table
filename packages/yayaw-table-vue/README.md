# YaYaw Table Vue

The Vue 3 port of YaYaw Table. It keeps the React edition's config-driven API and action contracts while using Vue reactivity and `@tanstack/vue-table`.

The current edition uses TanStack Table 9.2.4 and requires an ESM build
targeting ES2022 or newer. Vue support remains `^3.5.0`; the TanStack migration
does not widen framework compatibility.

## Included

- Eleven display modes: Table, List, Kanban, Gallery, File tree, Calendar,
  Chart, Feed, Map, Form and Gantt. Calendar, Chart and Map, like the
  Dashboard of saved views, come from optional registry items
  (`yayaw-table-vue-calendar`, `-chart`, `-map`, `-dashboard`)
- Kanban/Gallery settings, card selection, and page-size controls use Shadcn-style Reka UI primitives. Selects support keyboard navigation; the Properties menu stays open for multiple choices and restores focus on Escape. Popups inherit the table theme, including scoped CSS variables.
- Local and server-side sorting, filtering, pagination, grouping, and search
- URL-backed state compatible with existing YaYaw table query keys
- Saved personal/team views with localStorage fallback
- Column visibility, ordering, pinning, native drag-and-drop, and optional resizing
- Row selection, bulk edit/copy/delete/export, and custom bulk actions
- Create/edit forms, sections, Zod validation, async options, collections, and table pickers
- Inline cell editing with optimistic updates
- Text, code, JSON, image, URL, number, boolean, date, select, and multi-select cells
- Footer calculations with accessible Shadcn-style dropdown menus and CSV export. Calculation labels use the `calculations.*` translation keys and include English and French defaults.
- English/French defaults, custom translations, dark mode, responsive styling
- Vue Query caching, TypeScript declarations, Vitest coverage, and a shadcn-vue registry artifact

## Development

```bash
bun install
bun run vue:install
bun run vue:dev
bun run vue:test
bun run vue:build
```

The interactive demo runs at `http://localhost:5173`.

When migrating an existing installation from TanStack Table 8, reinstall the
registry so `src/tanstack.ts` and `@tanstack/vue-table` are updated together.
The adapter translates TanStack 9's internal `start`/`end` pinning state to the
existing `left`/`right` saved-view and URL contract, so persisted views need no
data migration.

## Package usage

```ts
import { createApp } from "vue";
import { YayawTablePlugin } from "@yayaw/table-vue";
import "@yayaw/table-vue/style.css";

createApp(App).use(YayawTablePlugin).mount("#app");
```

Or import the component directly:

```vue
<script setup lang="ts">
import { DataTable, defineTableConfig } from "@yayaw/table-vue";
import "@yayaw/table-vue/style.css";

const config = defineTableConfig({
  id: "products",
  columns: {
    definitions: [
      { id: "name", header: "Name", type: "text", inlineEdit: true },
      { id: "price", header: "Price", type: "number" },
      { id: "status", header: "Status", type: "select" },
    ],
    order: ["select", "name", "price", "status", "actions"],
    visible: ["name", "price", "status"],
    mandatory: ["name"],
  },
  table: {
    displayModes: ["table", "kanban", "gallery"],
    kanban: { groupBy: "status", titleColumn: "name" },
    gallery: { titleColumn: "name" },
    enableColumnResizing: true,
  },
  translations: { namespace: "products", keys: { title: "Products" } },
});
</script>

<template>
  <DataTable table-type="products" :config="config" :data="products" />
</template>
```

## Server actions

### Toolbar shortcuts

Set `table.actionsAsIcons: true` to render toolbar and bulk actions as icons.
Set `table.createLabel` to name the create button; it stays labelled among
icon actions and folds to its icon in the compact toolbar. Tables with two
display modes or more show them as a segmented control beside the filter
chips (`table.displayModeSwitch: false` hides it).
Set `table.showClearFilters: true` to add a **Clear filters** button to
View settings › Filters (off by default; `showResetFilters` remains a
compatible alias). It clears search, column and advanced filters, and returns
to the first page. Sorting, grouping, column visibility/order/pinning, display
mode, page size, and the selected saved view are preserved. The separate
**Reset view** command in the view menu restores the saved view, or the
initial configuration for a temporary view. Both work with or without URL
synchronization.

The button uses the `clearFilters` translation key and Reset view uses
`views.reset` (English and French defaults are included).

### Empty states

Table, Kanban, and Gallery compose the Shadcn Vue Empty parts with the registry's standalone CSS tokens. Filtered empty results offer **Clear filters** independently of toolbar visibility and `showClearFilters`. The action clears search, column filters, and advanced filters and returns to page one while preserving presentation and the selected view. It does not save or overwrite a view.

The default copy uses `noResults`, `noResultsDescription`, `noDataAvailable`, and `clearFilters` (English/French defaults included). Inactive advanced filters do not activate the reset action. `table.emptyState.title` and `description` still override the copy, and `show: false` hides the complete state in every display mode. Loading and failed requests do not display an empty result.

### Catalogue-owned controls

Declare UI choices in `defineTableConfig`, not in a page-specific toolbar:

```ts
const config = defineTableConfig({
  // Keep each table's own id, columns, translations and form references.
  ...productCatalogue,
  table: {
    ...productCatalogue.table,
    actionsAsIcons: true,
    enableColumnDnd: true,
    enableColumnDragDropByDefault: false,
    enableColumnPinning: true,
    enableAdvancedFilters: false,
    syncUrl: false,
    searchDebounceMs: 250,
  },
  toolbarActions: [{ id: "refresh", label: "Refresh", onClick: ({ refresh }) => refresh() }],
});
```

The native column menu derives sorting, filtering, visibility and pinning actions from the
table/column capabilities. `enableColumnDnd` gates column reordering and its UI,
while `enableColumnDragDropByDefault` defines the initial user preference. Users
can change that preference from a column menu or Properties, and it is persisted
per table. Set `enablePinning: false` on a column to remove its
pin controls. Mandatory columns cannot be hidden; selection stays locked left
and actions locked right. Sorting remains available from the keyboard-accessible
header label. Menus provide keyboard navigation, Escape dismissal and focus return.

Set `enableColumnResizing: true` on the table to expose resize handles. Pointer
and touch dragging resize continuously; focused handles accept Left/Right Arrow,
Home, and End. A double-click on the handle, or "Reset width" in the column
menu (shown once the column was resized), restores the configured width. Set
`enableResizing: false` on an individual column to keep it fixed. Widths are
stored in saved views and shareable URLs.

`toolbarActions` accepts a static array or a function of the live action context,
matching React. The context includes selected IDs/rows, counts, permissions,
layout mode, export state, table metadata, actions, refresh, and selection reset.
Use `toolbarActionsPlacement` with `before-create`, `between-create-export`,
or `after-export`. The earlier `handler` callback remains accepted as an
alias for `onClick`.

Catalogue translation keys apply automatically. Explicit component props override
catalogue defaults; `toolbarActions: []` deliberately suppresses configured custom
actions. Server search debounce affects search only; filters, sort, pagination and
explicit refresh remain immediate, and pending searches are cancelled on unmount.

### Saved views

Select a saved view and press the star to use it on arrival. The favorite is personal, can reference a shared or system view, and does not change anyone else's default. It persists in the browser unless both `actions.views.getFavorite` and `setFavorite` are supplied. See [favorite persistence and organization sharing](../../docs/SAVED-VIEWS.md) for server integration and access-control responsibilities.

With `table.enableViews`, the toolbar shows the current view in a keyboard-accessible menu. The save icon updates a modified, editable view; the plus icon opens a dialog to save a new view. The menu also offers the catalogue's default view, saved views, and deletion of the active editable view. `allowViewSave: false` hides write actions; `allowViewSharing` enables sharing in the dialog. System views can be selected and copied but cannot be updated or deleted.

`actions.views` can provide `list`, `create`, `update`, and `delete` individually, with local storage as the fallback for omitted handlers. Every action receives `tableId` and `tableType`; update/delete also receive the view ID. English and French labels are included. Existing flat Vue translation keys and corresponding React `views.*` keys are accepted, with explicit React keys taking precedence.

An incoming URL with table options keeps those options, including unsaved changes to a referenced view. A URL containing only `view=<id>` restores that view. Without URL state, `initialActiveViewId` takes precedence over the favorite, followed by an `isDefault` view. With URL synchronization disabled, unrelated URL parameters are ignored. Default/partial views restore catalogue defaults rather than inheriting the previous view's display options. Empty grouping is saved explicitly, so configuring Kanban lanes does not group the table after saving or reloading a view. Pending loads and writes do not discard newer table edits; failed writes preserve the draft and expose a retryable error.

### List and mutation handlers

The same `getTableActions(tableType)` pattern is supported. Actions may be regular API-client functions, Nuxt server functions, or RPC calls.
The `list` action receives a one-based `page` value, matching the React edition; URL pagination remains zero-based internally.

```ts
const getTableActions = () => ({
  list: async ({ page, pageSize, search, filters, advancedFilters, sorting }) => {
    const result = await $fetch("/api/products", {
      query: { page, pageSize, search, filters, advancedFilters, sorting },
    });
    return { data: result.rows, meta: { totalCount: result.total, pageCount: result.pages } };
  },
  create: (data) => $fetch("/api/products", { method: "POST", body: data }),
  update: (id, data) => $fetch(`/api/products/${id}`, { method: "PATCH", body: data }),
  delete: (id) => $fetch(`/api/products/${id}`, { method: "DELETE" }),
});
```

`DataTable` creates a local Vue Query client by default. Pass `:query-client="queryClient"` to share the application's cache. A starting page that client holds fresh (its `staleTime`, 0 by default) shows without a request; see [Server rendering](#server-rendering).

## Bulk actions

With `getFormConfig` and `actions.bulkUpdate`, bulk editing automatically opens the table's existing catalogue form. No `onBulkEdit` callback or separate application form is required. Each table keeps its own columns, form configuration, and action provider; the library only shares the rendering engine.

```ts
const getFormConfig = () => defineFormConfig({
  id: "products",
  fields: [
    { name: "name", label: "Name", type: "text", required: true },
    { name: "price", label: "Price", type: "number", min: 0 },
    { name: "active", label: "Active", type: "switch" },
    { name: "sku", label: "SKU", type: "text", bulkEdit: false },
  ],
});
const getTableActions = () => ({
  update: (id, patch) => api.updateProduct(id, patch),
  bulkUpdate: (ids, patch) => api.updateProducts(ids, patch),
});
```

The editor initializes common values and asks users to check each field they want to apply. Unchecked fields are omitted, while explicitly checked `false`, `0`, empty strings, empty arrays, and `null` remain valid patch values when permitted by the field's validation. Required rules and field-level Zod schemas apply only to checked fields. Hidden and disabled predicates are checked against every target row, including explicitly changed dependencies. Set `field.bulkEdit: false` for unique or unsafe fields; IDs and timestamps are excluded automatically.

The single-row `loadInitialValues` callback and full-row `schema` are not run for bulk edits. Include the data needed by conditional fields in the selected records. `transform` receives only the selected field patch and `context.bulkEdit` (`ids`, `rows`, and `fields`); it must preserve patch semantics instead of reconstructing an entire row. Validate authorization, uniqueness, and cross-field business rules on the server as usual. Selections resolving to different `resolveEditFormType` values cannot share one generated bulk editor.

Target IDs are captured when the editor opens. A failed update keeps the draft and selection. For partial success, return the complete subset of failed targets:

```ts
return { success: false, failedIds: ["product-2"], error: "One product could not be updated." };
```

Successful targets are refreshed and removed from the selection, and retry only submits the remaining IDs. If completion is unknown, omit `failedIds` so no target is silently treated as successful. New selections are never included in an already-open operation.

Without a catalogue provider, the legacy JSON editor remains the default. Set `form.bulkEditMode: "catalogue"` to generate fields from columns, or `form.bulkEditMode: "json"` to explicitly retain the JSON workflow. `onBulkEdit` still takes precedence when the application intentionally owns editing. The other callbacks (`onBulkCopy`, `onBulkDelete`, `onBulkExport`) retain their existing contracts.

Callbacks and custom bulk actions can return a result that controls feedback, selection, and menu state independently:

```ts
return {
  success: true,
  message: "Products archived",
  clearSelection: true,
  closeMenu: true,
};
```

Returning `void` leaves follow-up behavior to the application. Failed results preserve the selection by default. When individual fallback deletions partly fail, the table refreshes the successful mutations and retains only the failed IDs for retry.

## Table picker form fields

Use `tablePicker` when a relation needs the native table experience instead of a
finite select. The field renders its own catalogue, server search, filters,
sorting, pagination, saved views, and row selection inside the generated form.
No custom component or form renderer is required.

```ts
const mediaPicker = defineTableConfig({
  id: "media-picker",
  columns: {
    definitions: [
      { id: "name", header: "Name", type: "text" },
      { id: "type", header: "Type", type: "select", options: mediaTypes },
      { id: "country", header: "Country", type: "select", options: countries },
    ],
    mandatory: ["name"],
    order: ["select", "name", "type", "country"],
    visible: ["name", "type", "country"],
  },
  table: { showToolbarHeader: false },
  translations: { namespace: "mediaPicker", keys: { title: "Media" } },
});

const form = defineFormConfig({
  id: "collection",
  fields: [
    { name: "name", label: "Name", type: "text", required: true },
    createTablePickerField({
      name: "mediaIds",
      label: "Media",
      required: true,
      tablePicker: {
        tableType: "media-picker",
        config: mediaPicker,
        actions: { list: listMedia },
        getRowId: (row) => String(row.id),
        parseValue: Number,
      },
    }),
  ],
});
```

Selection is controlled by the form value and survives search, filter, sort,
group, and pagination changes. `parseValue` preserves typed relation IDs;
without it, selected values are strings. Set `multiple: false` for a scalar
field, `selectOnRowClick: false` to require the checkbox, or `maxHeight` to
change the scrolling body limit. The nested table does not synchronize with the
page URL unless `syncUrl: true` is explicit. Mutating table actions and exports
are suppressed in picker mode; `list`, `aggregate`, and `views` remain available.
Use `optionDependencies` on the field when changes to other form values should
recreate a context-derived picker catalogue.

## Locked utility columns

The selection column stays visible at the far left and row actions stay visible at the far right whenever those features are enabled. Neither utility column can be moved or unpinned, including through URL state or saved views. Mandatory data columns cannot be hidden. Data columns remain independently reorderable and pinnable, and calculation footers follow the same pinned order as the header and body.

## Nuxt

The component is SSR-safe: browser APIs (URL, localStorage, layout) are read only after mount, and the server sends no request it does not await. Register it in a plugin when the table should be globally available:

```ts
// plugins/yayaw-table.ts
import { YayawTablePlugin } from "@yayaw/table-vue";
import "@yayaw/table-vue/style.css";

export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.vueApp.use(YayawTablePlugin);
});
```

### Server rendering

Without `server-prefetch`, the server renders the table's loading state and the browser loads the first page. With it, the table loads its first page during the server rendering (`onServerPrefetch`), in the state it starts from, renders the rows in the HTML and hydrates without loading them again:

1. **One `QueryClient` per request**, passed as `:query-client`, dehydrated into the Nuxt payload and hydrated before the app mounts. Give it a `staleTime`: the browser reuses the page while it is fresh, then loads it again as usual (with the default `staleTime: 0` it loads it again at once).
2. **The starting state on the server**: the default view, or `initial-view` (`{ id?, config, pageIndex? }`) with `table.syncUrl: false`, e.g. the user's favorite view or default filters. With URL sync on, the server renders the state without the URL; a link's state applies on mount.
3. **Saved views the host already loaded**: `initial-views`, `initial-favorite-view-id` and `initial-views-loaded`. The view manager then starts loaded, with the favorite, and asks neither `views.list` nor `views.getFavorite` on mount.
4. **`table.timeZone`** (an IANA zone) so the server formats dates in the viewer's zone, not its own.

Tag catalogs load with the rows. Footer calculations, facet counts, folders, server boards and the display modes from renderers (Feed, Calendar, Chart, Map, File tree, Form) load in the browser; the column drag preference and the browser-kept view order are read on mount. With automatic page size, the server renders `defaultPageSize` (or the view's); once measured, a smaller first page keeps its first rows without a request, a larger one loads.

```ts
// plugins/vue-query.ts: one client per request, serialized in the payload
import type { DehydratedState } from "@tanstack/vue-query";
import { dehydrate, hydrate, QueryClient, VueQueryPlugin } from "@tanstack/vue-query";

export default defineNuxtPlugin((nuxtApp) => {
  const state = useState<DehydratedState | null>("vue-query");
  const queryClient = new QueryClient({
    defaultOptions: { queries: { staleTime: 30_000 } },
  });
  nuxtApp.vueApp.use(VueQueryPlugin, { queryClient });
  if (import.meta.server) {
    nuxtApp.hooks.hook("app:rendered", () => {
      state.value = dehydrate(queryClient);
    });
  }
  if (import.meta.client) {
    nuxtApp.hooks.hook("app:created", () => {
      hydrate(queryClient, state.value);
    });
  }
});
```

```vue
<script setup lang="ts">
import { useQueryClient } from "@tanstack/vue-query";

const queryClient = useQueryClient();
// The host's own endpoints: the user's views and favorite, on the server.
const { data: views } = await useAsyncData("orders-views", () =>
  $fetch("/api/orders/views")
);
// The arrival order: the favorite, an `isDefault` view, else default filters.
const arrival = computed(
  () =>
    views.value?.data.find((view) => view.id === views.value?.favoriteId) ??
    views.value?.data.find((view) => view.isDefault)
);
const initialView = computed(() =>
  arrival.value
    ? { id: arrival.value.id, config: arrival.value.config }
    : { config: { columnFilters: [{ id: "owner", value: ["me"] }] } }
);
</script>

<template>
  <YayawDataTable
    table-type="orders"
    :get-table-config="getTableConfig"
    :get-table-actions="getTableActions"
    :query-client="queryClient"
    server-prefetch
    :initial-view="initialView"
    :initial-views="views?.data ?? []"
    :initial-active-view-id="arrival?.id"
    :initial-favorite-view-id="views?.favoriteId ?? null"
    initial-views-loaded
  />
</template>
```

The catalogue sets `table: { syncUrl: false, timeZone: "Europe/Paris" }`. The `list` action runs on the server too: give it the request's credentials (`useRequestFetch()`), and keep each request's `QueryClient` to that request.

## Registry

Build the standalone shadcn-vue registry item:

```bash
bun run --cwd packages/yayaw-table-vue registry:build
```

The result is written to `packages/yayaw-table-vue/public/r/yayaw-table-vue.json` and can be installed with:

```bash
pnpm dlx shadcn-vue@latest add https://table.yayaw.app/r/yayaw-table-vue.json
```

## React-to-Vue mapping

| React edition | Vue edition |
| --- | --- |
| `@tanstack/react-table` | `@tanstack/vue-table` |
| React Query | Vue Query |
| React hooks/Jotai | refs, computed values, provide/inject |
| Nuqs | SSR-safe URL state composable |
| React components/ReactNode | Vue SFCs, components, and VNode renderers |
| dnd-kit | native pointer drag plus keyboard column and Kanban move controls |
| Next Server Actions | async action contract, compatible with Nuxt server APIs |

The public configuration and action vocabulary intentionally stays close to the React edition so applications can share backend contracts and most serializable table definitions.

### Table density

The rows icon on the right of the toolbar offers seven sizes. Tooltips appear on hover and keyboard focus and use the same translated labels as other table controls.

| Size | `table.density` | Row height before borders | Text / line height | Tailwind height |
| --- | --- | --- | --- | --- |
| 2XS | `extra-extra-small` | 20px | 10px / 14px | `h-5` |
| XS | `extra-small` | 24px | 11px / 16px | `h-6` |
| S | `small` | 32px | 12px / 16px | `h-8` |
| M | `medium` | 40px | 14px / 20px | `h-10` |
| L | `large` | 48px | 14px / 20px | `h-12` |
| XL | `extra-large` | 60px | 16px / 24px | `h-15` |
| 2XL | `extra-extra-large` | 72px | 18px / 28px | `h-18` |

M remains the default and is unchanged. Text size steps with density: compact (2XS to S), standard (M and L), and comfortable (XL and 2XL). Padding, built-in controls, thumbnails, cell text, headers, group headings, and list lines use the same shared metrics; taller content can still expand a row. Vue uses the same shared factors without requiring Tailwind in the host application.

The selection stays with the table across display-mode changes and does not modify the configured default, URL state, or saved views. The density icon is hidden in Kanban and Gallery.

## Application notifications

Mount one Shadcn Sonner `Toaster` at the application root, or import `Toaster` and `vue-sonner/style.css` from `vue-sonner`. Table operation feedback uses that shared outlet, including view creation, CRUD, export and bulk-action results. Do not add a toaster to every table. Field validation and retryable form errors stay next to their controls. When upgrading an older Vue integration that relied on inline status blocks, install `vue-sonner@^2.0.9` and add the root outlet. React continues to use the host's `sonner` outlet.
