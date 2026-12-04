import { productionTaskSchema, type ProductionTask as TaskDto } from "@iskra/shared";
import type { Types } from "mongoose";
import type { ProductionTask } from "../../models/production-task.js";

export function toProductionTask(task: ProductionTask & { _id: Types.ObjectId }): TaskDto {
  return productionTaskSchema.parse({
    id: task._id.toHexString(),
    orderId: task.orderId.toHexString(),
    productId: task.productId.toHexString(),
    quantity: task.quantity,
    dueAt: task.dueAt.toISOString(),
    status: task.status,
    version: task.version,
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
  });
}
