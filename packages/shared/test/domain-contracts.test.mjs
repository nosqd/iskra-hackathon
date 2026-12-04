import assert from "node:assert/strict";
import { test } from "node:test";
import {
  canTransitionOrderStatus,
  createOrderRequestSchema,
  createOrderResponseSchema,
  domainEventSchema,
  employeeRolePermissions,
  healthSchema,
  inventoryCheckResponseSchema,
  inventoryItemSchema,
  orderSchema,
  sessionSchema,
  trackingOrderSchema,
  updateOrderRequestSchema,
} from "../dist/index.js";

const productId = "000000000000000000000001";
const orderId = "000000000000000000000002";
const customerId = "000000000000000000000003";
const now = "2026-12-04T12:00:00.000Z";
const contact = { name: "Demo customer", email: "demo@example.com" };
const input = { contact, items: [{ productId, quantity: 50 }], desiredDueAt: null };
const item = {
  productId,
  sku: "KIT-01",
  name: "Demo kit",
  type: "PRODUCT",
  quantity: 50,
  unitPriceMinor: 10000,
  lineTotalMinor: 500000,
  shortageQuantity: 10,
};
const order = {
  id: orderId,
  number: "DEMO-1",
  source: "WEB",
  customerId,
  contact,
  items: [item],
  totalMinor: 500000,
  desiredDueAt: null,
  confirmedDueAt: "2026-12-05T12:00:00.000Z",
  status: "IN_PRODUCTION",
  assigneeId: null,
  version: 1,
  createdAt: now,
  updatedAt: now,
};
const tracking = {
  number: order.number,
  status: order.status,
  items: [{ name: item.name, quantity: 50, unitPriceMinor: 10000, lineTotalMinor: 500000 }],
  totalMinor: order.totalMinor,
  desiredDueAt: null,
  confirmedDueAt: order.confirmedDueAt,
  updatedAt: now,
};

test("guest order accepts only editable customer input", () => {
  assert.equal(createOrderRequestSchema.safeParse(input).success, true);
  assert.equal(createOrderRequestSchema.safeParse({ ...input, status: "READY" }).success, false);
  assert.equal(
    createOrderRequestSchema.safeParse({ ...input, items: [{ productId, quantity: 0 }] }).success,
    false,
  );
  assert.equal(
    createOrderRequestSchema.safeParse({ ...input, items: [...input.items, ...input.items] })
      .success,
    false,
  );
  assert.equal(
    createOrderRequestSchema.safeParse({ ...input, contact: { name: "Demo" } }).success,
    false,
  );
  assert.equal(updateOrderRequestSchema.safeParse({ version: 1 }).success, false);
});

test("stock and shortage invariants", () => {
  assert.equal(
    inventoryItemSchema.safeParse({ productId, onHand: 100, reserved: 60, available: 40 }).success,
    true,
  );
  assert.equal(
    inventoryItemSchema.safeParse({ productId, onHand: 40, reserved: 50, available: 0 }).success,
    false,
  );
  assert.equal(
    inventoryCheckResponseSchema.safeParse({
      items: [{ productId, requested: 50, available: 40, shortage: 10 }],
    }).success,
    true,
  );
});

test("order totals and readiness are validated", () => {
  assert.equal(orderSchema.safeParse(order).success, true);
  assert.equal(orderSchema.safeParse({ ...order, totalMinor: 1 }).success, false);
  assert.equal(orderSchema.safeParse({ ...order, status: "READY" }).success, false);
  assert.equal(
    orderSchema.safeParse({ ...order, status: "READY", items: [{ ...item, shortageQuantity: 0 }] })
      .success,
    true,
  );
  assert.equal(canTransitionOrderStatus("NEW", "READY"), false);
  assert.equal(canTransitionOrderStatus("CONFIRMED", "READY"), true);
  assert.equal(canTransitionOrderStatus("COMPLETED", "CANCELLED"), false);
});

test("public tracking rejects internal and personal fields", () => {
  assert.equal(trackingOrderSchema.safeParse(tracking).success, true);
  assert.equal(trackingOrderSchema.safeParse({ ...tracking, contact }).success, false);
  assert.equal(
    createOrderResponseSchema.safeParse({ order: tracking, trackingToken: "a".repeat(64) }).success,
    true,
  );
  assert.equal(
    createOrderResponseSchema.safeParse({ order: tracking, trackingToken: order.number }).success,
    false,
  );
});

test("events do not accept arbitrary personal data", () => {
  const event = {
    type: "order.ready",
    eventId: productId,
    orderId,
    occurredAt: now,
    orderVersion: 1,
  };
  assert.equal(domainEventSchema.safeParse(event).success, true);
  assert.equal(domainEventSchema.safeParse({ ...event, contact }).success, false);
  assert.equal(employeeRolePermissions.operations.includes("orders:manage"), false);
});

test("existing health and session contracts remain valid", () => {
  assert.equal(healthSchema.safeParse({ services: [], components: [] }).success, true);
  assert.equal(
    sessionSchema.safeParse({
      id: customerId,
      subject: "demo",
      role: "viewer",
      permissions: ["session:read"],
    }).success,
    true,
  );
});
