import type { OrderItemInput } from "@iskra/shared";
import { invalidOrder } from "./validation.js";
import type { ClientSession } from "mongoose";
import { ProductModel } from "../../models/product.js";

export async function priceItems(input: OrderItemInput[], session: ClientSession) {
  const ids = input.map(({ productId }) => productId);
  const products = await ProductModel.find({ _id: { $in: ids }, active: true })
    .session(session)
    .exec();
  const byId = new Map(products.map((product) => [product.id, product]));
  const items = input.map(({ productId, quantity }, row) => {
    const product = byId.get(productId);
    if (!product) throw invalidOrder([{ reason: "productId", row }]);
    const lineTotalMinor = product.priceMinor * quantity;
    if (!Number.isSafeInteger(lineTotalMinor)) {
      throw invalidOrder([{ reason: "quantity", row }]);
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
    throw invalidOrder([{ reason: "total" }]);
  }

  return { items, totalMinor };
}
