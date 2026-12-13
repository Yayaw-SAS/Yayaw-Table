<script setup lang="ts">
import { TooltipArrow, TooltipContent, TooltipPortal, TooltipProvider, TooltipRoot, TooltipTrigger, useForwardExpose } from "reka-ui";
import { useLayerTarget } from "../../composables/use-layer";

const layerTarget = useLayerTarget();

defineOptions({ inheritAttrs: false });
defineProps<{ label?: string; delayDuration?: number; disableHoverableContent?: boolean }>();
// Expose the actual trigger to preserve composed menu anchors and events.
// Only keyboard focus opens the tooltip: a focus returned by a closing dialog
// or menu leaves it closed, so it never covers the rows around its trigger.
const { forwardRef } = useForwardExpose();
</script>

<template>
  <TooltipProvider
    :delay-duration="delayDuration ?? 0"
    :disable-hoverable-content="disableHoverableContent"
    :skip-delay-duration="disableHoverableContent ? 0 : undefined"
    ignore-non-keyboard-focus
  >
    <TooltipRoot :disabled="!label">
      <TooltipTrigger :ref="forwardRef" data-slot="tooltip-trigger" as-child v-bind="$attrs"><slot /></TooltipTrigger>
      <TooltipPortal :to="layerTarget">
        <TooltipContent data-slot="tooltip-content" class="yayaw-tooltip" :class="{ 'yayaw-tooltip-passive': disableHoverableContent }" side="top" :side-offset="4" :collision-padding="8">
          {{ label }}
          <TooltipArrow class="yayaw-tooltip-arrow" />
        </TooltipContent>
      </TooltipPortal>
    </TooltipRoot>
  </TooltipProvider>
</template>
