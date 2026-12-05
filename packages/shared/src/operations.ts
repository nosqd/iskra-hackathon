import { z } from "zod";
import {
  idempotencyKeySchema,
  nonnegativeQuantitySchema,
  objectIdSchema,
  quantitySchema,
  timestampSchema,
  versionSchema,
} from "./domain.js";
import { orderItemsInputSchema } from "./orders.js";

export const inventoryItemSchema = z
  .strictObject({
    productId: objectIdSchema,
    onHand: nonnegativeQuantitySchema,
    reserved: nonnegativeQuantitySchema,
    available: nonnegativeQuantitySchema,
  })
  .refine((item) => item.available === item.onHand - item.reserved, {
    message: "Available quantity must equal onHand minus reserved",
  });

export const reservationStatusSchema = z.enum(["ACTIVE", "RELEASED", "CONSUMED"]);

export const reservationSchema = z.strictObject({
  id: objectIdSchema,
  orderId: objectIdSchema,
  productId: objectIdSchema,
  quantity: quantitySchema,
  status: reservationStatusSchema,
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const inventoryCheckRequestSchema = z.strictObject({ items: orderItemsInputSchema });

export const inventoryCheckItemSchema = z
  .strictObject({
    productId: objectIdSchema,
    requested: quantitySchema,
    available: nonnegativeQuantitySchema,
    shortage: nonnegativeQuantitySchema,
  })
  .refine((item) => item.shortage === Math.max(0, item.requested - item.available), {
    message: "Invalid shortage quantity",
  });

export const inventoryCheckResponseSchema = z.strictObject({
  items: z.array(inventoryCheckItemSchema).min(1),
});

export const inventoryListResponseSchema = z.array(inventoryItemSchema);

export const inventoryReserveRequestSchema = z.strictObject({
  orderId: objectIdSchema,
  operationId: idempotencyKeySchema,
});

export const inventoryReserveResponseSchema = z.strictObject({
  items: z.array(
    z
      .strictObject({
        productId: objectIdSchema,
        requested: quantitySchema,
        reserved: nonnegativeQuantitySchema,
        shortage: nonnegativeQuantitySchema,
      })
      .refine((item) => item.reserved + item.shortage === item.requested, {
        message: "Invalid allocation quantities",
      }),
  ),
});

export type InventoryReserveRequest = z.infer<typeof inventoryReserveRequestSchema>;
export type InventoryReserveResponse = z.infer<typeof inventoryReserveResponseSchema>;

export const productionStatusSchema = z.enum(["PENDING", "IN_PROGRESS", "COMPLETED", "CANCELLED"]);

export const productionTaskSchema = z.strictObject({
  id: objectIdSchema,
  orderId: objectIdSchema,
  productId: objectIdSchema,
  quantity: quantitySchema,
  dueAt: timestampSchema,
  status: productionStatusSchema,
  version: versionSchema,
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

export const productionListResponseSchema = z.array(productionTaskSchema);

export type InventoryItem = z.infer<typeof inventoryItemSchema>;
export type ReservationStatus = z.infer<typeof reservationStatusSchema>;
export type Reservation = z.infer<typeof reservationSchema>;
export type InventoryCheckRequest = z.infer<typeof inventoryCheckRequestSchema>;
export type InventoryCheckResponse = z.infer<typeof inventoryCheckResponseSchema>;
export type InventoryListResponse = z.infer<typeof inventoryListResponseSchema>;
export type ProductionStatus = z.infer<typeof productionStatusSchema>;
export type ProductionTask = z.infer<typeof productionTaskSchema>;
export type ProductionListResponse = z.infer<typeof productionListResponseSchema>;

export const inventoryReceiptSchema = z.strictObject({
  productId: objectIdSchema,
  quantity: quantitySchema,
});
export type InventoryReceipt = z.infer<typeof inventoryReceiptSchema>;
