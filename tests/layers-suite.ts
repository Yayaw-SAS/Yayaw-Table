import assert from "node:assert/strict";
import type * as Layers from "../src/components/ui/yayaw-table/utils/layers";

type Test = (name: string, run: () => void | Promise<void>) => void;

/** The layer scale and stack, run against the React source and its Vue copy. */
export type LayersApi = Pick<
  typeof Layers,
  | "createLayerStack"
  | "LAYER_CSS_VARIABLES"
  | "LAYER_Z"
  | "layerZIndex"
  | "layerZIndexValue"
>;

export function layersSuite(test: Test, layers: LayersApi): void {
  const {
    createLayerStack,
    LAYER_CSS_VARIABLES,
    LAYER_Z,
    layerZIndex,
    layerZIndexValue,
  } = layers;

  test("orders the scale sticky < header < overlay < surface < popover < toast < tooltip", () => {
    const order = [
      LAYER_Z.sticky,
      LAYER_Z.header,
      LAYER_Z.overlay,
      LAYER_Z.surface,
      LAYER_Z.popover,
      LAYER_Z.toast,
      LAYER_Z.tooltip,
    ];
    assert.deepEqual(order, [10, 20, 40, 50, 60, 70, 80]);
    assert.equal(LAYER_CSS_VARIABLES["--z-popover"], "60");
  });

  test("puts nested surfaces 10 apart with their veil just below", () => {
    assert.equal(layerZIndex("surface", 0), 50);
    assert.equal(layerZIndex("surface", 1), 60);
    assert.equal(layerZIndex("surface", 3), 80);
    assert.equal(layerZIndex("overlay", 2), 69);
    assert.equal(layerZIndex("sticky", 4), 10);
    assert.equal(
      layerZIndexValue("surface", 2),
      "calc(var(--z-surface, 50) + 20)"
    );
    assert.equal(layerZIndexValue("popover"), "var(--z-popover, 60)");
    assert.equal(
      layerZIndexValue("overlay", 1),
      "calc(var(--z-surface, 50) + 9)"
    );
  });

  test("closes one managed layer at a time on Escape, top first", () => {
    const stack = createLayerStack();
    const closed: string[] = [];
    const releaseDrawer = stack.register({
      id: "drawer",
      kind: "surface",
      depth: 0,
      dismiss: () => closed.push("drawer"),
    });
    const releaseModal = stack.register({
      id: "modal",
      kind: "surface",
      depth: 1,
      dismiss: () => closed.push("modal"),
    });
    const escapeKey = {
      key: "Escape",
      defaultPrevented: false,
    } as KeyboardEvent;
    let prevented = 0;
    Object.assign(escapeKey, {
      preventDefault: () => {
        prevented += 1;
      },
      stopPropagation: () => undefined,
    });
    stack.handleKeyDown(escapeKey);
    assert.deepEqual(closed, ["modal"]);
    assert.equal(prevented, 1);
    releaseModal();
    stack.handleKeyDown(escapeKey);
    assert.deepEqual(closed, ["modal", "drawer"]);
    releaseDrawer();
    assert.equal(stack.top(), undefined);
  });

  test("lets a list its primitive closes cover the surface below it", () => {
    const stack = createLayerStack();
    const closed: string[] = [];
    stack.register({
      id: "drawer",
      kind: "surface",
      depth: 0,
      dismiss: () => closed.push("drawer"),
    });
    const releaseList = stack.register({
      id: "list",
      kind: "popover",
      depth: 0,
    });
    assert.equal(stack.isTop("drawer"), false);
    assert.equal(stack.dismissTop("escape"), false);
    assert.deepEqual(closed, []);
    releaseList();
    assert.equal(stack.isTop("drawer"), true);
  });

  test("closes the lists below when a surface opens", () => {
    const stack = createLayerStack();
    const closed: string[] = [];
    stack.register({
      id: "list",
      kind: "popover",
      depth: 0,
      dismiss: (reason) => closed.push(`list:${reason}`),
    });
    stack.register({ id: "panel", kind: "surface", depth: 1 });
    assert.deepEqual(closed, ["list:covered"]);
  });

  test("closes only the top layer on a press outside it", () => {
    const stack = createLayerStack();
    const closed: string[] = [];
    const inside = { id: "inside" } as unknown as Node;
    stack.register({
      id: "editor",
      kind: "popover",
      depth: 0,
      contains: (node) => node === inside,
      dismiss: (reason) => closed.push(reason),
    });
    stack.handlePointerDown({ target: inside } as unknown as PointerEvent);
    assert.deepEqual(closed, []);
    stack.handlePointerDown({
      target: { id: "outside" },
    } as unknown as PointerEvent);
    assert.deepEqual(closed, ["outside"]);
  });

  test("gives the focus back to the element that opened a layer", () => {
    const trigger = document.createElement("button");
    const field = document.createElement("input");
    document.body.append(trigger, field);
    trigger.focus();
    const stack = createLayerStack(document);
    const release = stack.register({
      id: "menu",
      kind: "popover",
      depth: 0,
      contains: (node) => node === field,
    });
    field.focus();
    release();
    assert.equal(document.activeElement, trigger);
    trigger.remove();
    field.remove();
  });
}
