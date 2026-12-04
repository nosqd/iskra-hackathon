import { idParamsSchema, productRevisionSchema } from "@iskra/shared";
import type { ActionSchema, Context } from "moleculer";
import type { output } from "zod";
import { requireAccess, type RequestMeta } from "../../../auth.js";
import { zodParams } from "../../../validation.js";
import { changeProduct } from "../product.js";

const params = productRevisionSchema.extend(idParamsSchema.shape);

export const deactivate = {
  params: zodParams(params),
  handler(ctx: Context<output<typeof params>, RequestMeta>) {
    requireAccess(ctx.meta.user, "catalog:manage");
    return changeProduct(ctx.params.id, ctx.params.revision, { active: false });
  },
} satisfies ActionSchema;
