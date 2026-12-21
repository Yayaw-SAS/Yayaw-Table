import { afterEach, expect, it } from "bun:test";
import { QueryClient } from "@tanstack/react-query";
import { createStore, Provider } from "jotai";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { toast } from "sonner";
import { tableDensityAtom } from "../src/components/ui/yayaw-table/atoms/table-atoms";
import { DataTableViewManager } from "../src/components/ui/yayaw-table/components/toolbar/table-view-manager";
import { seedTableViewState } from "../src/components/ui/yayaw-table/hooks/use-table-url-state";
import {
  defaultTranslations,
  TableProvider,
} from "../src/components/ui/yayaw-table/providers/table-provider";
import { TableStateSyncProvider } from "../src/components/ui/yayaw-table/providers/table-state-sync-provider";
import type {
  TableView,
  TableViewActions,
  TableViewConfig,
} from "../src/components/ui/yayaw-table/types/view-types";
import { createLocalTableViewActions } from "../src/components/ui/yayaw-table/utils/table-view-storage";

const favorite: TableView = {
  id: "team",
  name: "Team compact",
  tableId: "favorites",
  createdById: "teammate",
  isGlobal: true,
  isSystem: true,
  config: { density: "extra-small" },
};
const standard: TableView = {
  ...favorite,
  id: "standard",
  name: "Standard",
  isDefault: true,
  config: { density: "large" },
};
const context = { tableId: favorite.tableId, tableType: "products" };
const cleanups: (() => Promise<void>)[] = [];
const settle = () =>
  act(() => new Promise((resolve) => setTimeout(resolve, 30)));
/** Settles until `ready` holds (a slower runner applies async preferences later), up to two seconds. */
async function settleUntil(ready: () => boolean) {
  for (let attempt = 0; attempt < 60 && !ready(); attempt += 1) {
    await settle();
  }
}

async function mountManager(
  options: {
    actions?: TableViewActions;
    allowViewSave?: boolean;
    views?: TableView[];
    cachedFavoriteId?: string;
    initialViews?: TableView[];
    initialActiveViewId?: string;
    initialView?: TableView;
    url?: string;
    syncUrl?: boolean;
    hostDefaultView?: TableViewConfig;
  } = {}
) {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  const store = createStore();
  if (options.initialView) {
    seedTableViewState(store, favorite.tableId, options.initialView);
  }
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  if (options.cachedFavoriteId) {
    queryClient.setQueryData(
      ["tableViewFavorite", context.tableId, context.tableType],
      { viewId: options.cachedFavoriteId }
    );
  }
  const unmount = async () => {
    await act(() => root.unmount());
    queryClient.clear();
    container.remove();
  };
  cleanups.push(unmount);
  const actions: TableViewActions = {
    list: async () => ({ data: options.views ?? [favorite, standard] }),
    ...options.actions,
  };
  await act(() => {
    root.render(
      <Provider store={store}>
        <NuqsTestingAdapter hasMemory searchParams={options.url}>
          <TableStateSyncProvider enabled={options.syncUrl ?? false}>
            <TableProvider
              getTableActions={() => ({ views: actions })}
              queryClient={queryClient}
              tableId={favorite.tableId}
              translations={defaultTranslations}
            >
              <DataTableViewManager
                allowViewSave={options.allowViewSave ?? false}
                hostDefaultView={options.hostDefaultView}
                initialActiveViewId={options.initialActiveViewId}
                initialViews={options.initialViews}
                tableId={favorite.tableId}
                tableType={context.tableType}
                tabs={false}
              />
            </TableProvider>
          </TableStateSyncProvider>
        </NuqsTestingAdapter>
      </Provider>
    );
  });
  await settle();
  const button = (label: string) => {
    const result = document.querySelector<HTMLButtonElement>(
      `button[aria-label="${label}"]`
    );
    if (!result) {
      throw new Error(`Missing button: ${label}`);
    }
    return result;
  };
  const openMenu = async () => {
    if (button("Current View").getAttribute("aria-expanded") !== "true") {
      await act(() => button("Current View").click());
      await settle();
    }
  };
  await openMenu();
  return { container, store, button, unmount, openMenu, queryClient };
}

afterEach(async () => {
  for (const cleanup of cleanups.splice(0)) {
    await cleanup();
  }
  window.localStorage.clear();
  window.history.replaceState({}, "", "/");
});

it("favorites a shared system view without write permission or changing its saved configuration, then restores it on remount", async () => {
  const wrapper = await mountManager({ initialActiveViewId: favorite.id });
  await act(() =>
    wrapper.store.set(tableDensityAtom(favorite.tableId), "extra-extra-large")
  );
  await act(async () => {
    wrapper.button("Use this view on arrival").click();
    await new Promise((resolve) => setTimeout(resolve, 10));
  });
  expect(
    wrapper.button("Remove favorite view").getAttribute("aria-pressed")
  ).toBe("true");
  expect(wrapper.store.get(tableDensityAtom(favorite.tableId))).toBe(
    "extra-extra-large"
  );
  expect(favorite.isDefault).toBeUndefined();
  expect(standard.isDefault).toBe(true);
  await wrapper.unmount();
  cleanups.pop();
  const reloaded = await mountManager();
  expect(reloaded.button("Current View").textContent).toContain(favorite.name);
  expect(reloaded.store.get(tableDensityAtom(favorite.tableId))).toBe(
    "extra-small"
  );
  await act(async () => {
    reloaded.button("Remove favorite view").click();
    await new Promise((resolve) => setTimeout(resolve, 10));
  });
  expect(
    reloaded.button("Use this view on arrival").getAttribute("aria-pressed")
  ).toBe("false");
  await reloaded.unmount();
  cleanups.pop();
  const cleared = await mountManager();
  expect(cleared.button("Current View").textContent).toContain(standard.name);
});

it("replaces the single favorite and persists remote preferences with the table context", async () => {
  const writes: unknown[] = [];
  const wrapper = await mountManager({
    initialActiveViewId: standard.id,
    actions: {
      getFavorite: (input) => {
        expect(input).toEqual(context);
        return Promise.resolve({
          success: true,
          data: { viewId: favorite.id },
        });
      },
      setFavorite: (viewId, input) => {
        writes.push({ viewId, ...input });
        return Promise.resolve({ success: true, data: { viewId } });
      },
    },
  });
  await act(async () => {
    wrapper.button("Use this view on arrival").click();
    await new Promise((resolve) => setTimeout(resolve, 10));
  });
  expect(writes).toEqual([{ viewId: standard.id, ...context }]);
  expect(
    wrapper.button("Remove favorite view").getAttribute("aria-pressed")
  ).toBe("true");
});

it("ignores a favorite that is deleted or no longer accessible", async () => {
  await createLocalTableViewActions().setFavorite("removed", context);
  const wrapper = await mountManager();
  expect(wrapper.button("Current View").textContent).toContain(standard.name);
});

it("preserves an explicit URL selection over a favorite", async () => {
  await createLocalTableViewActions().setFavorite(favorite.id, context);
  window.history.replaceState({}, "", `/?view=${standard.id}`);
  const wrapper = await mountManager({
    syncUrl: true,
    url: `view=${standard.id}`,
  });
  expect(wrapper.button("Current View").textContent).toContain(standard.name);
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

it("applies the host's initial view without waiting for a slow favorite", async () => {
  const pending = deferred<{ success: true; data: { viewId: string } }>();
  const wrapper = await mountManager({
    initialActiveViewId: favorite.id,
    actions: { getFavorite: () => pending.promise },
  });
  expect(wrapper.button("Current View").textContent).toContain(favorite.name);
  expect(wrapper.store.get(tableDensityAtom(favorite.tableId))).toBe(
    "extra-small"
  );
  await act(() =>
    pending.resolve({ success: true, data: { viewId: standard.id } })
  );
  await settle();
  expect(wrapper.button("Current View").textContent).toContain(favorite.name);
});

it("applies a bare view link's settings while the favorite loads", async () => {
  const pending = deferred<{ success: true; data: { viewId: string } }>();
  window.history.replaceState({}, "", `/?view=${favorite.id}`);
  const wrapper = await mountManager({
    syncUrl: true,
    url: `view=${favorite.id}`,
    actions: { getFavorite: () => pending.promise },
  });
  expect(wrapper.button("Current View").textContent).toContain(favorite.name);
  expect(wrapper.store.get(tableDensityAtom(favorite.tableId))).toBe(
    "extra-small"
  );
  await act(() =>
    pending.resolve({ success: true, data: { viewId: standard.id } })
  );
  await settle();
  expect(wrapper.store.get(tableDensityAtom(favorite.tableId))).toBe(
    "extra-small"
  );
});

it("keeps the initial view when the table writes its own URL state first", async () => {
  const list = deferred<{ data: TableView[] }>();
  const wrapper = await mountManager({
    syncUrl: true,
    initialActiveViewId: favorite.id,
    actions: { list: () => list.promise },
  });
  // What the table does right after mounting: it writes its column order.
  window.history.replaceState({}, "", "/?favorites-order=%5B%22name%22%5D");
  await act(() => list.resolve({ data: [favorite, standard] }));
  await settle();
  expect(wrapper.button("Current View").textContent).toContain(favorite.name);
  expect(wrapper.store.get(tableDensityAtom(favorite.tableId))).toBe(
    "extra-small"
  );
});

it("does not overwrite edits made while a remote favorite is loading", async () => {
  let resolve!: (value: { success: true; data: { viewId: string } }) => void;
  const pending = new Promise<{ success: true; data: { viewId: string } }>(
    (done) => {
      resolve = done;
    }
  );
  const wrapper = await mountManager({
    actions: { getFavorite: () => pending },
  });
  await act(() =>
    wrapper.store.set(tableDensityAtom(favorite.tableId), "extra-extra-large")
  );
  await act(() => resolve({ success: true, data: { viewId: favorite.id } }));
  await settle();
  expect(wrapper.store.get(tableDensityAtom(favorite.tableId))).toBe(
    "extra-extra-large"
  );
  expect(wrapper.button("Current View").textContent).toContain("Default view");
});

it("shows a failed preference write without changing the favorite or the current table state", async () => {
  const wrapper = await mountManager({
    initialActiveViewId: favorite.id,
    actions: {
      setFavorite: async () => ({
        success: false,
        error: "Preference unavailable",
      }),
    },
  });
  await act(async () => {
    wrapper.button("Use this view on arrival").click();
    await new Promise((resolve) => setTimeout(resolve, 10));
  });
  expect(wrapper.container.querySelector('[role="alert"]')?.textContent).toBe(
    "Preference unavailable"
  );
  expect(
    wrapper.button("Use this view on arrival").getAttribute("aria-pressed")
  ).toBe("false");
  expect(wrapper.store.get(tableDensityAtom(favorite.tableId))).toBe(
    "extra-small"
  );
});

it("waits for a refreshed preference before applying a cached favorite on arrival", async () => {
  let resolve!: (value: { success: true; data: { viewId: string } }) => void;
  const pending = new Promise<{ success: true; data: { viewId: string } }>(
    (done) => {
      resolve = done;
    }
  );
  const wrapper = await mountManager({
    cachedFavoriteId: standard.id,
    actions: { getFavorite: () => pending },
  });
  expect(wrapper.button("Current View").textContent).toContain("Default view");
  await act(() => resolve({ success: true, data: { viewId: favorite.id } }));
  await settleUntil(() =>
    Boolean(wrapper.button("Current View").textContent?.includes(favorite.name))
  );
  expect(wrapper.button("Current View").textContent).toContain(favorite.name);
  expect(wrapper.store.get(tableDensityAtom(favorite.tableId))).toBe(
    "extra-small"
  );
});

it("keeps explicit URL filters and does not activate the favorite", async () => {
  await createLocalTableViewActions().setFavorite(favorite.id, context);
  window.history.replaceState({}, "", "/?favorites-q=Beta");
  const wrapper = await mountManager({
    syncUrl: true,
    url: "favorites-q=Beta",
  });
  expect(wrapper.button("Current View").textContent).toContain("Default view");
  expect(wrapper.store.get(tableDensityAtom(favorite.tableId))).not.toBe(
    "extra-small"
  );
});

it("reports a failed preference read while still loading the default view", async () => {
  const wrapper = await mountManager({
    actions: {
      getFavorite: async () => ({
        success: false,
        error: "Cannot load preference",
      }),
    },
  });
  expect(wrapper.button("Current View").textContent).toContain(standard.name);
  expect(wrapper.container.querySelector('[role="alert"]')?.textContent).toBe(
    "Cannot load preference"
  );
});

async function selectDefault(
  wrapper: Awaited<ReturnType<typeof mountManager>>
) {
  await wrapper.openMenu();
  const item = Array.from(
    document.querySelectorAll<HTMLElement>("button")
  ).find(
    (element) =>
      element.getAttribute("aria-label") !== "Current View" &&
      element.textContent?.includes("Default view")
  );
  if (!item) {
    throw new Error("Missing default view menu item");
  }
  await act(() => item.click());
  await settle();
  await wrapper.openMenu();
}

it("favorites the built-in default by clearing the personal preference, preserves drafts, and restores its star", async () => {
  const local = createLocalTableViewActions();
  const writes: (string | null)[] = [];
  await local.setFavorite(favorite.id, context);
  const options = {
    views: [favorite],
    actions: {
      setFavorite: (id: string | null) => {
        writes.push(id);
        return local.setFavorite(id, context);
      },
    },
  };
  const wrapper = await mountManager(options);
  await selectDefault(wrapper);
  await act(() =>
    wrapper.store.set(tableDensityAtom(favorite.tableId), "large")
  );
  expect(
    wrapper.button("Use this view on arrival").getAttribute("aria-pressed")
  ).toBe("false");
  await act(() => wrapper.button("Use this view on arrival").click());
  await settle();
  expect(writes).toEqual([null]);
  expect(wrapper.button("Favorite view").getAttribute("aria-pressed")).toBe(
    "true"
  );
  expect(wrapper.store.get(tableDensityAtom(favorite.tableId))).toBe("large");
  await act(() => wrapper.button("Favorite view").click());
  await settle();
  expect(writes).toEqual([null]);
  await wrapper.unmount();
  cleanups.pop();
  const reloaded = await mountManager(options);
  expect(reloaded.button("Current View").textContent).toContain("Default view");
  expect(reloaded.button("Favorite view").getAttribute("aria-pressed")).toBe(
    "true"
  );
  await reloaded.openMenu();
  const marked = document.querySelector('button [aria-label="Favorite view"]');
  expect(marked?.closest("button")?.textContent).toContain("Default view");
});

it("keeps the old favorite when clearing it fails and allows retry on the default view", async () => {
  let fail = true;
  const wrapper = await mountManager({
    views: [favorite],
    actions: {
      getFavorite: async () => ({
        success: true,
        data: { viewId: favorite.id },
      }),
      setFavorite: async (id) =>
        fail
          ? { success: false, error: "Offline" }
          : { success: true, data: { viewId: id } },
    },
  });
  await selectDefault(wrapper);
  await act(() => wrapper.button("Use this view on arrival").click());
  await settle();
  expect(wrapper.container.querySelector('[role="alert"]')?.textContent).toBe(
    "Offline"
  );
  expect(
    wrapper.button("Use this view on arrival").getAttribute("aria-pressed")
  ).toBe("false");
  fail = false;
  await act(() => wrapper.button("Use this view on arrival").click());
  await settle();
  expect(wrapper.button("Favorite view").getAttribute("aria-pressed")).toBe(
    "true"
  );
});

it("reports saved-view deletion through the host Sonner outlet", async () => {
  const personal = { ...favorite, isSystem: false, isGlobal: false };
  const wrapper = await mountManager({
    views: [personal],
    initialActiveViewId: personal.id,
    allowViewSave: true,
    actions: { delete: () => Promise.resolve({ success: true }) },
  });
  const before = toast.getHistory().length;
  await wrapper.openMenu();
  const item = Array.from(
    document.querySelectorAll<HTMLElement>("button")
  ).find((element) => element.textContent?.includes("Delete view"));
  if (!item) {
    throw new Error("Missing delete view action");
  }
  await act(() => item.click());
  await settle();
  expect(toast.getHistory().length).toBe(before + 1);
  expect(toast.getHistory().at(-1)).toMatchObject({
    type: "success",
    title: "View deleted successfully",
  });
  expect(wrapper.container.querySelector('[role="alert"]')).toBeNull();
});

it.each([
  false,
  true,
])("restores the default after deleting a seeded personal view (host default: %s)", async (hostDefault) => {
  const personal = { ...favorite, isSystem: false, isGlobal: false };
  const wrapper = await mountManager({
    views: [personal],
    initialView: personal,
    initialActiveViewId: personal.id,
    allowViewSave: true,
    hostDefaultView: hostDefault ? { density: "large" } : undefined,
    actions: { delete: () => Promise.resolve({ success: true }) },
  });
  const density = () => wrapper.store.get(tableDensityAtom(favorite.tableId));
  expect(density()).toBe("extra-small");
  await act(() => wrapper.button("Delete view").click());
  await settle();
  expect(wrapper.button("Current View").textContent).toContain("Default view");
  expect(density()).toBe(hostDefault ? "large" : "medium");
  await act(() =>
    wrapper.store.set(tableDensityAtom(favorite.tableId), "small")
  );
  await selectDefault(wrapper);
  expect(density()).toBe(hostDefault ? "large" : "medium");
});

it("retains application-provided views when the persistence list has no copy", async () => {
  const wrapper = await mountManager({
    views: [],
    initialViews: [favorite],
    initialActiveViewId: favorite.id,
  });
  await act(() =>
    wrapper.queryClient.invalidateQueries({
      queryKey: ["tableViews", context.tableId, context.tableType],
    })
  );
  await settle();
  expect(wrapper.button("Current View").textContent).toContain(favorite.name);
  expect(
    wrapper.container.querySelector('[aria-label="Unsaved changes"]')
  ).toBeNull();
});

it("preserves the draft and dirty state when saving a view fails", async () => {
  const editable = { ...favorite, isSystem: false, isGlobal: false };
  const wrapper = await mountManager({
    views: [editable],
    initialActiveViewId: editable.id,
    allowViewSave: true,
    actions: {
      update: async () => ({ success: false, error: "Save rejected" }),
    },
  });
  await act(() =>
    wrapper.store.set(tableDensityAtom(context.tableId), "large")
  );
  await act(() => wrapper.button("Save changes").click());
  await settle();
  expect(wrapper.store.get(tableDensityAtom(context.tableId))).toBe("large");
  expect(document.body.textContent).toContain("Save rejected");
  expect(
    wrapper.container.querySelector('[aria-label="Unsaved changes"]')
  ).not.toBeNull();
});

it("keeps a colleague's shared view read-only while allowing a personal favorite and a copy", async () => {
  let updates = 0;
  const wrapper = await mountManager({
    allowViewSave: true,
    initialActiveViewId: favorite.id,
    views: [{ ...favorite, isSystem: false, canEdit: false, canDelete: false }],
    actions: {
      update: () => {
        updates++;
        return Promise.resolve({ success: true, data: favorite });
      },
    },
  });
  await act(() =>
    wrapper.store.set(tableDensityAtom(favorite.tableId), "large")
  );
  const save = wrapper.button("Save changes");
  expect(save.getAttribute("aria-disabled")).toBe("true");
  await act(() => save.click());
  expect(updates).toBe(0);
  expect(document.querySelector('button[aria-label="Delete view"]')).toBeNull();
  expect(wrapper.button("Save as new view")).toBeTruthy();
  expect(wrapper.button("Use this view on arrival")).toBeTruthy();
});

it("treats saved-view edit and deletion rights independently", async () => {
  const wrapper = await mountManager({
    allowViewSave: true,
    initialActiveViewId: favorite.id,
    views: [{ ...favorite, isSystem: false, canEdit: false, canDelete: true }],
  });
  expect(wrapper.button("Save changes").getAttribute("aria-disabled")).toBe(
    "true"
  );
  expect(wrapper.button("Delete view")).toBeTruthy();
});

it("starts from the host's default view and applies it again when chosen", async () => {
  const wrapper = await mountManager({
    views: [favorite],
    hostDefaultView: { density: "large" },
  });
  const density = () => wrapper.store.get(tableDensityAtom(favorite.tableId));
  expect(wrapper.button("Current View").textContent).toContain("Default view");
  expect(density()).toBe("large");
  const saved = Array.from(
    document.querySelectorAll<HTMLElement>("button")
  ).find((element) => element.textContent?.includes(favorite.name));
  await act(() => saved?.click());
  await settle();
  expect(density()).toBe("extra-small");
  await selectDefault(wrapper);
  expect(wrapper.button("Current View").textContent).toContain("Default view");
  expect(density()).toBe("large");
});
