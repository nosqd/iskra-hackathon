import { createHash, randomUUID } from "node:crypto";
import {
  customerAccountSchema,
  customerAuthOptionsSchema,
  customerClaimSchema,
  emptyParamsSchema,
} from "@iskra/shared";
import { Errors, type Context } from "moleculer";
import mongoose from "mongoose";
import type { output } from "zod";
import type { RequestMeta } from "../../../auth.js";
import { requireWebCustomer } from "../../../customer-auth.js";
import { env } from "../../../env.js";
import { CustomerAccountModel } from "../../../models/customer-account.js";
import { CustomerModel } from "../../../models/customer.js";
import { OrderModel } from "../../../models/order.js";
import { requireModule } from "../../../modules.js";
import { zodParams } from "../../../validation.js";
import { appendOrderEvent } from "../../orders/audit.js";
import { toTrackingOrder } from "../../orders/order.js";

export const options = {
  params: zodParams(emptyParamsSchema),
  handler() {
    requireModule("storefront", "public");
    return customerAuthOptionsSchema.parse({ google: Boolean(env.GOOGLE_CLIENT_ID) });
  },
};

export const account = {
  params: zodParams(emptyParamsSchema),
  async handler(ctx: Context<unknown, RequestMeta>) {
    requireModule("storefront", "public");
    const { customerId } = requireWebCustomer(ctx.meta.customer);
    const [credentials, profile] = await Promise.all([
      CustomerAccountModel.findOne({ customerId }).lean(),
      CustomerModel.findById(customerId).lean(),
    ]);
    if (!credentials || !profile)
      throw new Errors.MoleculerClientError("Account not found", 404, "NOT_FOUND");
    return customerAccountSchema.parse({
      name: profile.contact.name,
      username: credentials.username ?? null,
      googleLinked: Boolean(credentials.googleSubject),
    });
  },
};

export const claim = {
  params: zodParams(customerClaimSchema),
  tracing: false,
  async handler(ctx: Context<output<typeof customerClaimSchema>, RequestMeta>) {
    requireModule("storefront", "public");
    const { customerId } = requireWebCustomer(ctx.meta.customer);
    const { token, contact } = ctx.params;
    const trackingTokenHash = createHash("sha256").update(token).digest("hex");
    const filter = { trackingTokenHash, source: "WEB", accountOrder: { $ne: true } } as const;
    const candidate = await OrderModel.findOne(filter).select("contact version").lean();
    const contactMatches =
      candidate &&
      (candidate.contact.email?.toLowerCase() === contact.toLowerCase() ||
        candidate.contact.phone === contact);
    if (!candidate || !contactMatches) {
      throw new Errors.MoleculerClientError("Order not found", 404, "NOT_FOUND");
    }
    const operationId = randomUUID();
    return mongoose.connection.transaction(async (session) => {
      const order = await OrderModel.findOneAndUpdate(
        { ...filter, _id: candidate._id, version: candidate.version },
        { $set: { customerId, accountOrder: true }, $inc: { version: 1 } },
        { returnDocument: "after", session },
      );
      if (!order) throw new Errors.MoleculerClientError("Order not found", 404, "NOT_FOUND");
      await appendOrderEvent(session, {
        orderId: order._id,
        actor: { type: "CUSTOMER", id: customerId },
        action: "UPDATED",
        previousStatus: order.status,
        status: order.status,
        operationId,
        changedFields: ["customerId"],
      });
      return toTrackingOrder(order);
    });
  },
};
