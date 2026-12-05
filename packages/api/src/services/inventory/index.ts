import type { ServiceSchema } from "moleculer";
import { requireModule } from "../../modules.js";
import { check } from "./actions/check.js";
import { list } from "./actions/list.js";
import { reserve } from "./actions/reserve.js";
import { receive } from "./actions/receive.js";

export const inventoryService = {
  name: "inventory",
  dependencies: ["database"],
  hooks: { before: { "*": () => requireModule("inventory") } },
  actions: { list, check, reserve, receive },
} satisfies ServiceSchema;
