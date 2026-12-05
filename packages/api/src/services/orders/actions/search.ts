import { orderSearchPageSchema, orderSearchSchema, type OrderSearch } from "@iskra/shared";
import type { ActionSchema, Context } from "moleculer";
import type { QueryFilter } from "mongoose";
import { requireAccess, type RequestMeta } from "../../../auth.js";
import { OrderModel, type Order } from "../../../models/order.js";
import { zodParams } from "../../../validation.js";
import { toOrder } from "../order.js";

export const search = {
  params: zodParams(orderSearchSchema),
  async handler(ctx: Context<OrderSearch, RequestMeta>) {
    requireAccess(ctx.meta.user, "orders:read");
    const { status, source, from, to, q, page, pageSize } = ctx.params;
    const filter: QueryFilter<Order> = {
      ...(status && { status }),
      ...(source && { source }),
      ...((from || to) && {
        createdAt: {
          ...(from && { $gte: new Date(from) }),
          ...(to && { $lt: new Date(Date.parse(to) + 86_400_000) }),
        },
      }),
    };
    if (q) {
      const match = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter.$or = [
        { number: match },
        { "contact.name": match },
        { "contact.email": match },
        { "contact.phone": match },
      ];
    }
    const [orders, total] = await Promise.all([
      OrderModel.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .exec(),
      OrderModel.countDocuments(filter).exec(),
    ]);
    return orderSearchPageSchema.parse({ items: orders.map(toOrder), total });
  },
} satisfies ActionSchema;
