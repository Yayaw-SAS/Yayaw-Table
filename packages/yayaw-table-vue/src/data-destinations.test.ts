import { it } from "vitest";
import { dataDestinationsSuite } from "../../../tests/data-destinations-suite";
import {
  connectorPushContext,
  dataDestinationQuery,
  groupDataDestinations,
  runDataDestination,
} from "./data-destinations";

dataDestinationsSuite(it, {
  connectorPushContext,
  dataDestinationQuery,
  groupDataDestinations,
  runDataDestination,
});
