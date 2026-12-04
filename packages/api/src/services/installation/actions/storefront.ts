import { emptyParamsSchema } from "@iskra/shared";
import { Errors, type ActionSchema } from "moleculer";
import { moduleEnabled } from "../../../modules.js";
import { zodParams } from "../../../validation.js";

export const storefront = {
  params: zodParams(emptyParamsSchema),
  handler() {
    if (!moduleEnabled("storefront")) {
      throw new Errors.MoleculerClientError("Storefront disabled", 403, "FORBIDDEN");
    }
    return {};
  },
} satisfies ActionSchema;
