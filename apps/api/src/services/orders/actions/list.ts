import {
  orderListRequestSchema,
  orderListResponseSchema,
  type OrderListResponse,
} from "@project/shared";
import type { ActionSchema, Context } from "moleculer";
import { requireAccess, type RequestMeta } from "../../../auth.js";
import { OrderModel } from "../../../models/order.js";
import { zodParams } from "../../../validation.js";
import { toOrder } from "../order.js";

export const list = {
  params: zodParams(orderListRequestSchema),
  async handler(ctx: Context<Record<string, never>, RequestMeta>): Promise<OrderListResponse> {
    requireAccess(ctx.meta.user, "orders:read");
    const orders = await OrderModel.find().sort({ createdAt: -1 }).exec();
    return orderListResponseSchema.parse(orders.map(toOrder));
  },
} satisfies ActionSchema;
