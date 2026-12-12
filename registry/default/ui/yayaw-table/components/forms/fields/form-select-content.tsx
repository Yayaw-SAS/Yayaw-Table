"use client";

import type { ComponentProps } from "react";
import { SelectContent } from "../../layers/layered-content";

/**
 * Form-layer select dropdown content. It is the table's layered
 * `SelectContent`: inside a drawer or modal it portals into that surface
 * (`useLayerContainer`) and opens under its trigger.
 */
export function FormSelectContent(props: ComponentProps<typeof SelectContent>) {
  return <SelectContent {...props} />;
}
