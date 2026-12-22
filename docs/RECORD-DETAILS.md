# Record details

`RecordDetails` is a read-only record surface for React and Vue. Add `details`
to `DataTable` to enable the row's **View** action. A row activation also opens
the record; explicit `edit`, `link`, and `none` row-click modes keep their existing
behavior. Set `rowClickMode: "activate"` to make consultation the primary flow.

For application-owned routes or drawers, pass `onOpenDetails(row)` instead of
`details` (`:on-open-details="openRecord"` in Vue). The native View action and
row activation call the same handler, including in read-only tables. If both
are provided, the callback takes precedence and no built-in detail surface is
opened. The host controls navigation, canonical loading, and permissions;
omit the callback when consultation is not allowed. Menu selection does not
also emit row activation. Existing `edit`, `link`, and `none` row-click modes
remain unchanged.

The content supports `presentation: "drawer" | "modal" | "inline"` and an optional
CSS `width`. Inline content can live in any page, split pane, or application-owned
container. Presentation is independent of the existing edit form configuration.

## Configuration

```ts
const details: RecordDetailsConfig = {
  presentation: "drawer",
  title: row => String(row.name),
  updatedAt: row => row.updatedAt as string,
  updatedBy: row => row.updatedBy as string,
  activity: row => row.audit as DetailActivity[],
  sections: [{
    id: "overview",
    title: "Overview",
    fields: [
      { id: "name", label: "Name", type: "text" },
      { id: "budget", label: "Budget", type: "number",
        numberFormat: { style: "currency", currency: "EUR" } },
      { id: "active", label: "Active", type: "boolean" },
    ],
  }],
};
```

Omit `sections` to derive the detail fields from column definitions, including
accessors, types, and option labels. Detail sections are independent of table
column visibility. Explicit sections can include fields that are absent from the
table and can omit fields with `hidden`. A field can use `accessorKey` (including
dot paths) or `getValue`. Only displayed fields appear in before/after diffs.
Use an explicit projection for sensitive records; hiding a table column is not
an authorization policy.

The renderer supports all data-bearing table types and every built-in form type:
text/string, multiline text, number, boolean/checkbox/switch, date/date-time,
select/radio/tag/multi-select/select-with-add-new, relation/table picker, image,
URL/email/telephone, collection, files, code/JSON, dynamic values, and custom
fields. Passwords are masked. Zero, false, and missing values remain distinct.
Relation values can be objects with `label`/`name`, or IDs resolved through the
field's `options`. Fetch remote options in the host before passing the projection.
Files use `{ name, url }` objects. Collections preserve every item's data.

Vue supports `#detail-<field-id>="{ row, value, field }"` slots, including when
using `DataTable`. React supports `details.renderField(field, value, row)` and
the standalone `renderField` prop; return `undefined` to use the standard
renderer (see host-defined fields below). Pass `locale` and optional
`details.labels` to localize the surface; English and French labels are included.

### Two columns

Give a section `column: "aside"` to put it in a second, narrower column. Fields,
related and custom sections all accept it. The columns show side by side when the
record itself is at least 896px wide, whatever the window; in a narrower page or
drawer, the aside sections follow the others in one column.

```ts
sections: [
  { id: "overview", title: "Overview", fields: overview },
  { id: "media", title: "Media", column: "aside", fields: media },
]
```

### Values without a label, and a button under a section

`hideLabel: true` on a field gives its value the whole row, for an image or a list
under a section title that already names it. The label stays for assistive
technology, and the value still edits in place.

A fields or custom section can carry a button of the host under its content. It shows
when `onSectionAction` handles it.

```ts
const details = {
  sections: [
    { id: "visuals", title: "Visuals", fields: [{ id: "image", label: "Image", hideLabel: true }] },
    { id: "contact", title: "Contact details", fields: channels,
      action: { action: "add-channel", label: "Add a channel" } },
  ],
  onSectionAction: ({ action, section, row }) => openChannelForm(row),
} satisfies RecordDetailsConfig;
```

## Actions and presentation

```tsx
<DataTable {...tableProps} details={details} onRevertActivity={revertActivity} />

// Standalone React: mount with a stable record key.
<RecordDetails key={row.id} row={row} config={{ ...details, presentation: "inline" }}
  onClose={close} onEdit={openEditor} onDelete={deleteRecord}
  onDeleted={refreshList} onRevertActivity={revertActivity} onReverted={reloadRecord} />
```

```vue
<DataTable :details="details" :on-revert-activity="revertActivity" v-bind="tableProps" />

<!-- Standalone Vue uses the same configuration and keeps edit orchestration in the host. -->
<RecordDetails :key="row.id" :row="row" :config="details"
  :can-edit="canEdit" :can-delete="canDelete" :on-delete="deleteRecord"
  :on-revert-activity="revertActivity" @close="close" @edit="openEditor"
  @deleted="refreshList" @reverted="reloadRecord" />
```

In a table, "Edit all" opens the existing catalogue form. Editing and Delete require the
corresponding action handler and table/row permissions. Delete opens an accessible
confirmation modal naming the record, initially focuses Cancel, prevents duplicate
requests, and keeps errors visible for retry. It closes the record only after a
successful mutation. List refresh failures must not repeat an acknowledged delete.

## Editing in place

In a table, record details are also the edit surface. Each value the record's edit
form edits (present, not read only, computed, disabled or hidden) shows a pencil on
hover; a click opens that field's own form control where the value was. Enter saves
the field alone (a patch through `actions.update`, with what its control or `afterChange` set beside it), Escape cancels without
closing the record, and a toast "{field} saved" offers Undo. Empty values read
"Add…". Other values stay read only.

"Edit all" (⌘E on macOS, Ctrl+E elsewhere) and "Delete…" sit in the ⋯ menu. "Edit
all" opens the whole form in the same surface, under the record's title; a form
without its own `sections` or `blocks` follows the details' sections.

```ts
const details = {
  // Shown in the header, edited there, and not repeated in the body.
  keyFields: ["status", "owner"],
  // "form" keeps the former Edit button and no in-place editing.
  editMode: "field",
  // Leaves out "Edit all" and ⌘E when every value can change in place.
  editAll: false,
} satisfies RecordDetailsConfig;
```

### Outside a table

A record page or a card edits the same way with the record's own form: give
`RecordDetails` a `form` (a `FormConfig`, or a function of the form context) and a
callback that saves some of its values. It answers as table actions do, so
`{ success: false, error }` keeps the editor open with its message.

```tsx
<RecordDetails row={row} config={details} onClose={close}
  form={contactForm} onSavePatch={(patch, row) => updateContact(row.id, patch)}
  onSaved={(patch) => setRow((current) => ({ ...current, ...patch }))} />
```

```vue
<RecordDetails :row="row" :config="details" can-edit @close="close"
  :form="contactForm" :save-patch="(patch, row) => updateContact(row.id, patch)"
  @saved="(patch) => (row = { ...row, ...patch })">
  <template #detail-company="{ row }"><a :href="row.companyUrl">{{ row.company }}</a></template>
</RecordDetails>
```

The values the form edits show the pencil. One saves alone, with the values its own
control set beside it and those its `afterChange` prefills, and "Edit all" opens the
whole form in the same surface. `onSaved` (`@saved` in Vue) receives the saved values,
then the former ones after an undo: give the record its new `row` there. A value the
host renders keeps its rendering, and its links stay clickable. To open the record
read only, leave out `onSavePatch` in React, or `can-edit` in Vue.

### In a page that already has a title

With an inline presentation, `header: "page"` leaves the title, the description and
the close button to the page. The key fields sit side by side above the sections, and
the ⋯ menu on the line of the tabs. Pass `actionsTarget` to draw the actions in an
element of the page instead, such as its header (`null` until that element exists).
⌘E / Ctrl+E then also works from that element or when nothing has the focus. A drawer
or a modal always shows its own title.

```tsx
const [actions, setActions] = useState<HTMLElement | null>(null);

<header><h1>{row.name}</h1><div ref={setActions} /></header>
<RecordDetails actionsTarget={actions}
  config={{ ...details, presentation: "inline", header: "page" }} {...props} />
```

```vue
<header><h1>{{ row.name }}</h1><div ref="actions" /></header>
<RecordDetails :actions-target="actions"
  :config="{ ...details, presentation: 'inline', header: 'page' }" v-bind="props" />
```

When the page also shows the history, `activityTab: false` leaves out the Activity
tab, and with it the tabs.

React hosts with their own control can still pass `fieldEditor(field, done)` (call
`done(saved)` when it ends) and `canEditField(field)`.

## Typed delete confirmation

A deletion can require typing a value before Delete enables. Set it once on the
table (serializable) for the row action, bulk delete and the record view, or on
`details` for the record view only:

```json
{
  "table": {
    "deleteConfirmation": { "type": "typed", "match": "column", "column": "reference" }
  }
}
```

| Option | Default | Meaning |
| --- | --- | --- |
| `type` | — | `"typed"` turns the typed confirmation on. |
| `match` | `"title"` | A record asks for its title (`details.title`, else `name`, `title`, `id`), a `"column"` value or the `"text"` word. |
| `column` | — | Column or dot path for `match: "column"`. A record without the value asks for the word. |
| `text` | `"DELETE"` / `"SUPPRIMER"` | The word for `match: "text"` and `bulkMatch: "text"`. |
| `bulkMatch` | `"count"` | Bulk delete asks for the number of selected records, or `"text"`. |
| `caseSensitive` | `false` | Surrounding spaces are always ignored. |

The field is labelled with the value to type and focused when the dialog opens.
A non-empty mismatch is announced with an error, and Enter confirms once the
value matches. Labels: `details.labels.typeToConfirm` (with `{value}`),
`confirmationMismatch` and `deleteKeyword`. The confirmation guards against
mistakes only; the server still authorizes deletions.

## Related lists

A related section lists records of another source linked to this one, such as
the people of a company or the deals of a person:

```json
{
  "kind": "related",
  "id": "people",
  "title": "People",
  "source": "people",
  "foreignKey": "companyId",
  "localKey": "id",
  "columns": [
    { "id": "name", "label": "Name" },
    { "id": "email", "label": "Email", "type": "email" }
  ],
  "sort": { "id": "name" },
  "limit": 10,
  "empty": "No people yet.",
  "open": { "action": "open-person" },
  "add": { "action": "add-person", "label": "Add person" }
}
```

The table does not know the backend. Pass static `rows` in the section (filtered
by `foreignKey`, which may hold a value or a list of values, against this
record's `localKey`), or give `details.loadRelated(section, row, { value, sort, limit })`.
Records load once the section is open and visible; `collapsed: true` waits until
the user opens it. Loaded records are sorted and limited again, with a count of
the rest. Loading, empty, error and Retry states are built in. "Open" (per row)
and "Add" (in the header) appear with `details.onRelatedAction`, which receives
`{ action, kind, section, row, related? }`; the host navigates or opens its own
form. When `sections` only lists related or custom sections, the fields derived
from the columns stay first.

## Host-defined fields and sections

`details.renderField(field, value, row)` (React) renders any field; return
`undefined` for the standard renderer. Fields can read JSON columns through dot
paths (`{ "id": "customFields.industry", "label": "Industry", "type": "custom" }`).
A `{ "kind": "custom", "id": "custom-fields", "title": "Custom fields", "data": { "column": "customFields" } }`
section is rendered by `details.renderSection(section, row)`; returning nothing
hides it. Standalone `RecordDetails` also accepts `renderField` and
`renderSection` props, which take precedence. Type the configuration as
`RecordDetailsConfig<ReactNode>` for typed render hooks.

Vue uses slots, also through `DataTable`: `#detail-<field-id>`, the catch-all
`#detail-field="{ row, value, field }"` (render nothing to keep the standard
value) and `#record-section-<section-id>` or `#record-section="{ row, section }"`.

## Append-only activity and undo

Activity belongs to the host application. Supply full, authorized, up-to-date audit
data; the component does not infer authors or manufacture history. Load the record
and its history before mounting a standalone view, or update the parent row as data
arrives. Renderers themselves do not fetch or persist data.

```ts
const event: DetailActivity = {
  id: "change-42",
  actor: { name: "Camille Martin" },
  at: "2026-09-09T08:42:00Z",
  action: "updated the budget",
  changes: [{ field: "budget", before: 12000, after: 15000 }],
};
```

Providing `onRevertActivity(row, event)` enables **Undo this change**. It returns
`{ success: boolean, error?: string }`. `details.canRevert(event, row)` can further
restrict availability. `reversible: false` disables undo for a particular event.
Creation events without field changes and undo events are not offered undo.

Undo must be a server-side operation that checks authorization and the current
record version, restores the values, and appends a new audit event in the same
transaction. It must preserve the original event. A new event references it using
`reverts: originalEvent.id`, names the authenticated actor, and records the inverse
before/after changes. Refresh the canonical row and audit log before resolving the
handler (or in `onReverted` / `@reverted`). Do not derive the authenticated actor
from client input or delete the original audit line.

The UI marks the original event **Undone**, blocks repeats and pending concurrent
actions, and disables undo if a newer supplied event changed the same fields. The
server must still reject stale or conflicting requests, including changes absent
from the client's log. A failed undo leaves the record and event intact and shows
the error beside that event. A successful callback without a refreshed audit log
cannot show the new event: the application must supply it.

### Activity in the edit form

When the table's `details` supplies `activity` (or `history`), editing a record shows the same
**Details | Activity** tabs as the record view: the fields and their footer on the first tab, the
timeline and its undo buttons on the second. The fields stay mounted while the activity shows, so a
draft survives a tab switch. A successful undo refreshes the table and reloads the fields from the
refreshed row. Creating, bulk editing and tables without an activity log keep the plain form. The
timeline names a change by the edited form field of that name.

## Interactive example

Run `bun run vue:dev` and open `/?example=record-details` (the deployed demo uses
`/vue-example/?example=record-details`). It includes 30 fields, every current
data-bearing table type, all form field types, three presentation modes, and
fictional audit entries. Edit, Delete, Reset, and Undo operate only on in-memory
demo rows. Undo appends a new entry and rejects repeat or conflicting operations.
The sample URLs are illustrative; attachment links do not host real documents.

Mount `examples/record-details-react.tsx` inside the host application’s NuqsAdapter
and QueryClientProvider to exercise the same campaign and actions in React.
Shared fixtures live in `examples/record-details.ts`. The shared display and audit
contracts live under `src/components/ui/yayaw-table/utils/record-details.ts`; run
`bun run registry:sync` to update the Vue copy and generated registry files.
