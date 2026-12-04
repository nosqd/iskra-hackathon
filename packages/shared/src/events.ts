import { z } from "zod";
import { objectIdSchema, quantitySchema, timestampSchema, versionSchema } from "./domain.js";
import { orderStatusSchema } from "./orders.js";

const eventBase = {
  eventId: objectIdSchema,
  orderId: objectIdSchema,
  occurredAt: timestampSchema,
  orderVersion: versionSchema,
};

export const domainEventSchema = z.discriminatedUnion("type", [
  z.strictObject({ ...eventBase, type: z.literal("order.created") }),
  z.strictObject({ ...eventBase, type: z.literal("order.confirmed") }),
  z.strictObject({
    ...eventBase,
    type: z.literal("inventory.shortage"),
    productId: objectIdSchema,
    quantity: quantitySchema,
  }),
  z.strictObject({
    ...eventBase,
    type: z.literal("production.created"),
    taskId: objectIdSchema,
  }),
  z.strictObject({
    ...eventBase,
    type: z.literal("production.completed"),
    taskId: objectIdSchema,
  }),
  z.strictObject({ ...eventBase, type: z.literal("order.ready") }),
]);

export const auditActorSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("EMPLOYEE"), id: objectIdSchema }),
  z.strictObject({ type: z.literal("CUSTOMER"), id: objectIdSchema }),
  z.strictObject({ type: z.literal("SYSTEM") }),
]);

export const orderEventSchema = z.strictObject({
  id: objectIdSchema,
  orderId: objectIdSchema,
  actor: auditActorSchema,
  action: z.enum([
    "CREATED",
    "UPDATED",
    "CONFIRMED",
    "PRODUCTION_PLANNED",
    "PRODUCTION_COMPLETED",
    "READY",
    "COMPLETED",
    "CANCELLED",
  ]),
  occurredAt: timestampSchema,
  operationId: z.uuid(),
  previousStatus: orderStatusSchema.nullable(),
  status: orderStatusSchema,
  changedFields: z.array(z.string().min(1)),
});

export const orderHistoryResponseSchema = z.array(orderEventSchema);

export const notificationStatusSchema = z.enum(["PENDING", "SENT", "FAILED"]);

export const notificationSchema = z.strictObject({
  id: objectIdSchema,
  orderId: objectIdSchema,
  eventId: objectIdSchema,
  customerId: objectIdSchema,
  channel: z.literal("TELEGRAM"),
  status: notificationStatusSchema,
  attempts: z.int().nonnegative(),
  nextAttemptAt: timestampSchema.nullable(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export type DomainEvent = z.infer<typeof domainEventSchema>;
export type AuditActor = z.infer<typeof auditActorSchema>;
export type OrderEvent = z.infer<typeof orderEventSchema>;
export type NotificationStatus = z.infer<typeof notificationStatusSchema>;
export type Notification = z.infer<typeof notificationSchema>;
