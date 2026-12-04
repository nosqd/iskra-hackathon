import { z } from "zod";
import { nonnegativeQuantitySchema, objectIdSchema, quantitySchema } from "./domain.js";
import { orderNumberSchema } from "./orders.js";

export const analyticsOverviewSchema = z.strictObject({
  newOrders: nonnegativeQuantitySchema,
  inProgressOrders: nonnegativeQuantitySchema,
  readyOrders: nonnegativeQuantitySchema,
  completedOrders: nonnegativeQuantitySchema,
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
