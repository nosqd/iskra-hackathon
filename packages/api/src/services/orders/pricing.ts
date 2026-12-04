import type { OrderItemInput } from "@iskra/shared";
import { Errors } from "moleculer";
import type { ClientSession } from "mongoose";
import { ProductModel } from "../../models/product.js";

export async function priceItems(input: OrderItemInput[], session: ClientSession) {
  const ids = input.map(({ productId }) => productId);
  const products = await ProductModel.find({ _id: { $in: ids }, active: true })
    .session(session)
    .exec();
  if (products.length !== ids.length) {
    throw new Errors.MoleculerClientError("Product not found", 404, "NOT_FOUND");
  }
  const byId = new Map(products.map((product) => [product.id, product]));
  const items = input.map(({ productId, quantity }) => {
    const product = byId.get(productId);
    if (!product) throw new Errors.MoleculerClientError("Product not found", 404, "NOT_FOUND");
    const lineTotalMinor = product.priceMinor * quantity;
    if (!Number.isSafeInteger(lineTotalMinor)) {
      throw new Errors.MoleculerClientError("Order amount is too large", 422, "VALIDATION_ERROR");
    }
    return {
      productId: product._id,
      sku: product.sku,
      name: product.name,
      type: product.type,
      quantity,
      unitPriceMinor: product.priceMinor,
      lineTotalMinor,
      shortageQuantity: 0,
    };
  });
  const totalMinor = items.reduce((sum, item) => sum + item.lineTotalMinor, 0);
  if (!Number.isSafeInteger(totalMinor)) {
    throw new Errors.MoleculerClientError("Order amount is too large", 422, "VALIDATION_ERROR");
  }

  return { items, totalMinor };
}
