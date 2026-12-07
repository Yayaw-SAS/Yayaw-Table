import { it } from "vitest";
import { viewConfigSuite } from "../../../tests/view-config-suite";
import {
  canonicalViewConfig,
  copyJson,
  jsonPath,
  newViewDisplayConfig,
  sanitizeViewConfig,
  VIEW_CONFIG_KEYS,
  VIEW_CONFIG_LIMITS,
  VIEW_FILTER_OPERATORS,
} from "./view-config";

viewConfigSuite(it, {
  canonicalViewConfig,
  copyJson,
  jsonPath,
  newViewDisplayConfig,
  sanitizeViewConfig,
  VIEW_CONFIG_KEYS,
  VIEW_CONFIG_LIMITS,
  VIEW_FILTER_OPERATORS,
});
