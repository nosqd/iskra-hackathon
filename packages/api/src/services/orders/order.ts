import { orderSchema, trackingOrderSchema, type Order, type TrackingOrder } from "@iskra/shared";
import type { HydratedDocument } from "mongoose";
import type { Order as OrderDocument } from "../../models/order.js";

export function toOrder(document: HydratedDocument<OrderDocument>): Order {
  return orderSchema.parse({
    id: document.id,
    number: document.number,
    source: document.source,
    customerId: document.customerId.toHexString(),
    contact: {
      name: document.contact.name,
      ...(document.contact.phone && { phone: document.contact.phone }),
      ...(document.contact.email && { email: document.contact.email }),
    },
    items: document.items.map((item) => ({
      productId: item.productId.toHexString(),
      sku: item.sku,
      name: item.name,
      type: item.type,
      quantity: item.quantity,
      unitPriceMinor: item.unitPriceMinor,
      lineTotalMinor: item.lineTotalMinor,
      shortageQuantity: item.shortageQuantity,
    })),
    totalMinor: document.totalMinor,
    desiredDueAt: document.desiredDueAt?.toISOString() ?? null,
    confirmedDueAt: document.confirmedDueAt?.toISOString() ?? null,
    status: document.status,
    ...(document.inventoryUnchecked && { inventoryUnchecked: true }),
    assigneeId: document.assigneeId?.toHexString() ?? null,
    version: document.version,
    createdAt: document.createdAt.toISOString(),
    updatedAt: document.updatedAt.toISOString(),
  });
}

export function toTrackingOrder(document: HydratedDocument<OrderDocument>): TrackingOrder {
  return trackingOrderSchema.parse({
    number: document.number,
    status: document.status,
    ...(document.inventoryUnchecked && { inventoryUnchecked: true }),
    items: document.items.map(({ name, quantity, unitPriceMinor, lineTotalMinor }) => ({
      name,
      quantity,
      unitPriceMinor,
      lineTotalMinor,
    })),
    totalMinor: document.totalMinor,
    desiredDueAt: document.desiredDueAt?.toISOString() ?? null,
    confirmedDueAt:
      document.status === "NEW" || document.status === "CANCELLED"
        ? null
        : (document.confirmedDueAt?.toISOString() ?? null),
    updatedAt: document.updatedAt.toISOString(),
  });
}
