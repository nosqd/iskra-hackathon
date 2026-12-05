import { emptyParamsSchema } from "@iskra/shared";
import { Errors, type ActionSchema } from "moleculer";
import { installationState } from "../../../modules.js";
import { zodParams } from "../../../validation.js";

export const storefront = {
  params: zodParams(emptyParamsSchema),
  async handler() {
    const { modules, setupRequired } = await installationState();
    if (setupRequired || !modules.includes("storefront")) {
      throw new Errors.MoleculerClientError("Storefront disabled", 403, "FORBIDDEN");
    }
    return {};
  },
} satisfies ActionSchema;
