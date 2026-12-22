import { flushPromises } from "@vue/test-utils";
import { afterEach, expect, test, vi } from "vitest";
import { createSSRApp } from "vue";
import { renderToString } from "vue/server-renderer";
import RecordDetails from "./RecordDetails.vue";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

const page = () =>
  createSSRApp(RecordDetails, {
    canEdit: true,
    config: {
      presentation: "inline",
      sections: [
        {
          id: "main",
          title: "Main",
          fields: [{ id: "name", label: "Name", type: "text" }],
        },
      ],
    },
    form: { fields: [{ name: "name", label: "Name", type: "text" }] },
    locale: "en",
    row: { id: "1", name: "Ada Lovelace" },
    savePatch: () => Promise.resolve({ success: true }),
  });

test("a record page takes over its server HTML without a mismatch", async () => {
  // The server has neither document nor window.
  vi.stubGlobal("document", undefined);
  const html = await renderToString(page());
  vi.unstubAllGlobals();
  const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
  const host = document.createElement("div");
  host.innerHTML = html;
  document.body.append(host);
  const app = page();
  app.mount(host);
  await flushPromises();
  expect(warn.mock.calls).toEqual([]);
  expect(error.mock.calls).toEqual([]);
  expect(host.textContent).toContain("Ada Lovelace");
  app.unmount();
});
