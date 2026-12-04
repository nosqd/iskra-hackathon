import type { ServiceSchema } from "moleculer";
import { read } from "./actions/read.js";

export const sessionService = {
  name: "session",
  dependencies: ["database"],
  actions: { read },
} satisfies ServiceSchema;
