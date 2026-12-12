import { test } from "vitest";
import { layersSuite } from "../../../tests/layers-suite";
import {
  createLayerStack,
  LAYER_CSS_VARIABLES,
  LAYER_Z,
  layerZIndex,
  layerZIndexValue,
} from "./layers";

layersSuite(test, {
  createLayerStack,
  LAYER_CSS_VARIABLES,
  LAYER_Z,
  layerZIndex,
  layerZIndexValue,
});
