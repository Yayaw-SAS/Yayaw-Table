import { test } from "bun:test";
import {
  connectorPushContext,
  dataDestinationQuery,
  groupDataDestinations,
  runDataDestination,
} from "../src/components/ui/yayaw-table/utils/data-destinations";
import { dataDestinationsSuite } from "./data-destinations-suite";

dataDestinationsSuite(test, {
  connectorPushContext,
  dataDestinationQuery,
  groupDataDestinations,
  runDataDestination,
});
