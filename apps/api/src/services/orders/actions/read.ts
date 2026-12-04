import { idParamsSchema, orderReadResponseSchema, type Order } from "@project/shared";
import { Errors, type ActionSchema, type Context } from "moleculer";
import { requireAccess, type RequestMeta } from "../../../auth.js";
import { OrderModel } from "../../../models/order.js";
import { zodParams } from "../../../validation.js";
import { toOrder } from "../order.js";

export const read = {
  params: zodParams(idParamsSchema),
  async handler(ctx: Context<{ id: string }, RequestMeta>): Promise<Order> {
    requireAccess(ctx.meta.user, "orders:read");
    const order = await OrderModel.findById(ctx.params.id).exec();
    if (!order) throw new Errors.MoleculerClientError("Order not found", 404, "NOT_FOUND");
    return orderReadResponseSchema.parse(toOrder(order));
  },
} satisfies ActionSchema;
