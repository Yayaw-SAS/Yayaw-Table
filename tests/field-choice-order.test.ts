import { expect, test } from "bun:test";
import { defineTableConfig as defineVueConfig } from "../packages/yayaw-table-vue/src/config";
import { sortByLabel as sortVueChoices } from "../packages/yayaw-table-vue/src/table-contracts";
import { defineTableConfig as defineReactConfig } from "../src/components/ui/yayaw-table/config/helpers";
import { resolveTableCatalogueConfig } from "../src/components/ui/yayaw-table/hooks/use-table-config";
import { sortByLabel as sortReactChoices } from "../src/components/ui/yayaw-table/utils/table-contracts";

for (const [framework, sort] of [
  ["React", sortReactChoices],
  ["Vue", sortVueChoices],
] as const) {
  test(`${framework} field choices respect the threshold and explicit order`, () => {
    const choices = [
      { header: "Zèbre" },
      { header: "Équipe" },
      { header: "Agence" },
    ];
    const label = (choice: (typeof choices)[number]) => choice.header;
    expect(sort(choices, label, "fr", 3)).toEqual(choices);
    expect(sort(choices, label, "fr", 2)).toEqual([
      choices[2],
      choices[1],
      choices[0],
    ]);
    expect(sort(choices, label, "fr", "configured")).toEqual(choices);
    expect(sort(choices, label, "fr", "alphabetical").map(label)).toEqual([
      "Agence",
      "Équipe",
      "Zèbre",
    ]);
    expect(choices.map(label)).toEqual(["Zèbre", "Équipe", "Agence"]);
  });
}

test("both table configurations keep an explicit field order preference", () => {
  const input = {
    id: "field-order",
    columns: {
      definitions: [{ id: "name", header: "Name", type: "text" as const }],
      mandatory: [],
      order: ["name"],
      visible: ["name"],
    },
    table: { fieldChoiceOrder: "configured" as const },
    translations: { keys: {}, namespace: "field-order" },
  };
  expect(
    resolveTableCatalogueConfig(defineReactConfig(input)).table.fieldChoiceOrder
  ).toBe("configured");
  expect(defineVueConfig(input).table.fieldChoiceOrder).toBe("configured");
});
