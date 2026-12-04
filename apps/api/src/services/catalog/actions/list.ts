import {
  catalogListRequestSchema,
  catalogListResponseSchema,
  type CatalogListResponse,
} from "@project/shared";
import { Errors, type ActionSchema, type Context } from "moleculer";
import { ProductModel } from "../../../models/product.js";
import { toPublicProduct } from "../product.js";

export const list = {
  params: { $$strict: true },
  async handler(ctx: Context<Record<string, never>>): Promise<CatalogListResponse> {
    if (!catalogListRequestSchema.safeParse(ctx.params ?? {}).success) {
      throw new Errors.MoleculerClientError("Invalid request parameters", 422, "VALIDATION_ERROR");
    }
    const products = await ProductModel.find({ active: true }).sort({ sku: 1 }).lean().exec();
    return catalogListResponseSchema.parse(products.map(toPublicProduct));
  },
} satisfies ActionSchema;
