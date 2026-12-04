import {
  inventoryReserveRequestSchema,
  type InventoryReserveRequest,
  type InventoryReserveResponse,
} from "@iskra/shared";
import { Errors, type ActionSchema, type Context } from "moleculer";
import mongoose from "mongoose";
import { requireAccess, type RequestMeta } from "../../../auth.js";
import { zodParams } from "../../../validation.js";
import { readAllocation, reserveInventory } from "../reservation.js";

export const reserve = {
  params: zodParams(inventoryReserveRequestSchema),
  async handler(
    ctx: Context<InventoryReserveRequest, RequestMeta>,
  ): Promise<InventoryReserveResponse> {
    requireAccess(ctx.meta.user, "orders:manage");
    try {
      return await mongoose.connection.transaction(
        (session) => reserveInventory(ctx.params, session),
        {
          readPreference: "primary",
        },
      );
    } catch (error) {
      if (!(error instanceof mongoose.mongo.MongoServerError) || error.code !== 11000) throw error;

      const committed = await readAllocation(ctx.params);
      if (committed) return committed;
      throw new Errors.MoleculerClientError(
        "Order reservation conflicts with existing stock allocations",
        409,
        "CONFLICT",
      );
    }
  },
} satisfies ActionSchema;
