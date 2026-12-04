import { emptyParamsSchema, managedCatalogSchema } from "@iskra/shared";
import type { ActionSchema, Context } from "moleculer";
import { requireAccess, type RequestMeta } from "../../../auth.js";
import { ProductModel } from "../../../models/product.js";
import { zodParams } from "../../../validation.js";
import { toManagedProduct } from "../product.js";

export const manageList = {
  params: zodParams(emptyParamsSchema),
  async handler(ctx: Context<unknown, RequestMeta>) {
    requireAccess(ctx.meta.user, "catalog:manage");
    const products = await ProductModel.find().sort({ sku: 1 }).lean().exec();
    return managedCatalogSchema.parse(products.map(toManagedProduct));
  },
} satisfies ActionSchema;
