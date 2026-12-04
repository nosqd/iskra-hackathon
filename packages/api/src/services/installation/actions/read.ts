import { emptyParamsSchema, installationSchema } from "@iskra/shared";
import type { ActionSchema } from "moleculer";
import { enabledModules } from "../../../modules.js";
import { zodParams } from "../../../validation.js";

export const read = {
  params: zodParams(emptyParamsSchema),
  handler: () => installationSchema.parse({ modules: enabledModules() }),
} satisfies ActionSchema;
