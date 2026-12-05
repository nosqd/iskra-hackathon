import {
  analyticsOverviewSchema,
  emptyParamsSchema,
  type AnalyticsOverview,
  type OrderStatus,
  type OrderSource,
} from "@iskra/shared";
import type { ActionSchema, Context } from "moleculer";
import { requireAccess, type RequestMeta } from "../../../auth.js";
import { OrderModel } from "../../../models/order.js";
import { moduleEnabled } from "../../../modules.js";
import { zodParams } from "../../../validation.js";

interface OverviewAggregation {
  counts: { _id: OrderStatus; count: number }[];
  daily: { _id: string; count: number }[];
  sources: { _id: OrderSource; count: number }[];
  shortages: AnalyticsOverview["shortages"];
}

export const overview = {
  params: zodParams(emptyParamsSchema),
  async handler(ctx: Context<Record<string, never>, RequestMeta>): Promise<AnalyticsOverview> {
    requireAccess(ctx.meta.user, "analytics:read");

    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const dayMs = 86_400_000;
    const days = 14;
    const start = new Date(today.getTime() - (days - 1) * dayMs);
    const end = new Date(today.getTime() + dayMs);
    const [snapshot] = await OrderModel.aggregate<OverviewAggregation>([
      {
        $facet: {
          daily: [
            { $match: { createdAt: { $gte: start, $lt: end } } },
            {
              $group: {
                _id: { $dateToString: { date: "$createdAt", format: "%Y-%m-%d", timezone: "UTC" } },
                count: { $sum: 1 },
              },
            },
          ],
          sources: [{ $group: { _id: "$source", count: { $sum: 1 } } }, { $sort: { _id: 1 } }],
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
    const daily = new Map(snapshot?.daily.map(({ _id, count }) => [_id, count]));
    const dailyOrders = Array.from({ length: days }, (_, index) => {
      const day = new Date(start.getTime() + index * dayMs).toISOString().slice(0, 10);
      return { day, count: daily.get(day) ?? 0 };
    });
    return analyticsOverviewSchema.parse({
      dailyOrders,
      bySource: snapshot?.sources.map(({ _id, count }) => ({ source: _id, count })) ?? [],
      cancelledOrders: counts.get("CANCELLED") ?? 0,
      newOrders: counts.get("NEW") ?? 0,
      inProgressOrders: (counts.get("CONFIRMED") ?? 0) + (counts.get("IN_PRODUCTION") ?? 0),
      readyOrders: counts.get("READY") ?? 0,
      completedOrders: counts.get("COMPLETED") ?? 0,
      shortages: moduleEnabled("production") ? (snapshot?.shortages ?? []) : [],
    });
  },
} satisfies ActionSchema;
