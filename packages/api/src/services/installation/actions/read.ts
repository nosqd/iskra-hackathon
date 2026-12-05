import { emptyParamsSchema, installationSchema, installationStateSchema } from "@iskra/shared";
import type { ActionSchema } from "moleculer";
import { installationState } from "../../../modules.js";
import { zodParams } from "../../../validation.js";

export const read = {
  params: zodParams(emptyParamsSchema),
  async handler() {
    const { modules } = await installationState();
    return installationSchema.parse({ modules });
  },
} satisfies ActionSchema;

export const state = {
  params: zodParams(emptyParamsSchema),
  handler: async () => installationStateSchema.parse(await installationState()),
} satisfies ActionSchema;
