import { idempotencyKeySchema, inventoryReceiptSchema, type InventoryReceipt } from "@iskra/shared";
import { Errors, type ActionSchema, type Context } from "moleculer";
import mongoose from "mongoose";
import { requireAccess, type RequestMeta } from "../../../auth.js";
import { InventoryItemModel } from "../../../models/inventory-item.js";
import { InventoryReceiptModel } from "../../../models/inventory-receipt.js";
import { ProductModel } from "../../../models/product.js";
import { parseRequest, zodParams } from "../../../validation.js";
import { toInventoryItem } from "../stock.js";

export const receive = {
  params: zodParams(inventoryReceiptSchema),
  async handler(ctx: Context<InventoryReceipt, RequestMeta>) {
    const { id: actorId } = requireAccess(ctx.meta.user, "inventory:manage");
    const key = parseRequest(idempotencyKeySchema, ctx.meta.idempotencyKey);
    const { productId, quantity } = ctx.params;

    async function apply() {
      return mongoose.connection.transaction(async (session) => {
        const previous = await InventoryReceiptModel.findOne({ actorId, key }).session(session);
        if (previous) {
          if (previous.productId.toHexString() !== productId || previous.quantity !== quantity)
            throw new Errors.MoleculerClientError(
              "Receipt key already used",
              409,
              "IDEMPOTENCY_CONFLICT",
            );
          return toInventoryItem(previous);
        }
        const product = await ProductModel.findById(productId).select("type").session(session);
        if (!product) throw new Errors.MoleculerClientError("Product not found", 404, "NOT_FOUND");
        if (product.type !== "PRODUCT")
          throw new Errors.MoleculerClientError(
            "Only physical products can be received",
            422,
            "PHYSICAL_STOCK_REQUIRED",
          );

        const existing = await InventoryItemModel.findOne({ productId }).session(session);
        const stock = existing ?? new InventoryItemModel({ productId });
        stock.onHand += quantity;
        if (!Number.isSafeInteger(stock.onHand))
          throw new Errors.MoleculerClientError(
            "Stock quantity is too large",
            422,
            "STOCK_QUANTITY_LIMIT",
          );
        await stock.save({ session });
        await new InventoryReceiptModel({
          actorId,
          key,
          productId,
          quantity,
          onHand: stock.onHand,
          reserved: stock.reserved,
        }).save({ session });
        return toInventoryItem(stock);
      });
    }

    try {
      return await apply();
    } catch (error) {
      if (!(error instanceof mongoose.mongo.MongoServerError) || error.code !== 11000) throw error;
      return apply();
    }
  },
} satisfies ActionSchema;
