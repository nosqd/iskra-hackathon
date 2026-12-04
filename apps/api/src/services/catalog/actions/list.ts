import {
  catalogListRequestSchema,
  catalogListResponseSchema,
  type CatalogListResponse,
} from "@project/shared";
import type { ActionSchema } from "moleculer";
import { ProductModel } from "../../../models/product.js";
import { zodParams } from "../../../validation.js";
import { toPublicProduct } from "../product.js";

export const list = {
  params: zodParams(catalogListRequestSchema),
  async handler(): Promise<CatalogListResponse> {
    const products = await ProductModel.find({ active: true }).sort({ sku: 1 }).lean().exec();
    return catalogListResponseSchema.parse(products.map(toPublicProduct));
  },
} satisfies ActionSchema;
