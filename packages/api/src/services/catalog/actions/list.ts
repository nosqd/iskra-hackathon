import {
  catalogListRequestSchema,
  catalogListResponseSchema,
  type CatalogListResponse,
} from "@iskra/shared";
import type { ActionSchema, Context } from "moleculer";
import { requireAccess, type RequestMeta } from "../../../auth.js";
import { ProductModel } from "../../../models/product.js";
import { requireModule } from "../../../modules.js";
import { zodParams } from "../../../validation.js";
import { toPublicProduct } from "../product.js";

async function activeProducts(): Promise<CatalogListResponse> {
  const products = await ProductModel.find({ active: true }).sort({ sku: 1 }).lean().exec();
  return catalogListResponseSchema.parse(products.map(toPublicProduct));
}

export const list = {
  params: zodParams(catalogListRequestSchema),
  handler() {
    requireModule("storefront", "public");
    return activeProducts();
  },
} satisfies ActionSchema;

export const workspaceList = {
  params: zodParams(catalogListRequestSchema),
  handler(ctx: Context<unknown, RequestMeta>) {
    requireAccess(ctx.meta.user, "catalog:read");
    return activeProducts();
  },
} satisfies ActionSchema;
