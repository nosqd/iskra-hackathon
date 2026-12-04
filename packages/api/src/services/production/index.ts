import type { ServiceSchema } from "moleculer";
import { requireModule } from "../../modules.js";
import { complete } from "./actions/complete.js";
import { list, listForOrder } from "./actions/list.js";
import { read } from "./actions/read.js";

export const productionService = {
  name: "production",
  dependencies: ["database"],
  hooks: { before: { "*": () => requireModule("production") } },
  actions: { list, listForOrder, read, complete },
} satisfies ServiceSchema;
