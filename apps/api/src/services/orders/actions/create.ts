import { createCipheriv, createDecipheriv, createHash, randomBytes, randomUUID } from "node:crypto";
import {
  createOrderRequestSchema,
  createOrderResponseSchema,
  domainEventSchema,
  idempotencyKeySchema,
  type CreateOrderRequest,
  type CreateOrderResponse,
  type DomainEvent,
} from "@project/shared";
import { Errors, type ActionSchema, type Context } from "moleculer";
import mongoose from "mongoose";
import { requireAccess, type RequestMeta } from "../../../auth.js";
import { env } from "../../../env.js";
import { CustomerModel } from "../../../models/customer.js";
import { OrderEventModel } from "../../../models/order-event.js";
import { OrderOperationModel } from "../../../models/order-operation.js";
import { OrderModel } from "../../../models/order.js";
import { ProductModel } from "../../../models/product.js";
import { zodParams } from "../../../validation.js";
import { toTrackingOrder } from "../order.js";

const encryptionKey = createHash("sha256")
  .update("iskra-order-replay-v1")
  .update(env.JWT_SECRET)
  .digest();

function encryptResponse(response: CreateOrderResponse): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey, iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(response)), cipher.final()]);
  return [iv, cipher.getAuthTag(), encrypted].map((part) => part.toString("base64url")).join(".");
}

function decryptResponse(value: string): CreateOrderResponse {
  const [iv, tag, encrypted] = value.split(".").map((part) => Buffer.from(part, "base64url"));
  if (!iv || !tag || !encrypted) throw new Error("Invalid encrypted order response");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey, iv);
  decipher.setAuthTag(tag);
  return createOrderResponseSchema.parse(
    JSON.parse(Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8")),
  );
}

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
  return decryptResponse(operation.encryptedResponse);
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
    const scope = actor ? `CRM:${actor.id}` : "WEB";
    const hashes = requestHashes(ctx.params);
    const previous = await replay(scope, key.data, hashes);
    if (previous) return previous;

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
        const ids = ctx.params.items.map(({ productId }) => productId);
        const products = await ProductModel.find({ _id: { $in: ids }, active: true })
          .session(session)
          .exec();
        if (products.length !== ids.length) {
          throw new Errors.MoleculerClientError("Product not found", 404, "NOT_FOUND");
        }
        const byId = new Map(products.map((product) => [product.id, product]));
        const items = ctx.params.items.map(({ productId, quantity }) => {
          const product = byId.get(productId);
          if (!product)
            throw new Errors.MoleculerClientError("Product not found", 404, "NOT_FOUND");
          const lineTotalMinor = product.priceMinor * quantity;
          if (!Number.isSafeInteger(lineTotalMinor)) {
            throw new Errors.MoleculerClientError(
              "Order amount is too large",
              422,
              "VALIDATION_ERROR",
            );
          }
          return {
            productId: product._id,
            sku: product.sku,
            name: product.name,
            type: product.type,
            quantity,
            unitPriceMinor: product.priceMinor,
            lineTotalMinor,
            shortageQuantity: 0,
          };
        });
        const totalMinor = items.reduce((sum, item) => sum + item.lineTotalMinor, 0);
        if (!Number.isSafeInteger(totalMinor)) {
          throw new Errors.MoleculerClientError(
            "Order amount is too large",
            422,
            "VALIDATION_ERROR",
          );
        }

        const contact = {
          name: ctx.params.contact.name,
          ...(ctx.params.contact.phone && { phone: ctx.params.contact.phone }),
          ...(ctx.params.contact.email && { email: ctx.params.contact.email }),
        };
        const customer = await new CustomerModel({ contact, telegramUserId: null }).save({
          session,
        });
        const trackingToken = randomBytes(32).toString("hex");
        const trackingTokenHash = createHash("sha256").update(trackingToken).digest("hex");
        const order = await new OrderModel({
          number: `ISK-${randomUUID()}`,
          source: actor ? "CRM" : "WEB",
          customerId: customer._id,
          contact,
          items,
          totalMinor,
          trackingTokenHash,
          desiredDueAt: ctx.params.desiredDueAt ? new Date(ctx.params.desiredDueAt) : null,
          confirmedDueAt: null,
          status: "NEW",
          assigneeId: null,
          version: 0,
        }).save({ session });
        const occurredAt = new Date();
        const audit = await new OrderEventModel({
          orderId: order._id,
          actorType: actor ? "EMPLOYEE" : "SYSTEM",
          actorId: actor ? new mongoose.Types.ObjectId(actor.id) : null,
          action: "CREATED",
          occurredAt,
          operationId: randomUUID(),
          status: "NEW",
          previousStatus: null,
          changedFields: ["contact", "items", "desiredDueAt", "source"],
        }).save({ session });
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
          occurredAt: occurredAt.toISOString(),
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
