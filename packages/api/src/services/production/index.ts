import type { ServiceSchema } from "moleculer";
import { complete } from "./actions/complete.js";
import { list, listForOrder } from "./actions/list.js";
import { read } from "./actions/read.js";

export const productionService = {
  name: "production",
  dependencies: ["database"],
  actions: { list, listForOrder, read, complete },
} satisfies ServiceSchema;
