<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import { useLayerContainer, useLayerEntry, useLayerTarget, useLayerZIndex } from "../../composables/use-layer";
import { INLINE_PANEL_MIN_WIDTH } from "../../inline-edit";
import { inlinePanelOwns } from "../../inline-grid";
import type { LayerDismissReason } from "../../layers";

/** Long text and JSON open in a larger panel. */
const WIDE_PANEL_WIDTH = 420;
const VIEWPORT_MARGIN = 8;

const props = defineProps<{
  /** The cell the panel covers. */
  anchor: HTMLElement | null | undefined;
  /** Accessible name ("Edit Price"). */
  label: string;
  /** Keyboard reminder at the bottom. */
  hint?: string;
  wide?: boolean;
}>();
const emit = defineEmits<{
  /** Escape or a press outside, when the editor inside did not handle it. */
  dismiss: [reason: LayerDismissReason];
}>();

const target = useLayerTarget();
const host = useLayerContainer();
const zIndex = useLayerZIndex("popover");
const panel = ref<HTMLElement>();
const position = ref<{ top: number; left: number; width: number }>();
const minWidth = computed(() => (props.wide ? WIDE_PANEL_WIDTH : INLINE_PANEL_MIN_WIDTH));

/** Over its cell, at least 280 px wide, kept in the viewport (above the cell near the bottom). */
const place = (): void => {
  const anchor = props.anchor;
  if (!anchor) return;
  const rect = anchor.getBoundingClientRect();
  const viewportWidth = window.innerWidth || rect.right;
  const viewportHeight = window.innerHeight || rect.bottom;
  const width = Math.min(
    Math.max(minWidth.value, rect.width),
    Math.max(minWidth.value, viewportWidth - 2 * VIEWPORT_MARGIN)
  );
  const height = panel.value?.offsetHeight ?? 0;
  let top = rect.top;
  if (height && top + height > viewportHeight - VIEWPORT_MARGIN) {
    top = Math.max(VIEWPORT_MARGIN, rect.bottom - height);
  }
  let left = rect.left;
  if (left + width > viewportWidth - VIEWPORT_MARGIN) {
    left = Math.max(VIEWPORT_MARGIN, viewportWidth - VIEWPORT_MARGIN - width);
  }
  const origin = host.value?.getBoundingClientRect();
  position.value = origin
    ? { top: top - origin.top, left: left - origin.left, width }
    : { top, left, width };
};
place();
let frame: number | undefined;
onMounted(async () => {
  place();
  await nextTick();
  frame = typeof requestAnimationFrame === "function" ? requestAnimationFrame(place) : undefined;
  window.addEventListener("resize", place);
  window.addEventListener("scroll", place, true);
});
onBeforeUnmount(() => {
  if (frame !== undefined) cancelAnimationFrame(frame);
  window.removeEventListener("resize", place);
  window.removeEventListener("scroll", place, true);
});
useLayerEntry(ref(true), {
  dismiss: (reason) => emit("dismiss", reason),
  contains: (node) => inlinePanelOwns(panel.value, node) || Boolean(props.anchor?.contains(node as Node)),
});
const style = computed(() => ({
  position: host.value ? ("absolute" as const) : ("fixed" as const),
  top: `${position.value?.top ?? 0}px`,
  left: `${position.value?.left ?? 0}px`,
  width: `${position.value?.width ?? minWidth.value}px`,
  zIndex: zIndex,
}));
defineExpose({ place });
</script>

<template>
  <Teleport :to="target">
    <div
      ref="panel"
      class="yayaw-inline-panel"
      data-inline-panel=""
      role="dialog"
      :aria-label="label"
      :style="style"
    >
      <slot />
      <p v-if="hint" class="yayaw-inline-panel-hint" data-inline-panel-hint="">{{ hint }}</p>
    </div>
  </Teleport>
</template>
