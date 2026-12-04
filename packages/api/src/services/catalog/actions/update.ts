import { idParamsSchema, productUpdateSchema } from "@iskra/shared";
import type { ActionSchema, Context } from "moleculer";
import type { output } from "zod";
import { requireAccess, type RequestMeta } from "../../../auth.js";
import { zodParams } from "../../../validation.js";
import { changeProduct, handleProductWriteError } from "../product.js";

const params = productUpdateSchema.extend(idParamsSchema.shape);

export const update = {
  params: zodParams(params),
  async handler(ctx: Context<output<typeof params>, RequestMeta>) {
    requireAccess(ctx.meta.user, "catalog:manage");
    const { id, revision, ...fields } = ctx.params;
    try {
      return await changeProduct(id, revision, fields);
    } catch (error) {
      return handleProductWriteError(error);
    }
  },
} satisfies ActionSchema;
