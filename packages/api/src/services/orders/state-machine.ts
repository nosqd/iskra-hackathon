import { canTransitionOrderStatus, type OrderStatus } from "@iskra/shared";
import { Errors } from "moleculer";
import type { ClientSession } from "mongoose";
import { OrderModel } from "../../models/order.js";

export function requireVersion(actual: number, expected: number) {
  if (actual !== expected) {
    throw new Errors.MoleculerClientError("Resource version has changed", 409, "VERSION_CONFLICT");
  }
}

export function requireTransition(from: OrderStatus, to: OrderStatus) {
  if (!canTransitionOrderStatus(from, to)) {
    throw new Errors.MoleculerClientError(
      "Order cannot change to the requested status",
      409,
      "INVALID_TRANSITION",
    );
  }
}

export async function loadOrder(id: string, session: ClientSession, version?: number) {
  const order = await OrderModel.findById(id).session(session);
  if (!order) throw new Errors.MoleculerClientError("Order not found", 404, "NOT_FOUND");
  if (version !== undefined) requireVersion(order.version, version);
  return order;
}
