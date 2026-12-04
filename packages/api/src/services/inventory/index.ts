import type { ServiceSchema } from "moleculer";
import { check } from "./actions/check.js";
import { list } from "./actions/list.js";

export const inventoryService = {
  name: "inventory",
  dependencies: ["database"],
  actions: { list, check },
} satisfies ServiceSchema;
