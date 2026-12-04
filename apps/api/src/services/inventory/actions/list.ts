import {
  emptyParamsSchema,
  inventoryListResponseSchema,
  type InventoryListResponse,
} from "@project/shared";
import { Errors, type ActionSchema, type Context } from "moleculer";
import type { RequestMeta } from "../../../auth.js";
import { InventoryItemModel } from "../../../models/inventory-item.js";
import { ProductModel } from "../../../models/product.js";
import { requireInventoryRead } from "../access.js";
import { toInventoryItem } from "../stock.js";

export const list = {
  params: { $$strict: true },
  async handler(ctx: Context<Record<string, never>, RequestMeta>): Promise<InventoryListResponse> {
    requireInventoryRead(ctx.meta.user);
    if (!emptyParamsSchema.safeParse(ctx.params ?? {}).success) {
      throw new Errors.MoleculerClientError("Invalid request parameters", 422, "VALIDATION_ERROR");
    }

    const stock = await InventoryItemModel.find().sort({ productId: 1 }).lean().exec();
    const products = await ProductModel.find({
      _id: { $in: stock.map((item) => item.productId) },
      type: "PRODUCT",
    })
      .select("_id")
      .lean()
      .exec();
    const stockedIds = new Set(products.map((product) => product._id.toHexString()));

    return inventoryListResponseSchema.parse(
      stock.filter((item) => stockedIds.has(item.productId.toHexString())).map(toInventoryItem),
    );
  },
} satisfies ActionSchema;
