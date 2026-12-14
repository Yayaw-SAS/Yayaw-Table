/**
 * Writes the table's state to the page URL through the History API, shared by
 * the React and Vue editions (synced to Vue).
 *
 * A host router may keep the location it believes current in
 * `history.state`. Vue Router does (`state.current`), and rewrites the current
 * entry with it before pushing the next page: a URL written behind its back is
 * lost, so Back from a record returns to the list without its search, filters
 * or page. The written location is therefore mirrored into that key when the
 * state holds one for this page. Other routers' states are kept as they are.
 */

type RouterHistoryState = Record<string, unknown> & { current: string };

const PATH_END = /[?#]/;

const routerState = (state: unknown): RouterHistoryState | undefined =>
  state !== null &&
  typeof state === "object" &&
  typeof (state as { current?: unknown }).current === "string"
    ? (state as RouterHistoryState)
    : undefined;

/**
 * The router's location for `url`: its own path (base excluded) with the new
 * query and hash. `undefined` when `current` does not name this page, as with a
 * hash-mode router, whose location lives in the fragment.
 */
export function routerLocationFor(
  current: string,
  url: URL,
  pathname: string
): string | undefined {
  if (!current.startsWith("/")) {
    return;
  }
  const end = current.search(PATH_END);
  const path = end === -1 ? current : current.slice(0, end);
  if (!pathname.endsWith(path)) {
    return;
  }
  return `${path}${url.search}${url.hash}`;
}

/** The history state to store with `url`, given the entry's current state. */
export function historyStateFor(
  state: unknown,
  url: URL,
  pathname: string,
  mode: "push" | "replace"
): unknown {
  const router = routerState(state);
  if (!router) {
    return state;
  }
  const location = routerLocationFor(router.current, url, pathname);
  if (location === undefined) {
    return state;
  }
  return mode === "push"
    ? { ...router, back: router.current, current: location, forward: null }
    : { ...router, current: location };
}

/** Replaces (default) or pushes the current history entry with `url`. */
export function writeHistoryUrl(
  url: URL,
  mode: "push" | "replace" = "replace"
): void {
  if (typeof window === "undefined") {
    return;
  }
  const state = historyStateFor(
    window.history.state,
    url,
    window.location.pathname,
    mode
  );
  if (mode === "push") {
    window.history.pushState(state, "", url);
  } else {
    window.history.replaceState(state, "", url);
  }
}
