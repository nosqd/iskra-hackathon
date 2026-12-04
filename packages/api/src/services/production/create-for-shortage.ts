import {
  objectIdSchema,
  quantitySchema,
  timestampSchema,
  type ProductionTask,
} from "@iskra/shared";
import { Errors } from "moleculer";
import type { ClientSession } from "mongoose";
import { z } from "zod";
import { OrderModel } from "../../models/order.js";
import { activeProductionStatuses, ProductionTaskModel } from "../../models/production-task.js";
import { parseRequest } from "../../validation.js";
import { toProductionTask } from "./task.js";

const shortageSchema = z.strictObject({
  orderId: objectIdSchema,
  productId: objectIdSchema,
  shortage: quantitySchema,
  confirmedDueAt: timestampSchema,
});

export async function createForShortage(
  input: z.input<typeof shortageSchema>,
  session: ClientSession,
): Promise<ProductionTask> {
  if (!session.inTransaction()) throw new Error("Production planning requires a transaction");

  const { orderId, productId, shortage, confirmedDueAt } = parseRequest(shortageSchema, input);
  const order = await OrderModel.findById(orderId).select("items status").session(session).lean();
  if (!order) throw new Errors.MoleculerClientError("Order not found", 404, "NOT_FOUND");
  if (order.status !== "NEW" && order.status !== "CONFIRMED" && order.status !== "IN_PRODUCTION") {
    throw new Errors.MoleculerClientError(
      "Order cannot enter production",
      409,
      "INVALID_TRANSITION",
    );
  }

  const item = order.items.find((line) => line.productId.toHexString() === productId);
  if (!item || item.type !== "PRODUCT" || shortage > item.quantity) {
    throw new Errors.MoleculerClientError("Invalid production shortage", 422, "VALIDATION_ERROR");
  }

  const dueAt = new Date(confirmedDueAt);
  const now = new Date();
  const task = await ProductionTaskModel.findOneAndUpdate(
    { orderId, productId, status: { $in: activeProductionStatuses } },
    {
      $setOnInsert: {
        orderId,
        productId,
        quantity: shortage,
        dueAt,
        status: "PENDING",
        createdAt: now,
        updatedAt: now,
      },
    },
    { upsert: true, returnDocument: "after", runValidators: true, timestamps: false, session },
  ).lean();
  if (!task) throw new Error("Production task was not saved");

  if (task.quantity !== shortage || task.dueAt.getTime() !== dueAt.getTime()) {
    throw new Errors.MoleculerClientError(
      "Active production task has a different quantity or due date",
      409,
      "CONFLICT",
    );
  }
  return toProductionTask(task);
}
