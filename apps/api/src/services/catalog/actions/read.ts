import { catalogReadResponseSchema, idParamsSchema, type PublicProduct } from "@project/shared";
import { Errors, type ActionSchema, type Context } from "moleculer";
import { ProductModel } from "../../../models/product.js";
import { toPublicProduct } from "../product.js";

export const read = {
  params: { $$strict: true, id: { type: "string", pattern: /^[0-9a-f]{24}$/ } },
  async handler(ctx: Context<{ id: string }>): Promise<PublicProduct> {
    const params = idParamsSchema.safeParse(ctx.params);
    if (!params.success) {
      throw new Errors.MoleculerClientError("Invalid request parameters", 422, "VALIDATION_ERROR");
    }
    const product = await ProductModel.findOne({ _id: params.data.id, active: true }).lean().exec();
    if (!product) {
      throw new Errors.MoleculerClientError("Product not found", 404, "NOT_FOUND");
    }
    return catalogReadResponseSchema.parse(toPublicProduct(product));
  },
} satisfies ActionSchema;
