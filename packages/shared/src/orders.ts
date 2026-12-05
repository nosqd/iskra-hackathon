import { z } from "zod";
import { telegramUserIdSchema } from "./access.js";
import { productTypeSchema } from "./catalog.js";
import {
  moneyMinorSchema,
  nonnegativeQuantitySchema,
  objectIdSchema,
  quantitySchema,
  timestampSchema,
  trackingTokenSchema,
  versionSchema,
} from "./domain.js";

export const orderSourceSchema = z.enum(["WEB", "TELEGRAM", "CRM"]);
export const orderStatusSchema = z.enum([
  "NEW",
  "CONFIRMED",
  "IN_PRODUCTION",
  "READY",
  "COMPLETED",
  "CANCELLED",
]);

export type OrderStatus = z.infer<typeof orderStatusSchema>;

const orderTransitions: Record<OrderStatus, readonly OrderStatus[]> = {
  NEW: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["IN_PRODUCTION", "READY", "CANCELLED"],
  IN_PRODUCTION: ["READY", "CANCELLED"],
  READY: ["COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
};

export function canTransitionOrderStatus(from: OrderStatus, to: OrderStatus): boolean {
  return orderTransitions[from].includes(to);
}

export const customerProfileContactSchema = z.strictObject({
  name: z.string().trim().min(1).max(200),
  phone: z.string().trim().min(3).max(40).optional(),
  email: z.email().max(254).optional(),
});

export const customerContactSchema = customerProfileContactSchema.refine(
  (contact) => Boolean(contact.phone || contact.email),
  {
    message: "At least one contact method is required",
  },
);

export const customerSchema = z
  .strictObject({
    id: objectIdSchema,
    contact: customerProfileContactSchema,
    telegramUserId: telegramUserIdSchema.nullable(),
  })
  .refine(({ contact, telegramUserId }) =>
    Boolean(telegramUserId || contact.phone || contact.email),
  );

export const orderItemInputSchema = z.strictObject({
  productId: objectIdSchema,
  quantity: quantitySchema,
});

export const orderItemsInputSchema = z
  .array(orderItemInputSchema)
  .min(1)
  .max(100)
  .superRefine((items, ctx) => {
    const seen = new Set<string>();
    for (const [index, { productId }] of items.entries()) {
      if (seen.has(productId))
        ctx.addIssue({ code: "custom", path: [index, "productId"], message: "Duplicate product" });
      seen.add(productId);
    }
  });

export const orderItemSchema = z
  .strictObject({
    productId: objectIdSchema,
    sku: z.string().min(1).max(64),
    name: z.string().min(1).max(200),
    type: productTypeSchema,
    quantity: quantitySchema,
    unitPriceMinor: moneyMinorSchema,
    lineTotalMinor: moneyMinorSchema,
    shortageQuantity: nonnegativeQuantitySchema,
  })
  .refine((item) => item.lineTotalMinor === item.quantity * item.unitPriceMinor, {
    message: "Invalid line total",
  })
  .refine((item) => item.shortageQuantity <= item.quantity, {
    message: "Shortage exceeds requested quantity",
  })
  .refine((item) => item.type !== "SERVICE" || item.shortageQuantity === 0, {
    message: "Services do not have physical stock shortages",
  });

export const orderNumberSchema = z.string().min(1).max(64);

export const orderSchema = z
  .strictObject({
    id: objectIdSchema,
    number: orderNumberSchema,
    source: orderSourceSchema,
    customerId: objectIdSchema,
    contact: customerContactSchema,
    items: z.array(orderItemSchema).min(1).max(100),
    totalMinor: moneyMinorSchema,
    desiredDueAt: timestampSchema.nullable(),
    confirmedDueAt: timestampSchema.nullable(),
    status: orderStatusSchema,
    inventoryUnchecked: z.literal(true).optional(),
    assigneeId: objectIdSchema.nullable(),
    version: versionSchema,
    createdAt: timestampSchema,
    updatedAt: timestampSchema,
  })
  .refine(
    (order) => order.totalMinor === order.items.reduce((sum, item) => sum + item.lineTotalMinor, 0),
    { message: "Invalid order total" },
  )
  .refine(
    (order) => new Set(order.items.map((item) => item.productId)).size === order.items.length,
    { message: "Product IDs must be unique" },
  )
  .refine((order) => order.status !== "IN_PRODUCTION" || order.confirmedDueAt !== null, {
    message: "Production requires a confirmed due date",
  })
  .refine(
    (order) =>
      !["READY", "COMPLETED"].includes(order.status) ||
      order.items.every((item) => item.shortageQuantity === 0),
    { message: "Ready or completed orders cannot have a shortage" },
  );

export const createOrderRequestSchema = z.strictObject({
  contact: customerContactSchema,
  items: orderItemsInputSchema,
  desiredDueAt: timestampSchema.nullable(),
});

const orderUpdateFields = z.strictObject({
  version: versionSchema,
  items: orderItemsInputSchema.optional(),
  contact: customerContactSchema.optional(),
  desiredDueAt: timestampSchema.nullable().optional(),
  confirmedDueAt: timestampSchema.nullable().optional(),
  assigneeId: objectIdSchema.nullable().optional(),
});

const hasEdits = (input: Record<string, unknown>) =>
  Object.keys(input).some((key) => key !== "version" && key !== "id");
const editMessage = { message: "At least one editable field is required" };
export const updateOrderRequestSchema = orderUpdateFields.refine(hasEdits, editMessage);
export const updateOrderParamsSchema = orderUpdateFields
  .extend({ id: objectIdSchema })
  .refine(hasEdits, editMessage);

export const publicOrderItemSchema = z.strictObject({
  name: z.string().min(1).max(200),
  quantity: quantitySchema,
  unitPriceMinor: moneyMinorSchema,
  lineTotalMinor: moneyMinorSchema,
});

export const trackingOrderSchema = z.strictObject({
  inventoryUnchecked: z.literal(true).optional(),
  number: orderNumberSchema,
  status: orderStatusSchema,
  items: z.array(publicOrderItemSchema).min(1).max(100),
  totalMinor: moneyMinorSchema,
  desiredDueAt: timestampSchema.nullable(),
  confirmedDueAt: timestampSchema.nullable(),
  updatedAt: timestampSchema,
});

export const customerOrdersSchema = z.array(trackingOrderSchema);

export const createOrderResponseSchema = z.strictObject({
  order: trackingOrderSchema,
  trackingToken: trackingTokenSchema,
});

export const orderListRequestSchema = z.strictObject({});
export const orderListResponseSchema = z.array(orderSchema);
const searchNumber = (min: number, max: number) =>
  z
    .union([
      z.number(),
      z
        .string()
        .regex(/^[1-9][0-9]*$/)
        .transform(Number),
    ])
    .pipe(z.number().int().min(min).max(max));

export const orderSearchSchema = z
  .strictObject({
    status: orderStatusSchema.optional(),
    source: orderSourceSchema.optional(),
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
    q: z.string().trim().min(1).max(100).optional(),
    page: searchNumber(1, 100000).default(1),
    pageSize: searchNumber(10, 100).default(20),
  })
  .refine(({ from, to }) => !from || !to || from <= to);

export const orderSearchPageSchema = z.strictObject({
  items: orderListResponseSchema,
  total: z.number().int().nonnegative(),
});
export type OrderSearch = z.output<typeof orderSearchSchema>;

export const orderReadResponseSchema = orderSchema;

export type OrderSource = z.infer<typeof orderSourceSchema>;
export type CustomerContact = z.infer<typeof customerContactSchema>;
export type Customer = z.infer<typeof customerSchema>;
export type OrderItemInput = z.infer<typeof orderItemInputSchema>;
export type OrderItem = z.infer<typeof orderItemSchema>;
export type Order = z.infer<typeof orderSchema>;
export type CreateOrderRequest = z.infer<typeof createOrderRequestSchema>;
export type UpdateOrderRequest = z.infer<typeof updateOrderRequestSchema>;
export type TrackingOrder = z.infer<typeof trackingOrderSchema>;
export type CreateOrderResponse = z.infer<typeof createOrderResponseSchema>;
export type OrderListResponse = z.infer<typeof orderListResponseSchema>;

export function canEditOrder({
  status,
  inventoryUnchecked,
}: {
  status: OrderStatus;
  inventoryUnchecked?: boolean | undefined;
}) {
  return status === "NEW" || (status === "CONFIRMED" && inventoryUnchecked === true);
}
