import { customerOrdersSchema, emptyParamsSchema } from "@iskra/shared";
import type { ActionSchema, Context } from "moleculer";
import type { RequestMeta } from "../../../auth.js";
import { requireCustomer } from "../../../customer-auth.js";
import { OrderModel } from "../../../models/order.js";
import { requireModule } from "../../../modules.js";
import { zodParams } from "../../../validation.js";
import { toTrackingOrder } from "../order.js";

export const customerList = {
  params: zodParams(emptyParamsSchema),
  tracing: false,
  async handler(ctx: Context<Record<string, never>, RequestMeta>) {
    requireModule("telegramMiniApp", "public");
    const { customerId } = requireCustomer(ctx.meta.customer);
    const orders = await OrderModel.find({ customerId, source: "TELEGRAM" })
      .sort({ createdAt: -1 })
      .limit(50)
      .exec();
    return customerOrdersSchema.parse(orders.map(toTrackingOrder));
  },
} satisfies ActionSchema;
