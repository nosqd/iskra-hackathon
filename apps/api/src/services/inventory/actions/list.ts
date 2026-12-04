import {
  emptyParamsSchema,
  inventoryListResponseSchema,
  type InventoryListResponse,
} from "@project/shared";
import type { ActionSchema, Context } from "moleculer";
import { requireAccess, type RequestMeta } from "../../../auth.js";
import { InventoryItemModel } from "../../../models/inventory-item.js";
import { ProductModel } from "../../../models/product.js";
import { zodParams } from "../../../validation.js";
import { toInventoryItem } from "../stock.js";

export const list = {
  params: zodParams(emptyParamsSchema),
  async handler(ctx: Context<Record<string, never>, RequestMeta>): Promise<InventoryListResponse> {
    requireAccess(ctx.meta.user, "inventory:read");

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
