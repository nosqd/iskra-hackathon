import { emptyParamsSchema, installationSchema } from "@iskra/shared";
import type { ActionSchema } from "moleculer";
import { installationState } from "../../../modules.js";
import { zodParams } from "../../../validation.js";

export const read = {
  params: zodParams(emptyParamsSchema),
  handler: async () => installationSchema.parse(await installationState()),
} satisfies ActionSchema;
