import { createHash } from "node:crypto";
import { trackingOrderSchema, trackingParamsSchema, type TrackingOrder } from "@iskra/shared";
import { Errors, type ActionSchema, type Context } from "moleculer";
import { OrderModel } from "../../../models/order.js";
import { zodParams } from "../../../validation.js";
import { toTrackingOrder } from "../order.js";

export const track = {
  params: zodParams(trackingParamsSchema),
  tracing: false,
  async handler(ctx: Context<{ token: string }>): Promise<TrackingOrder> {
    const trackingTokenHash = createHash("sha256").update(ctx.params.token).digest("hex");
    const order = await OrderModel.findOne({ trackingTokenHash })
      .select(
        "number status inventoryUnchecked items.name items.quantity items.unitPriceMinor items.lineTotalMinor totalMinor desiredDueAt confirmedDueAt updatedAt",
      )
      .exec();
    if (!order) throw new Errors.MoleculerClientError("Order not found", 404, "NOT_FOUND");
    return trackingOrderSchema.parse(toTrackingOrder(order));
  },
} satisfies ActionSchema;
