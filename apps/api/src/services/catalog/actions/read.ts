import { catalogReadResponseSchema, idParamsSchema, type PublicProduct } from "@project/shared";
import { Errors, type ActionSchema, type Context } from "moleculer";
import type { output } from "zod";
import { ProductModel } from "../../../models/product.js";
import { zodParams } from "../../../validation.js";
import { toPublicProduct } from "../product.js";

export const read = {
  params: zodParams(idParamsSchema),
  async handler(ctx: Context<output<typeof idParamsSchema>>): Promise<PublicProduct> {
    const product = await ProductModel.findOne({ _id: ctx.params.id, active: true }).lean().exec();
    if (!product) {
      throw new Errors.MoleculerClientError("Product not found", 404, "NOT_FOUND");
    }
    return catalogReadResponseSchema.parse(toPublicProduct(product));
  },
} satisfies ActionSchema;
