import {
  emptyParamsSchema,
  idParamsSchema,
  productionListResponseSchema,
  type ProductionListResponse,
} from "@iskra/shared";
import type { ActionSchema, Context } from "moleculer";
import { requireAccess, type RequestMeta } from "../../../auth.js";
import { ProductionTaskModel } from "../../../models/production-task.js";
import { zodParams } from "../../../validation.js";
import { toProductionTask } from "../task.js";

export const list = {
  params: zodParams(emptyParamsSchema),
  async handler(ctx: Context<Record<string, never>, RequestMeta>): Promise<ProductionListResponse> {
    requireAccess(ctx.meta.user, "production:read");
    const tasks = await ProductionTaskModel.find().sort({ dueAt: 1, _id: 1 }).lean();
    return productionListResponseSchema.parse(tasks.map(toProductionTask));
  },
} satisfies ActionSchema;

export const listForOrder = {
  params: zodParams(idParamsSchema),
  async handler(ctx: Context<{ id: string }, RequestMeta>): Promise<ProductionListResponse> {
    requireAccess(ctx.meta.user, "orders:read");
    const tasks = await ProductionTaskModel.find({ orderId: ctx.params.id })
      .sort({ dueAt: 1, _id: 1 })
      .lean();
    return productionListResponseSchema.parse(tasks.map(toProductionTask));
  },
} satisfies ActionSchema;
