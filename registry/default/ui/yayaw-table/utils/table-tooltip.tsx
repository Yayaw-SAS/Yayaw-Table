"use client";

import type { ComponentProps, ReactElement } from "react";
import {
  Tooltip,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { TooltipContent } from "../components/layers/layered-content";

/** Forward trigger props so menus and tooltips share one accessible button. */
export function TableTooltip({
  children,
  delay,
  disableHoverablePopup,
  label,
  ...props
}: Omit<ComponentProps<typeof TooltipTrigger>, "children" | "render"> & {
  children: ReactElement;
  disableHoverablePopup?: boolean;
  label: string;
}) {
  return (
    <TooltipProvider
      delay={delay}
      timeout={disableHoverablePopup ? 0 : undefined}
    >
      <Tooltip disableHoverablePopup={disableHoverablePopup}>
        <TooltipTrigger render={children} {...props} />
        <TooltipContent
          className={disableHoverablePopup ? "pointer-events-none" : undefined}
        >
          {label}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
