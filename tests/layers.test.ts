import { test } from "bun:test";
import {
  createLayerStack,
  LAYER_CSS_VARIABLES,
  LAYER_Z,
  layerZIndex,
  layerZIndexValue,
} from "../src/components/ui/yayaw-table/utils/layers";
import { layersSuite } from "./layers-suite";

layersSuite(test, {
  createLayerStack,
  LAYER_CSS_VARIABLES,
  LAYER_Z,
  layerZIndex,
  layerZIndexValue,
});
