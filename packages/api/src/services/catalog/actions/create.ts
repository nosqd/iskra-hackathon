import { productInputSchema, type ProductInput } from "@iskra/shared";
import type { ActionSchema, Context } from "moleculer";
import { requireAccess, type RequestMeta } from "../../../auth.js";
import { ProductModel } from "../../../models/product.js";
import { zodParams } from "../../../validation.js";
import { handleProductWriteError, toManagedProduct } from "../product.js";

export const create = {
  params: zodParams(productInputSchema),
  async handler(ctx: Context<ProductInput, RequestMeta>) {
    requireAccess(ctx.meta.user, "catalog:manage");
    try {
      return toManagedProduct(await ProductModel.create({ ...ctx.params, active: true }));
    } catch (error) {
      return handleProductWriteError(error);
    }
  },
} satisfies ActionSchema;
