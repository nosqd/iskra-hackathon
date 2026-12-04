import type { ServiceSchema } from "moleculer";
import { overview } from "./actions/overview.js";

export const analyticsService = {
  name: "analytics",
  dependencies: ["database"],
  actions: { overview },
} satisfies ServiceSchema;
