import { describe, expect, it } from "bun:test";
import { historyStateFor, routerLocationFor } from "./history-url";

const url = (href: string): URL => new URL(href, "https://app.test");

describe("history URL writes", () => {
  it("mirrors the new query into a router's current location", () => {
    const state = { back: "/", current: "/action", forward: null, position: 3 };
    expect(
      historyStateFor(state, url("/action?t-q=echo#top"), "/action", "replace")
    ).toEqual({ ...state, current: "/action?t-q=echo#top" });
  });

  it("replaces the previous query and keeps the router's base out", () => {
    expect(
      routerLocationFor("/action?t-q=old", url("/app/action?t-q=new"), "/app/action")
    ).toBe("/action?t-q=new");
  });

  it("records the replaced location as back on a push", () => {
    const state = { back: null, current: "/hits?a=1", forward: "/x", position: 1 };
    expect(historyStateFor(state, url("/hits?a=2"), "/hits", "push")).toEqual({
      ...state,
      back: "/hits?a=1",
      current: "/hits?a=2",
      forward: null,
    });
  });

  it("keeps other states as they are", () => {
    const reactRouter = { usr: null, key: "k", idx: 2 };
    expect(historyStateFor(reactRouter, url("/a?q=1"), "/a", "replace")).toBe(
      reactRouter
    );
    expect(historyStateFor(null, url("/a?q=1"), "/a", "replace")).toBeNull();
    // Hash-mode router: its location is not this page's path.
    const hashMode = { current: "/contacts", position: 0 };
    expect(historyStateFor(hashMode, url("/?q=1#/contacts"), "/", "replace")).toBe(
      hashMode
    );
  });
});
