import type { OrderEvent } from "@iskra/shared";
import { Types, type ClientSession } from "mongoose";
import { OrderEventModel } from "../../models/order-event.js";

type AuditedField =
  | "assigneeId"
  | "confirmedDueAt"
  | "contact"
  | "customerId"
  | "desiredDueAt"
  | "inventoryUnchecked"
  | "items"
  | "source"
  | "status"
  | "totalMinor";

type AuditEntry = Pick<
  OrderEvent,
  "actor" | "action" | "operationId" | "status" | "previousStatus"
> & {
  orderId: Types.ObjectId;
  changedFields: readonly AuditedField[];
};

export function appendOrderEvent(session: ClientSession, { actor, ...entry }: AuditEntry) {
  return new OrderEventModel({
    ...entry,
    actorType: actor.type,
    actorId: actor.type === "SYSTEM" ? null : new Types.ObjectId(actor.id),
    occurredAt: new Date(),
  }).save({ session });
}
