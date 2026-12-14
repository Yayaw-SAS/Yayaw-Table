import { mount } from "@vue/test-utils";
import { expect, it, onTestFinished, vi } from "vitest";
import { defineComponent, nextTick } from "vue";
import { defineTableConfig } from "../config";
import type { TableViewConfig } from "../types";
import { type TableStateRefs, useTableState } from "./use-table-state";

const pagedConfig = defineTableConfig({
  id: "paged",
  translations: { namespace: "paged", keys: {} },
  columns: {
    definitions: [
      { id: "name", header: "Name" },
      { id: "status", header: "Status" },
    ],
    visible: ["name", "status"],
    order: ["name", "status"],
    mandatory: ["name"],
  },
});

/** URL-synced state of a table opened from a link with these keys. */
const openLink = (keys: Record<string, string>): TableStateRefs => {
  window.history.replaceState({}, "", `/?${new URLSearchParams(keys)}`);
  let state!: TableStateRefs;
  const wrapper = mount(
    defineComponent({
      setup() {
        state = useTableState({ config: pagedConfig, syncUrl: true });
        return () => null;
      },
    })
  );
  onTestFinished(() => {
    wrapper.unmount();
    window.history.replaceState({}, "", "/");
  });
  return state;
};
const LOCKED_COLUMN = /select|actions/;
const urlKey = (key: string): string | null =>
  new URL(window.location.href).searchParams.get(key);
/** The values the table reads from its URL keys, by name. */
const urlValues = (state: TableStateRefs) => ({
  search: state.search.value,
  filters: state.filters.value,
  advancedFilters: state.advancedFilters.value,
  sorting: state.sorting.value,
  visibility: state.visibility.value,
  order: state.order.value,
  sizing: state.sizing.value,
  grouping: state.grouping.value,
  pinning: state.pinning.value,
  pagination: state.pagination.value,
  displayMode: state.displayMode.value,
  kanban: state.kanban.value,
  gantt: state.gantt.value,
  gallery: state.gallery.value,
  modeConfigs: state.modeConfigs.value,
  activeViewId: state.activeViewId.value,
});
type UrlValues = ReturnType<typeof urlValues>;
/** Names of the values set again since `before`: new objects, even if equal. */
const setAgain = (before: UrlValues, after: UrlValues): string[] =>
  Object.keys(before).filter(
    (key) => after[key as keyof UrlValues] !== before[key as keyof UrlValues]
  );

it("keeps the page a link opens on, with the link's search and sort", async () => {
  vi.useFakeTimers();
  onTestFinished(() => {
    vi.useRealTimers();
  });
  const state = openLink({
    "paged-page": "1",
    "paged-q": "beta",
    "paged-sort": JSON.stringify([{ id: "name", desc: true }]),
  });
  await nextTick();
  expect(state.search.value).toBe("beta");
  expect(state.sorting.value).toEqual([{ id: "name", desc: true }]);
  expect(state.pagination.value.pageIndex).toBe(1);
  // The table's own first URL write keeps the link's page, and leaves the default columns out.
  await vi.runOnlyPendingTimersAsync();
  expect(urlKey("paged-order")).toBeNull();
  expect(urlKey("paged-page")).toBe("1");
  expect(urlKey("paged-q")).toBe("beta");
});

it("writes only what differs from the defaults, without the locked columns", async () => {
  vi.useFakeTimers();
  onTestFinished(() => {
    vi.useRealTimers();
  });
  const state = openLink({
    "paged-visibility": JSON.stringify({ status: false }),
  });
  await nextTick();
  // A link that hides one column keeps the other defaults.
  expect(state.visibility.value).toMatchObject({ name: true, status: false });
  state.order.value = ["select", "status", "name", "actions"];
  state.pinning.value = { left: ["select", "status"], right: ["actions"] };
  state.automaticPageSize.value = true;
  state.pagination.value = { pageIndex: 0, pageSize: 42 };
  await vi.runOnlyPendingTimersAsync();
  expect(JSON.parse(urlKey("paged-visibility") ?? "null")).toEqual({
    status: false,
  });
  expect(JSON.parse(urlKey("paged-order") ?? "null")).toEqual([
    "status",
    "name",
  ]);
  expect(
    JSON.parse(decodeURIComponent(urlKey("paged-pinning") ?? "null"))
  ).toEqual({ left: ["status"], right: [] });
  // The page size follows the screen: another one fits another number of rows.
  expect(urlKey("paged-pageSize")).toBeNull();
  // No internal id reaches the URL (nor the Referer of the page's requests).
  expect(window.location.search).not.toMatch(LOCKED_COLUMN);
  state.order.value = ["select", "name", "status", "actions"];
  state.pinning.value = { left: ["select"], right: ["actions"] };
  state.visibility.value = { ...state.visibility.value, status: true };
  await vi.runOnlyPendingTimersAsync();
  for (const key of ["paged-visibility", "paged-order", "paged-pinning"]) {
    expect(urlKey(key)).toBeNull();
  }
});

it.each([
  [
    "a search",
    (state: TableStateRefs) => {
      state.search.value = "gamma";
    },
  ],
  [
    "a column filter",
    (state: TableStateRefs) => {
      state.filters.value = [{ id: "status", value: ["Open"] }];
    },
  ],
  [
    "an advanced filter",
    (state: TableStateRefs) => {
      state.advancedFilters.value = {
        filters: [
          {
            id: "rule",
            columnId: "status",
            type: "text",
            operator: "contains",
            values: ["Op"],
            isActive: true,
          },
        ],
        joinOperator: "and",
      };
    },
  ],
  [
    "a new sort",
    (state: TableStateRefs) => {
      state.sorting.value = [{ id: "status", desc: false }];
    },
  ],
  [
    "a reversed sort",
    (state: TableStateRefs) => {
      const [sort] = state.sorting.value;
      if (sort) {
        sort.desc = false;
      }
    },
  ],
  [
    "a saved view",
    (state: TableStateRefs) => {
      state.applyView({ globalSearch: "delta" }, "saved");
    },
  ],
  ["clearing the filters", (state: TableStateRefs) => state.resetFilters()],
  ["resetting the view", (state: TableStateRefs) => state.reset()],
])("returns to the first page after %s", async (_change, change) => {
  const state = openLink({
    "paged-page": "2",
    "paged-sort": JSON.stringify([{ id: "name", desc: true }]),
  });
  await nextTick();
  expect(state.pagination.value.pageIndex).toBe(2);
  change(state);
  await nextTick();
  expect(state.pagination.value.pageIndex).toBe(0);
});

it("keeps the page when a write repeats the query, as in React", async () => {
  const rule = {
    id: "rule",
    columnId: "status",
    type: "text",
    operator: "contains",
    values: ["Op"],
    isActive: true,
  } as const;
  const state = openLink({
    "paged-page": "2",
    "paged-q": "beta",
    "paged-sort": JSON.stringify([{ id: "name", desc: true }]),
    "paged-filters": JSON.stringify([{ id: "status", value: ["Open"] }]),
    "paged-advancedFilters": JSON.stringify({
      filters: [rule],
      joinOperator: "and",
    }),
  });
  await nextTick();
  // New objects of the same query, a search with spaces, keys in another order.
  state.search.value = " beta ";
  state.filters.value = [{ id: "status", value: ["Open"] }];
  state.advancedFilters.value = { filters: [{ ...rule }], joinOperator: "and" };
  state.sorting.value = [{ desc: true, id: "name" }];
  await nextTick();
  expect(state.pagination.value.pageIndex).toBe(2);
});

it("restores the page of the URL that back or forward returns to", async () => {
  const state = openLink({ "paged-page": "1" });
  await nextTick();
  window.history.replaceState(
    {},
    "",
    `/?${new URLSearchParams({ "paged-page": "2", "paged-q": "echo" })}`
  );
  window.dispatchEvent(new PopStateEvent("popstate"));
  await nextTick();
  expect(state.search.value).toBe("echo");
  expect(state.pagination.value.pageIndex).toBe(2);
});

it("adds a history entry for a user's view choice, so back returns to the state it replaced", async () => {
  const written = () => new Promise((resolve) => setTimeout(resolve, 60));
  const state = openLink({ "paged-q": "echo" });
  await nextTick();
  const entries = window.history.length;

  state.applyView({}, "saved", { history: "push" });
  await written();
  expect(window.history.length).toBe(entries + 1);
  expect(urlKey("view")).toBe("saved");
  expect(urlKey("paged-q")).toBeNull();
  // Choosing the state the URL already holds adds nothing; later edits replace.
  state.applyView({}, "saved", { history: "push" });
  await written();
  state.search.value = "foxtrot";
  await written();
  expect(window.history.length).toBe(entries + 1);
  expect(urlKey("paged-q")).toBe("foxtrot");

  const back = new Promise((resolve) =>
    window.addEventListener("popstate", resolve, { once: true })
  );
  window.history.back();
  await back;
  await nextTick();
  expect(state.search.value).toBe("echo");
  expect(state.activeViewId.value).toBeUndefined();
});

it("keeps the router's location in step, so Back from a record returns to the filtered list", async () => {
  const written = () => new Promise((resolve) => setTimeout(resolve, 60));
  const state = openLink({});
  // Vue Router keeps the location it believes current in history.state.
  window.history.replaceState(
    { back: null, current: "/", forward: null, position: 0 },
    "",
    window.location.href
  );
  await nextTick();
  state.search.value = "echo";
  await written();
  expect(urlKey("paged-q")).toBe("echo");
  // Before pushing the next page, Vue Router rewrites the entry with `current`.
  const routerState = window.history.state as { current: string };
  expect(routerState.current).toBe(
    `/${window.location.search}${window.location.hash}`
  );
  expect(new URLSearchParams(routerState.current.slice(1)).get("paged-q")).toBe(
    "echo"
  );
});

it("writes a pending search before a press that may open another page", async () => {
  const state = openLink({});
  await new Promise((resolve) => setTimeout(resolve, 60));
  state.search.value = "echo";
  await nextTick();
  // Typing keeps its pause: a letter key writes nothing yet.
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "o" }));
  expect(urlKey("paged-q")).toBeNull();
  // A row click starts with a pointer press: the URL is written before it.
  window.dispatchEvent(new Event("pointerdown"));
  expect(urlKey("paged-q")).toBe("echo");

  state.search.value = "foxtrot";
  await nextTick();
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
  expect(urlKey("paged-q")).toBe("foxtrot");
});

it("sets only what back or forward changed, as React does", async () => {
  vi.useFakeTimers();
  onTestFinished(() => {
    vi.useRealTimers();
  });
  const state = openLink({
    "paged-page": "1",
    "paged-q": "beta",
    "paged-sort": JSON.stringify([{ id: "name", desc: true }]),
    "paged-filters": JSON.stringify([{ id: "status", value: ["Open"] }]),
    view: "mine",
  });
  await nextTick();
  // "Any rule" as the filter menu writes it: the URL reads its rules back
  // with the join added to each one.
  state.advancedFilters.value = {
    filters: [
      {
        id: "rule",
        columnId: "status",
        type: "text",
        operator: "contains",
        values: ["Op"],
        isActive: true,
      },
    ],
    joinOperator: "or",
  };
  await vi.runOnlyPendingTimersAsync();
  const before = urlValues(state);

  // Back or forward to the URL the table wrote: nothing is set again, so
  // neither the rows nor the display modes load again.
  window.dispatchEvent(new PopStateEvent("popstate"));
  await nextTick();
  expect(setAgain(before, urlValues(state))).toEqual([]);

  // Another column order changes the order alone.
  const url = new URL(window.location.href);
  url.searchParams.set("paged-order", JSON.stringify(["status", "name"]));
  window.history.replaceState({}, "", url);
  window.dispatchEvent(new PopStateEvent("popstate"));
  await nextTick();
  expect(setAgain(before, urlValues(state))).toEqual(["order"]);
  expect(state.order.value).toEqual(["select", "status", "name", "actions"]);
});

it("restores partial views from catalogue defaults and isolates saved configuration from edits", () => {
  const config = defineTableConfig({
    id: "defaults",
    translations: { namespace: "defaults", keys: {} },
    columns: {
      definitions: [
        { id: "name", header: "Name" },
        { id: "status", header: "Status" },
      ],
      visible: ["name", "status"],
      order: ["name", "status"],
      mandatory: ["name"],
    },
    table: {
      enableColumnResizing: true,
      gallery: { titleColumn: "name", cardSize: "small" },
      kanban: { groupBy: "status", titleColumn: "name" },
    },
  });
  let state!: TableStateRefs;
  const wrapper = mount(
    defineComponent({
      setup() {
        state = useTableState({ config, syncUrl: false });
        return () => null;
      },
    })
  );
  try {
    const saved: TableViewConfig = {
      columnSizing: { name: 260, unknown: 500, status: -10 },
      columnVisibility: { status: false },
      sorting: [{ id: "name", desc: true }],
      gallery: { cardSize: "large" },
    };
    state.applyView(saved, "first");
    const firstSort = state.sorting.value[0];
    if (!firstSort) {
      throw new Error("Missing applied sort");
    }
    firstSort.desc = false;
    state.gallery.value.cardSize = "medium";
    expect(saved.sorting).toEqual([{ id: "name", desc: true }]);
    expect(saved.gallery).toEqual({ cardSize: "large" });
    expect(state.sizing.value).toEqual({ name: 260 });
    expect(state.snapshot.value.columnSizing).toEqual({ name: 260 });
    state.applyView({ globalSearch: "Beta" }, "second");
    expect(state.visibility.value.status).toBe(true);
    expect(state.gallery.value.cardSize).toBe("small");
    expect(state.sizing.value).toEqual({});
    expect(state.kanban.value.groupBy).toBe("status");
    state.reset();
    expect(state.search.value).toBe("");
    expect(state.activeViewId.value).toBeUndefined();
    expect(state.gallery.value.cardSize).toBe("small");
  } finally {
    wrapper.unmount();
  }
});

it("keeps a column hidden by default hidden when a saved view does not mention it, as React does", () => {
  const config = defineTableConfig({
    id: "partial-visibility",
    translations: { namespace: "partial-visibility", keys: {} },
    columns: {
      definitions: [
        { id: "name", header: "Name" },
        { id: "status", header: "Status" },
        { id: "owner", header: "Owner", enableHiding: false },
      ],
      visible: ["name", "status"],
      order: ["name", "status", "owner"],
      mandatory: ["name"],
    },
  });
  let state!: TableStateRefs;
  const wrapper = mount(
    defineComponent({
      setup() {
        state = useTableState({ config, syncUrl: false });
        return () => null;
      },
    })
  );
  try {
    // Saved before `owner` existed, or listing only the columns it changed.
    state.applyView({ columnVisibility: { status: false } }, "saved");
    expect(state.visibility.value).toMatchObject({
      name: true,
      status: false,
      owner: false,
    });
    // A view can still show a column hidden by default.
    state.applyView({ columnVisibility: { owner: true } }, "other");
    expect(state.visibility.value).toMatchObject({ status: true, owner: true });
  } finally {
    wrapper.unmount();
  }
});

it("captures every saved density and restores the catalogue default for legacy views", () => {
  const config = defineTableConfig({
    id: "density-views",
    table: { density: "large" },
    columns: { definitions: [], visible: [], order: [], mandatory: [] },
    translations: { namespace: "table", keys: {} },
  });
  let state!: TableStateRefs;
  const wrapper = mount(
    defineComponent({
      setup() {
        state = useTableState({ config, syncUrl: false });
        return () => null;
      },
    })
  );
  try {
    expect(state.snapshot.value.density).toBe("large");
    for (const density of [
      "extra-extra-small",
      "extra-small",
      "small",
      "medium",
      "large",
      "extra-large",
      "extra-extra-large",
    ] as const) {
      state.applyView({ density }, density);
      expect(state.density.value).toBe(density);
      expect(state.snapshot.value.density).toBe(density);
    }
    state.applyView({ globalSearch: "legacy" }, "legacy");
    expect(state.density.value).toBe("large");
    state.reset();
    expect(state.snapshot.value.density).toBe("large");
  } finally {
    wrapper.unmount();
  }
});

it("falls back from a Gantt view when no planning session can render it", () => {
  const config = defineTableConfig({
    id: "planning-guard",
    translations: { namespace: "planning-guard", keys: {} },
    columns: {
      definitions: [{ id: "name", header: "Name" }],
      visible: ["name"],
      order: ["name"],
      mandatory: ["name"],
    },
    table: { displayModes: ["table", "gantt"], defaultDisplayMode: "gantt" },
  });
  const mountState = (planning: boolean): TableStateRefs => {
    let state!: TableStateRefs;
    mount(
      defineComponent({
        setup() {
          state = useTableState({ config, syncUrl: false, planning });
          return () => null;
        },
      })
    );
    return state;
  };

  const withoutPlanning = mountState(false);
  withoutPlanning.applyView({ displayMode: "gantt" }, "saved");
  expect(withoutPlanning.displayMode.value).toBe("table");

  const withPlanning = mountState(true);
  withPlanning.applyView({ displayMode: "gantt" }, "saved");
  expect(withPlanning.displayMode.value).toBe("gantt");
});

it("restores list settings from saved views and resets them to the table defaults", () => {
  const config = defineTableConfig({
    id: "list-settings",
    translations: { namespace: "list-settings", keys: {} },
    columns: {
      definitions: [
        { id: "name", header: "Name" },
        { id: "status", header: "Status" },
      ],
      visible: ["name", "status"],
      order: ["name", "status"],
      mandatory: ["name"],
    },
    table: {
      displayModes: ["table", "list"],
      list: { titleColumn: "name" },
    },
  });
  let state!: TableStateRefs;
  mount(
    defineComponent({
      setup() {
        state = useTableState({ config, syncUrl: false });
        return () => null;
      },
    })
  );
  state.applyView(
    { displayMode: "list", list: { cardColumnIds: ["status"] } },
    "saved"
  );
  expect(state.displayMode.value).toBe("list");
  expect(state.list.value).toEqual({ cardColumnIds: ["status"] });
  expect(state.snapshot.value.list).toEqual({ cardColumnIds: ["status"] });
  state.applyView({}, "empty");
  expect(state.list.value).toEqual({ titleColumn: "name" });
});

it("resets to the host's default view, filters included", () => {
  const mine = [{ id: "status", value: ["open"] }];
  const config = defineTableConfig({
    id: "host-default",
    translations: { namespace: "host-default", keys: {} },
    columns: {
      definitions: [
        { id: "name", header: "Name" },
        { id: "status", header: "Status" },
      ],
      visible: ["name", "status"],
      order: ["name", "status"],
      mandatory: ["name"],
      sort: [{ id: "name", desc: false }],
    },
    table: { enableColumnFilters: true, defaultView: { filters: mine } },
  });
  let state!: TableStateRefs;
  const wrapper = mount(
    defineComponent({
      setup() {
        state = useTableState({ config, syncUrl: false });
        return () => null;
      },
    })
  );
  try {
    state.applyView(
      { filters: [], sorting: [{ id: "status", desc: true }] },
      "saved"
    );
    state.reset();
    expect(state.activeViewId.value).toBeUndefined();
    expect(state.filters.value).toEqual(mine);
    expect(state.sorting.value).toEqual([{ id: "name", desc: false }]);
    expect(state.defaultView().filters).toEqual(mine);
  } finally {
    wrapper.unmount();
  }
});
