import {
  analyticsOverviewSchema,
  emptyParamsSchema,
  type AnalyticsOverview,
  type OrderStatus,
} from "@iskra/shared";
import type { ActionSchema, Context } from "moleculer";
import { requireAccess, type RequestMeta } from "../../../auth.js";
import { OrderModel } from "../../../models/order.js";
import { moduleEnabled } from "../../../modules.js";
import { zodParams } from "../../../validation.js";

interface OverviewAggregation {
  counts: { _id: OrderStatus; count: number }[];
  shortages: AnalyticsOverview["shortages"];
}

export const overview = {
  params: zodParams(emptyParamsSchema),
  async handler(ctx: Context<Record<string, never>, RequestMeta>): Promise<AnalyticsOverview> {
    requireAccess(ctx.meta.user, "analytics:read");

    const [snapshot] = await OrderModel.aggregate<OverviewAggregation>([
      { $match: { status: { $in: ["NEW", "CONFIRMED", "IN_PRODUCTION", "READY", "COMPLETED"] } } },
      {
        $facet: {
          counts: [{ $group: { _id: "$status", count: { $sum: 1 } } }],
          shortages: [
            { $match: { status: "IN_PRODUCTION", "items.shortageQuantity": { $gt: 0 } } },
            { $unwind: "$items" },
            { $match: { "items.type": "PRODUCT", "items.shortageQuantity": { $gt: 0 } } },
            { $sort: { "items.shortageQuantity": -1, _id: 1, "items.productId": 1 } },
            {
              $project: {
                _id: 0,
                orderId: { $toString: "$_id" },
                orderNumber: "$number",
                productId: { $toString: "$items.productId" },
                quantity: "$items.shortageQuantity",
              },
            },
          ],
        },
      },
    ]);
    const counts = new Map(snapshot?.counts.map(({ _id, count }) => [_id, count]));
    return analyticsOverviewSchema.parse({
      newOrders: counts.get("NEW") ?? 0,
      inProgressOrders: (counts.get("CONFIRMED") ?? 0) + (counts.get("IN_PRODUCTION") ?? 0),
      readyOrders: counts.get("READY") ?? 0,
      completedOrders: counts.get("COMPLETED") ?? 0,
      shortages: moduleEnabled("production") ? (snapshot?.shortages ?? []) : [],
    });
  },
} satisfies ActionSchema;
