import { idParamsSchema, type ProductionTask } from "@iskra/shared";
import { Errors, type ActionSchema, type Context } from "moleculer";
import { requireAccess, type RequestMeta } from "../../../auth.js";
import { ProductionTaskModel } from "../../../models/production-task.js";
import { zodParams } from "../../../validation.js";
import { toProductionTask } from "../task.js";

export const read = {
  params: zodParams(idParamsSchema),
  async handler(ctx: Context<{ id: string }, RequestMeta>): Promise<ProductionTask> {
    requireAccess(ctx.meta.user, "production:read");
    const task = await ProductionTaskModel.findById(ctx.params.id).lean();
    if (!task) {
      throw new Errors.MoleculerClientError("Production task not found", 404, "NOT_FOUND");
    }
    return toProductionTask(task);
  },
} satisfies ActionSchema;
