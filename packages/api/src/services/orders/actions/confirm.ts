import { orderSchema, versionedIdParamsSchema, type VersionedIdParams } from "@iskra/shared";
import { Errors, type ActionSchema, type Context } from "moleculer";
import { Types } from "mongoose";
import type { RequestMeta } from "../../../auth.js";
import { zodParams } from "../../../validation.js";
import { reserveInventory } from "../../inventory/reservation.js";
import { createForShortage } from "../../production/create-for-shortage.js";
import { appendOrderEvent } from "../audit.js";
import { runMutation } from "../mutation.js";
import { toOrder } from "../order.js";
import { loadOrder, requireTransition } from "../state-machine.js";

export const confirm = {
  params: zodParams(versionedIdParamsSchema),
  tracing: false,
  handler(ctx: Context<VersionedIdParams, RequestMeta>) {
    return runMutation(
      ctx,
      "orders.confirm",
      "orders:manage",
      orderSchema,
      async ({ session, actor, operationId, publish }) => {
        const { id, version } = ctx.params;
        const order = await loadOrder(id, session, version);
        requireTransition(order.status, "CONFIRMED");
        const { items } = await reserveInventory({ orderId: id, operationId }, session);
        const shortages = items.filter(({ shortage }) => shortage > 0);
        const confirmedDueAt = order.confirmedDueAt?.toISOString();
        if (shortages.length && !confirmedDueAt) {
          throw new Errors.MoleculerClientError(
            "Agree a due date before confirming a shortage",
            422,
            "DUE_DATE_REQUIRED",
          );
        }

        const byProduct = new Map(
          shortages.map(({ productId, shortage }) => [productId, shortage]),
        );
        for (const item of order.items) {
          item.shortageQuantity = byProduct.get(item.productId.toHexString()) ?? 0;
        }

        const status = shortages.length ? "IN_PRODUCTION" : "READY";
        requireTransition("CONFIRMED", status);
        const audit = { orderId: order._id, actor, operationId };
        const confirmed = await appendOrderEvent(session, {
          ...audit,
          action: "CONFIRMED",
          previousStatus: "NEW",
          status: "CONFIRMED",
          changedFields: ["status"],
        });
        const event = {
          orderId: id,
          orderVersion: version + 1,
          occurredAt: confirmed.occurredAt.toISOString(),
        };
        publish({ ...event, eventId: confirmed.id, type: "order.confirmed" });

        if (confirmedDueAt) {
          for (const { productId, shortage } of shortages) {
            const task = await createForShortage(
              { orderId: id, productId, shortage, confirmedDueAt },
              session,
            );
            publish({
              ...event,
              eventId: new Types.ObjectId().toHexString(),
              type: "inventory.shortage",
              productId,
              quantity: shortage,
            });
            publish({ ...event, eventId: task.id, type: "production.created", taskId: task.id });
          }
        }

        const transition = await appendOrderEvent(session, {
          ...audit,
          action: status === "READY" ? "READY" : "PRODUCTION_PLANNED",
          previousStatus: "CONFIRMED",
          status,
          changedFields: ["status", "items"],
        });
        order.status = status;
        order.version += 1;
        await order.save({ session });
        if (status === "READY")
          publish({
            ...event,
            eventId: transition.id,
            occurredAt: transition.occurredAt.toISOString(),
            type: "order.ready",
          });
        return { orderId: id, response: toOrder(order) };
      },
    );
  },
} satisfies ActionSchema;
