import {
  productionTaskSchema,
  versionedIdParamsSchema,
  type VersionedIdParams,
} from "@iskra/shared";
import { Errors, type ActionSchema, type Context } from "moleculer";
import type { RequestMeta } from "../../../auth.js";
import { ProductionTaskModel } from "../../../models/production-task.js";
import { zodParams } from "../../../validation.js";
import { fullyReserved, receiveProduction } from "../../inventory/settlement.js";
import { appendOrderEvent } from "../../orders/audit.js";
import { runMutation } from "../../orders/mutation.js";
import { loadOrder, requireTransition, requireVersion } from "../../orders/state-machine.js";
import { toProductionTask } from "../task.js";

export const complete = {
  params: zodParams(versionedIdParamsSchema),
  tracing: false,
  handler(ctx: Context<VersionedIdParams, RequestMeta>) {
    return runMutation(
      ctx,
      "production.complete",
      "production:manage",
      productionTaskSchema,
      async ({ session, actor, operationId, publish }) => {
        const { id, version } = ctx.params;
        const task = await ProductionTaskModel.findById(id).session(session);
        if (!task)
          throw new Errors.MoleculerClientError("Production task not found", 404, "NOT_FOUND");
        requireVersion(task.version, version);
        if (task.status !== "PENDING" && task.status !== "IN_PROGRESS") {
          throw new Errors.MoleculerClientError(
            "Task cannot be completed",
            409,
            "INVALID_TRANSITION",
          );
        }

        const orderId = task.orderId.toHexString();
        const order = await loadOrder(orderId, session);
        if (order.status !== "IN_PRODUCTION") {
          throw new Errors.MoleculerClientError(
            "Order is not in production",
            409,
            "INVALID_TRANSITION",
          );
        }

        const item = order.items.find(({ productId }) => productId.equals(task.productId));
        if (!item || item.type !== "PRODUCT" || item.shortageQuantity !== task.quantity) {
          throw new Errors.MoleculerClientError(
            "Task does not match an outstanding shortage",
            409,
            "CONFLICT",
          );
        }

        await receiveProduction(order._id, task.productId, task.quantity, session);
        task.status = "COMPLETED";
        task.version += 1;
        await task.save({ session });
        item.shortageQuantity = 0;
        order.markModified("items");
        order.version += 1;

        const audit = { orderId: order._id, actor, operationId };
        const completed = await appendOrderEvent(session, {
          ...audit,
          action: "PRODUCTION_COMPLETED",
          previousStatus: order.status,
          status: order.status,
          changedFields: ["items"],
        });
        const event = { orderId, orderVersion: order.version };
        publish({
          ...event,
          eventId: completed.id,
          occurredAt: completed.occurredAt.toISOString(),
          type: "production.completed",
          taskId: id,
        });

        if (order.items.every(({ shortageQuantity }) => shortageQuantity === 0)) {
          if (!(await fullyReserved(order._id, order.items, session))) {
            throw new Errors.MoleculerClientError(
              "Order is not fully reserved",
              409,
              "INSUFFICIENT_STOCK",
            );
          }
          requireTransition(order.status, "READY");
          order.status = "READY";
          const ready = await appendOrderEvent(session, {
            ...audit,
            action: "READY",
            previousStatus: "IN_PRODUCTION",
            status: "READY",
            changedFields: ["status"],
          });
          publish({
            ...event,
            eventId: ready.id,
            occurredAt: ready.occurredAt.toISOString(),
            type: "order.ready",
          });
        }
        await order.save({ session });
        return { orderId, response: toProductionTask(task) };
      },
    );
  },
} satisfies ActionSchema;
