import { validateOrderPhone } from "../validation.js";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import {
  createOrderRequestSchema,
  createOrderResponseSchema,
  domainEventSchema,
  idempotencyKeySchema,
  type CreateOrderRequest,
  type CreateOrderResponse,
  type DomainEvent,
} from "@iskra/shared";
import { Errors, type ActionSchema, type Context } from "moleculer";
import mongoose from "mongoose";
import { requireAccess, type RequestMeta } from "../../../auth.js";
import { requireCustomer } from "../../../customer-auth.js";
import { CustomerModel } from "../../../models/customer.js";
import { OrderOperationModel } from "../../../models/order-operation.js";
import { OrderModel } from "../../../models/order.js";
import { moduleEnabled, requireModule } from "../../../modules.js";
import { zodParams } from "../../../validation.js";
import { appendOrderEvent } from "../audit.js";
import { toTrackingOrder } from "../order.js";
import { priceItems } from "../pricing.js";
import { decryptResponse, encryptResponse } from "../replay.js";

function requestHashes(input: CreateOrderRequest) {
  const normalized = {
    ...input,
    items: input.items.toSorted((first, second) => first.productId.localeCompare(second.productId)),
    desiredDueAt: input.desiredDueAt === null ? null : new Date(input.desiredDueAt).toISOString(),
  };
  return {
    normalized: createHash("sha256").update(JSON.stringify(normalized)).digest("hex"),
    legacy: createHash("sha256").update(JSON.stringify(input)).digest("hex"),
  };
}

async function replay(scope: string, key: string, hashes: ReturnType<typeof requestHashes>) {
  const operation = await OrderOperationModel.findOne({ scope, key })
    .select("requestHash encryptedResponse")
    .exec();
  if (!operation) return null;
  if (operation.requestHash !== hashes.normalized && operation.requestHash !== hashes.legacy) {
    throw new Errors.MoleculerClientError(
      "Idempotency key already used",
      409,
      "IDEMPOTENCY_CONFLICT",
    );
  }
  return decryptResponse(operation.encryptedResponse, createOrderResponseSchema);
}

export const create = {
  params: zodParams(createOrderRequestSchema),
  tracing: false,
  async handler(ctx: Context<CreateOrderRequest, RequestMeta>): Promise<CreateOrderResponse> {
    const key = idempotencyKeySchema.safeParse(ctx.meta.idempotencyKey);
    if (!key.success) {
      throw new Errors.MoleculerClientError("Idempotency key required", 422, "VALIDATION_ERROR");
    }
    const actor = ctx.meta.user ? requireAccess(ctx.meta.user, "orders:create") : null;
    const customerSession = ctx.meta.customer ? requireCustomer(ctx.meta.customer) : null;
    if (actor) requireModule("sales");
    else
      requireModule(customerSession?.telegramUserId ? "telegramMiniApp" : "storefront", "public");
    const source = actor ? "CRM" : customerSession?.telegramUserId ? "TELEGRAM" : "WEB";
    const scope = actor
      ? `CRM:${actor.id}`
      : customerSession
        ? `${customerSession.telegramUserId ? "TELEGRAM" : "ACCOUNT"}:${customerSession.customerId}`
        : "WEB";
    const hashes = requestHashes(ctx.params);
    const previous = await replay(scope, key.data, hashes);
    if (previous) return previous;
    validateOrderPhone(ctx.params.contact.phone);

    if (
      !actor &&
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(key.data)
    ) {
      throw new Errors.MoleculerClientError(
        "Guest checkout requires a random UUIDv4",
        422,
        "VALIDATION_ERROR",
      );
    }

    const session = await mongoose.startSession();
    let response: CreateOrderResponse | undefined;
    let event: DomainEvent | undefined;
    try {
      await session.withTransaction(async () => {
        const { items, totalMinor } = await priceItems(ctx.params.items, session);
        const contact = {
          name: ctx.params.contact.name,
          ...(ctx.params.contact.phone && { phone: ctx.params.contact.phone }),
          ...(ctx.params.contact.email && { email: ctx.params.contact.email }),
        };
        const customer = customerSession
          ? await CustomerModel.findOne({
              _id: customerSession.customerId,
              ...(customerSession.telegramUserId && {
                telegramUserId: customerSession.telegramUserId,
              }),
            })
              .session(session)
              .exec()
          : await new CustomerModel({ contact, telegramUserId: null }).save({ session });
        if (!customer)
          throw new Errors.MoleculerClientError("Customer session required", 401, "UNAUTHORIZED");
        const trackingToken = randomBytes(32).toString("hex");
        const trackingTokenHash = createHash("sha256").update(trackingToken).digest("hex");
        const order = await new OrderModel({
          number: `ISK-${randomUUID()}`,
          source,
          ...(customerSession && !customerSession.telegramUserId && { accountOrder: true }),
          customerId: customer._id,
          contact,
          items,
          totalMinor,
          trackingTokenHash,
          desiredDueAt: ctx.params.desiredDueAt ? new Date(ctx.params.desiredDueAt) : null,
          confirmedDueAt: null,
          status: "NEW",
          inventoryUnchecked: !moduleEnabled("inventory"),
          assigneeId: null,
          version: 0,
        }).save({ session });
        const audit = await appendOrderEvent(session, {
          orderId: order._id,
          actor: actor ? { type: "EMPLOYEE", id: actor.id } : { type: "SYSTEM" },
          action: "CREATED",
          operationId: randomUUID(),
          status: order.status,
          previousStatus: null,
          changedFields: ["contact", "items", "desiredDueAt", "source"],
        });
        response = createOrderResponseSchema.parse({
          order: toTrackingOrder(order),
          trackingToken,
        });
        await OrderOperationModel.create(
          [
            {
              scope,
              key: key.data,
              requestHash: hashes.normalized,
              orderId: order._id,
              encryptedResponse: encryptResponse(response),
            },
          ],
          { session },
        );
        event = domainEventSchema.parse({
          eventId: audit.id,
          orderId: order.id,
          occurredAt: audit.occurredAt.toISOString(),
          orderVersion: 0,
          type: "order.created",
        });
      });
    } catch (error) {
      const duplicate = error instanceof mongoose.mongo.MongoServerError && error.code === 11000;
      const committed = duplicate ? await replay(scope, key.data, hashes) : null;
      if (committed) return committed;
      throw error;
    } finally {
      await session.endSession();
    }
    if (!response || !event) throw new Error("Order transaction did not commit");
    await ctx.broker.emit("order.created", event).catch(() => {
      ctx.broker.logger.warn("Order creation event delivery failed");
    });
    return response;
  },
} satisfies ActionSchema;
