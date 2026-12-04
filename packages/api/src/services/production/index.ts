import type { ServiceSchema } from "moleculer";
import { list } from "./actions/list.js";
import { read } from "./actions/read.js";

export const productionService = {
  name: "production",
  dependencies: ["database"],
  actions: { list, read },
} satisfies ServiceSchema;
