import type { ServiceSchema } from "moleculer";
import { check } from "./actions/check.js";
import { list } from "./actions/list.js";
import { reserve } from "./actions/reserve.js";

export const inventoryService = {
  name: "inventory",
  dependencies: ["database"],
  actions: { list, check, reserve },
} satisfies ServiceSchema;
