"use client";

import { createContext, type RefObject, useContext } from "react";

/**
 * @deprecated Surfaces declare their layer with `LayerProvider`, and lists
 * read their portal target with `useLayerContainer()`. A host that still
 * provides this context keeps working: `useLayerContainer()` falls back to it.
 */
const DrawerFormPortalContainerContext =
  createContext<RefObject<HTMLElement | null> | null>(null);

/** @deprecated Use `useLayerContainer()`. */
export function useDrawerFormPortalContainer(): RefObject<HTMLElement | null> | null {
  return useContext(DrawerFormPortalContainerContext);
}

export { DrawerFormPortalContainerContext };
