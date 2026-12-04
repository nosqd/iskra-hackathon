import { Errors } from "moleculer";
import type { ClientSession, Types } from "mongoose";
import { InventoryItemModel } from "../../models/inventory-item.js";
import type { OrderItem } from "../../models/order.js";
import { ReservationModel } from "../../models/reservation.js";

export async function receiveProduction(
  orderId: Types.ObjectId,
  productId: Types.ObjectId,
  quantity: number,
  session: ClientSession,
) {
  const stock = await InventoryItemModel.findOne({ productId }).session(session);
  if (!stock) {
    await new InventoryItemModel({ productId, onHand: quantity, reserved: quantity }).save({
      session,
    });
  } else {
    stock.onHand += quantity;
    stock.reserved += quantity;
    if (!Number.isSafeInteger(stock.onHand)) {
      throw new Errors.MoleculerClientError("Stock quantity is too large", 422, "VALIDATION_ERROR");
    }
    await stock.save({ session });
  }

  const reservation = await ReservationModel.findOne({
    orderId,
    productId,
    status: "ACTIVE",
  }).session(session);
  if (!reservation) {
    await new ReservationModel({ orderId, productId, quantity }).save({ session });
    return;
  }
  reservation.quantity += quantity;
  await reservation.save({ session });
}

export async function fullyReserved(
  orderId: Types.ObjectId,
  items: OrderItem[],
  session: ClientSession,
) {
  const reservations = await ReservationModel.find({ orderId, status: "ACTIVE" })
    .session(session)
    .lean();
  const byProduct = new Map(
    reservations.map(({ productId, quantity }) => [productId.toHexString(), quantity]),
  );
  return items
    .filter(({ type }) => type === "PRODUCT")
    .every(({ productId, quantity }) => byProduct.get(productId.toHexString()) === quantity);
}

export async function settleReservations(
  orderId: Types.ObjectId,
  consume: boolean,
  session: ClientSession,
) {
  const reservations = await ReservationModel.find({ orderId, status: "ACTIVE" }).session(session);
  for (const reservation of reservations) {
    const { productId, quantity } = reservation;
    const updated = await InventoryItemModel.updateOne(
      { productId, reserved: { $gte: quantity }, $expr: { $gte: ["$onHand", "$reserved"] } },
      { $inc: { reserved: -quantity, ...(consume ? { onHand: -quantity } : {}) } },
      { session },
    );
    if (!updated.modifiedCount) {
      throw new Errors.MoleculerClientError(
        "Stock does not match the reservation",
        409,
        "INSUFFICIENT_STOCK",
      );
    }
    reservation.status = consume ? "CONSUMED" : "RELEASED";
    await reservation.save({ session });
  }
}
