import type { ServiceSchema } from "moleculer";
import { read } from "./actions/read.js";

export const healthService = {
  name: "health",
  actions: { read },
} satisfies ServiceSchema;
