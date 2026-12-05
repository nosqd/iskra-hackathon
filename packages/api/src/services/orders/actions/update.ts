import { validateOrderPhone } from "../validation.js";
import {
  canEditOrder,
  orderSchema,
  updateOrderParamsSchema,
  type UpdateOrderRequest,
} from "@iskra/shared";
import { Errors, type ActionSchema, type Context } from "moleculer";
import { Types } from "mongoose";
import type { RequestMeta } from "../../../auth.js";
import { AccountModel } from "../../../models/account.js";
import { zodParams } from "../../../validation.js";
import { appendOrderEvent } from "../audit.js";
import { runMutation } from "../mutation.js";
import { toOrder } from "../order.js";
import { priceItems } from "../pricing.js";
import { loadOrder } from "../state-machine.js";

export const update = {
  params: zodParams(updateOrderParamsSchema),
  tracing: false,
  handler(ctx: Context<UpdateOrderRequest & { id: string }, RequestMeta>) {
    return runMutation(
      ctx,
      "orders.update",
      "orders:manage",
      orderSchema,
      async ({ session, actor, operationId }) => {
        const { id, version, ...changes } = ctx.params;
        const order = await loadOrder(id, session, version);
        if (!canEditOrder(order)) {
          throw new Errors.MoleculerClientError(
            "Only new or unverified confirmed orders can be edited",
            409,
            "INVALID_TRANSITION",
          );
        }

        if (
          changes.assigneeId &&
          !(await AccountModel.exists({ _id: changes.assigneeId }).session(session))
        ) {
          throw new Errors.MoleculerClientError("Assignee not found", 404, "NOT_FOUND");
        }
        if (changes.items) Object.assign(order, await priceItems(changes.items, session));
        if (changes.contact) {
          const { name, phone, email } = changes.contact;
          if (phone !== order.contact.phone) validateOrderPhone(phone);
          order.contact = { name, ...(phone && { phone }), ...(email && { email }) };
        }
        if (changes.desiredDueAt !== undefined)
          order.desiredDueAt = changes.desiredDueAt ? new Date(changes.desiredDueAt) : null;
        if (changes.confirmedDueAt !== undefined)
          order.confirmedDueAt = changes.confirmedDueAt ? new Date(changes.confirmedDueAt) : null;
        if (changes.assigneeId !== undefined)
          order.assigneeId = changes.assigneeId ? new Types.ObjectId(changes.assigneeId) : null;

        order.version += 1;
        await order.save({ session });
        const { items, contact, desiredDueAt, confirmedDueAt, assigneeId } = changes;
        await appendOrderEvent(session, {
          orderId: order._id,
          actor,
          operationId,
          action: "UPDATED",
          previousStatus: order.status,
          status: order.status,
          changedFields: [
            ...(items ? (["items", "totalMinor"] as const) : []),
            ...(contact ? (["contact"] as const) : []),
            ...(desiredDueAt !== undefined ? (["desiredDueAt"] as const) : []),
            ...(confirmedDueAt !== undefined ? (["confirmedDueAt"] as const) : []),
            ...(assigneeId !== undefined ? (["assigneeId"] as const) : []),
          ],
        });
        return { orderId: id, response: toOrder(order) };
      },
    );
  },
} satisfies ActionSchema;
