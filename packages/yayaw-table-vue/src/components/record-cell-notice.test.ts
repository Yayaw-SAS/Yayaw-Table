import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineTableConfig } from "../config";
import type { RecordDetailsConfig } from "../record-details";
import RecordDetails from "./details/RecordDetails.vue";
import TableNotice from "./notice/TableNotice.vue";
import YayawDataTable from "./YayawDataTable.vue";

enableAutoUnmount(afterEach);

const rows = [
  { id: "1", name: "Acme", place: "Paris, France" },
  { id: "2", name: "Globex", place: "" },
];

describe("record cell, table notice and detail suggestion (Vue)", () => {
  it("draws the avatar and the second line around the value", async () => {
    const config = defineTableConfig({
      id: "organisations",
      columns: {
        definitions: [
          {
            id: "name",
            accessorKey: "name",
            header: "Name",
            type: "text",
            avatar: true,
            subtitleColumn: "place",
          },
          { id: "place", accessorKey: "place", header: "Place", type: "text" },
        ],
        visible: ["name"],
        order: ["name", "place"],
        mandatory: [],
      },
      translations: { namespace: "test", keys: {} },
      table: {
        syncUrl: false,
        notice: {
          text: "2 records need a review",
          action: { label: "Review", onClick: vi.fn() },
        },
      },
    });
    const wrapper = mount(YayawDataTable, {
      props: { tableType: "organisations", config, data: rows },
      attachTo: document.body,
    });
    await flushPromises();
    await vi.waitFor(() =>
      expect(wrapper.findAll("[data-record-cell]").length).toBe(2)
    );
    const cells = wrapper.findAll("[data-record-cell]");
    expect(cells[0]?.find(".yayaw-record-cell-title").text()).toBe("Acme");
    expect(cells[0]?.find(".yayaw-record-cell-subtitle").text()).toBe(
      "Paris, France"
    );
    expect(cells[0]?.find("[data-avatar]").exists()).toBe(true);
    expect(cells[1]?.find(".yayaw-record-cell-subtitle").exists()).toBe(false);
    expect(wrapper.find("[data-table-notice]").text()).toContain(
      "2 records need a review"
    );
  });

  it("runs the notice's action and hides it once dismissed", async () => {
    const onClick = vi.fn();
    const onDismiss = vi.fn();
    const wrapper = mount(TableNotice, {
      props: {
        config: {
          text: "Hello",
          dismissLabel: "Masquer",
          action: { label: "Fix", onClick },
          onDismiss,
        },
      },
    });
    await wrapper.find(".yayaw-notice-action").trigger("click");
    expect(onClick).toHaveBeenCalledOnce();
    await wrapper.find('[aria-label="Masquer"]').trigger("click");
    expect(onDismiss).toHaveBeenCalledOnce();
    expect(wrapper.find("[data-table-notice]").exists()).toBe(false);
  });

  it("offers the suggestion and the empty fields' action in the details", async () => {
    const onSuggestion = vi.fn();
    const onEmpty = vi.fn();
    const config: RecordDetailsConfig = {
      sections: [
        {
          id: "identity",
          title: "Identity",
          fields: [
            { id: "name", label: "Name" },
            { id: "siren", label: "SIREN" },
          ],
        },
      ],
      suggestion: () => ({
        id: "registry",
        title: "Found in the registry",
        description: "Acme SAS",
        applyLabel: "Apply",
        dismissLabel: "Not this one",
      }),
      onSuggestion,
      emptyAction: { label: "Add", onClick: onEmpty },
    };
    const wrapper = mount(RecordDetails, {
      props: {
        open: true,
        presentation: "inline",
        row: { id: "1", name: "Acme", siren: null },
        config,
        columns: [],
        locale: "en",
      },
      attachTo: document.body,
    });
    await flushPromises();
    const page = () => document.body;
    expect(
      page().querySelector("[data-detail-suggestion]")?.textContent
    ).toContain("Found in the registry");
    const empty = page().querySelectorAll<HTMLButtonElement>(
      ".yayaw-detail-empty-action"
    );
    expect(empty.length).toBe(1);
    expect(empty[0]?.getAttribute("aria-label")).toBe("Add : SIREN");
    empty[0]?.click();
    expect(onEmpty).toHaveBeenCalledWith(
      expect.objectContaining({
        field: expect.objectContaining({ id: "siren" }),
      })
    );
    page()
      .querySelector<HTMLButtonElement>("[data-detail-suggestion] button")
      ?.click();
    await flushPromises();
    expect(onSuggestion).toHaveBeenCalledWith(
      expect.objectContaining({ action: "apply" })
    );
    expect(page().querySelector("[data-detail-suggestion]")).toBeNull();
    wrapper.unmount();
  });
});
