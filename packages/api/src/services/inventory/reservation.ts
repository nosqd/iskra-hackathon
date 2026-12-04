import {
  inventoryReserveResponseSchema,
  type InventoryReserveRequest,
  type InventoryReserveResponse,
} from "@iskra/shared";
import { Errors } from "moleculer";
import mongoose, { type ClientSession, type Types } from "mongoose";
import { InventoryAllocationModel } from "../../models/inventory-allocation.js";
import { InventoryItemModel } from "../../models/inventory-item.js";
import { OrderModel, type OrderItem } from "../../models/order.js";
import { ReservationModel } from "../../models/reservation.js";

export async function readAllocation(
  { orderId, operationId }: InventoryReserveRequest,
  session: ClientSession | null = null,
): Promise<InventoryReserveResponse | null> {
  const allocation = await InventoryAllocationModel.findOne({ orderId }).session(session).lean();
  if (!allocation) return null;
  if (allocation.operationId !== operationId) {
    throw new Errors.MoleculerClientError(
      "Inventory was already allocated for this order",
      409,
      "IDEMPOTENCY_CONFLICT",
    );
  }
  return inventoryReserveResponseSchema.parse({
    items: allocation.items.map(({ productId, ...quantities }) => ({
      productId: productId.toHexString(),
      ...quantities,
    })),
  });
}

async function allocateItem(orderId: Types.ObjectId, item: OrderItem, session: ClientSession) {
  const { productId, quantity } = item;
  const stock = await InventoryItemModel.findOne({ productId }).session(session).lean();
  const reserved = stock ? Math.min(quantity, stock.onHand - stock.reserved) : 0;
  if (stock && reserved > 0) {
    const update = await InventoryItemModel.updateOne(
      { _id: stock._id, onHand: stock.onHand, reserved: stock.reserved },
      { $inc: { reserved } },
      { session },
    ).catch((error: unknown) => {
      if (error instanceof mongoose.mongo.MongoServerError && error.code === 112) {
        throw new Errors.MoleculerClientError(
          "Inventory changed during allocation",
          409,
          "CONFLICT",
        );
      }
      throw error;
    });
    if (update.modifiedCount !== 1) {
      throw new Errors.MoleculerClientError("Inventory changed during allocation", 409, "CONFLICT");
    }
    await new ReservationModel({ orderId, productId, quantity: reserved }).save({ session });
  }
  return { productId, requested: quantity, reserved, shortage: quantity - reserved };
}

export async function reserveInventory(
  request: InventoryReserveRequest,
  session: ClientSession,
): Promise<InventoryReserveResponse> {
  if (!session.inTransaction()) throw new Error("Inventory allocation requires a transaction");

  const replay = await readAllocation(request, session);
  if (replay) return replay;

  const order = await OrderModel.findById(request.orderId).session(session).lean();
  if (!order) throw new Errors.MoleculerClientError("Order not found", 404, "NOT_FOUND");
  if (order.status !== "NEW") {
    throw new Errors.MoleculerClientError("Order cannot reserve stock", 409, "INVALID_TRANSITION");
  }
  if (await ReservationModel.exists({ orderId: order._id, status: "ACTIVE" }).session(session)) {
    throw new Errors.MoleculerClientError("Order already has active reservations", 409, "CONFLICT");
  }

  const items = [];
  for (const item of order.items.filter(({ type }) => type === "PRODUCT")) {
    items.push(await allocateItem(order._id, item, session));
  }

  await new InventoryAllocationModel({
    orderId: order._id,
    operationId: request.operationId,
    items,
  }).save({ session });

  return inventoryReserveResponseSchema.parse({
    items: items.map(({ productId, ...quantities }) => ({
      productId: productId.toHexString(),
      ...quantities,
    })),
  });
}
