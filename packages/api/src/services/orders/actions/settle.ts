import { orderSchema, versionedIdParamsSchema, type VersionedIdParams } from "@iskra/shared";
import { Errors, type ActionSchema, type Context } from "moleculer";
import type { ClientSession, Types } from "mongoose";
import type { RequestMeta } from "../../../auth.js";
import { ProductionTaskModel } from "../../../models/production-task.js";
import { zodParams } from "../../../validation.js";
import { fullyReserved, settleReservations } from "../../inventory/settlement.js";
import { appendOrderEvent } from "../audit.js";
import { runMutation } from "../mutation.js";
import { toOrder } from "../order.js";
import { loadOrder, requireTransition } from "../state-machine.js";

async function cancelPendingTasks(orderId: Types.ObjectId, session: ClientSession) {
  if (await ProductionTaskModel.exists({ orderId, status: "IN_PROGRESS" }).session(session)) {
    throw new Errors.MoleculerClientError(
      "Cannot cancel while production is running",
      409,
      "PRODUCTION_RUNNING",
    );
  }
  await ProductionTaskModel.updateMany(
    { orderId, status: "PENDING" },
    { $set: { status: "CANCELLED" }, $inc: { version: 1 } },
    { session },
  );
}

function settleOrder(
  ctx: Context<VersionedIdParams, RequestMeta>,
  status: "CANCELLED" | "COMPLETED",
) {
  const consume = status === "COMPLETED";
  return runMutation(
    ctx,
    consume ? "orders.complete" : "orders.cancel",
    "orders:manage",
    orderSchema,
    async ({ session, actor, operationId }) => {
      const { id, version } = ctx.params;
      const order = await loadOrder(id, session, version);
      const previousStatus = order.status;
      requireTransition(previousStatus, status);

      if (consume && !(await fullyReserved(order._id, order.items, session))) {
        throw new Errors.MoleculerClientError(
          "Order is not fully reserved",
          409,
          "INSUFFICIENT_STOCK",
        );
      }
      if (!consume) await cancelPendingTasks(order._id, session);
      await settleReservations(order._id, consume, session);

      order.status = status;
      order.version += 1;
      await order.save({ session });
      await appendOrderEvent(session, {
        orderId: order._id,
        actor,
        operationId,
        action: status,
        status,
        previousStatus,
        changedFields: ["status"],
      });
      return { orderId: id, response: toOrder(order) };
    },
  );
}

export const cancel = {
  params: zodParams(versionedIdParamsSchema),
  tracing: false,
  handler: (ctx: Context<VersionedIdParams, RequestMeta>) => settleOrder(ctx, "CANCELLED"),
} satisfies ActionSchema;

export const complete = {
  params: zodParams(versionedIdParamsSchema),
  tracing: false,
  handler: (ctx: Context<VersionedIdParams, RequestMeta>) => settleOrder(ctx, "COMPLETED"),
} satisfies ActionSchema;
