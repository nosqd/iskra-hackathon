import type { ServiceSchema } from "moleculer";
import { requireModule } from "../../modules.js";
import { overview } from "./actions/overview.js";

export const analyticsService = {
  name: "analytics",
  dependencies: ["database"],
  hooks: { before: { "*": () => requireModule("control") } },
  actions: { overview },
} satisfies ServiceSchema;
