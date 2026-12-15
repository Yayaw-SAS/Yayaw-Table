import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, expect, it } from "vitest";
import TableSelect from "./components/controls/TableSelect.vue";

enableAutoUnmount(afterEach);

it("shows the label of the new options when the value stays the same", async () => {
  const select = mount(TableSelect, {
    props: {
      label: "Sheet",
      modelValue: "0",
      options: [{ value: "0", label: "Summary" }],
    },
  });
  expect(select.find("[data-slot=select-trigger]").text()).toBe("Summary");
  await select.setProps({ options: [{ value: "0", label: "Home" }] });
  expect(select.find("[data-slot=select-trigger]").text()).toBe("Home");
  await select.setProps({ modelValue: "" });
  expect(select.find("[data-slot=select-trigger]").text()).toBe("Sheet");
});
