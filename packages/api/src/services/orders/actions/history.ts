import { idParamsSchema, orderHistoryResponseSchema, type OrderEvent } from "@iskra/shared";
import { Errors, type ActionSchema, type Context } from "moleculer";
import { requireAccess, type RequestMeta } from "../../../auth.js";
import { OrderEventModel } from "../../../models/order-event.js";
import { OrderModel } from "../../../models/order.js";
import { zodParams } from "../../../validation.js";

export const history = {
  params: zodParams(idParamsSchema),
  async handler(ctx: Context<{ id: string }, RequestMeta>): Promise<OrderEvent[]> {
    requireAccess(ctx.meta.user, "orders:read");
    const { id } = ctx.params;
    if (!(await OrderModel.exists({ _id: id }))) {
      throw new Errors.MoleculerClientError("Order not found", 404, "NOT_FOUND");
    }

    const events = await OrderEventModel.find({ orderId: id })
      .sort({ occurredAt: 1, _id: 1 })
      .lean()
      .exec();

    return orderHistoryResponseSchema.parse(
      events.map((event) => ({
        id: event._id.toHexString(),
        orderId: event.orderId.toHexString(),
        actor:
          event.actorType === "SYSTEM"
            ? { type: event.actorType }
            : { type: event.actorType, id: event.actorId?.toHexString() },
        action: event.action,
        occurredAt: event.occurredAt.toISOString(),
        operationId: event.operationId,
        previousStatus: event.previousStatus,
        status: event.status,
        changedFields: event.changedFields,
      })),
    );
  },
} satisfies ActionSchema;
