import type { PublicProduct } from "@project/shared";
import type { Types } from "mongoose";
import type { Product } from "../../models/product.js";

export function toPublicProduct(product: Product & { _id: Types.ObjectId }): PublicProduct {
  return {
    id: product._id.toHexString(),
    sku: product.sku,
    name: product.name,
    description: product.description,
    type: product.type,
    priceMinor: product.priceMinor,
  };
}
