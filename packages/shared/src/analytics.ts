import { z } from "zod";
import { nonnegativeQuantitySchema, objectIdSchema, quantitySchema } from "./domain.js";
import { orderNumberSchema, orderSourceSchema } from "./orders.js";

export const analyticsOverviewSchema = z.strictObject({
  newOrders: nonnegativeQuantitySchema,
  inProgressOrders: nonnegativeQuantitySchema,
  readyOrders: nonnegativeQuantitySchema,
  completedOrders: nonnegativeQuantitySchema,
  bySource: z
    .array(z.strictObject({ source: orderSourceSchema, count: nonnegativeQuantitySchema }))
    .default([]),
  dailyOrders: z
    .array(z.strictObject({ day: z.iso.date(), count: nonnegativeQuantitySchema }))
    .default([]),
  cancelledOrders: nonnegativeQuantitySchema.default(0),
  shortages: z.array(
    z.strictObject({
      orderId: objectIdSchema,
      orderNumber: orderNumberSchema,
      productId: objectIdSchema,
      quantity: quantitySchema,
    }),
  ),
});

export type AnalyticsOverview = z.infer<typeof analyticsOverviewSchema>;
