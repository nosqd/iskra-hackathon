import { createHash, randomUUID } from "node:crypto";
import {
  domainEventSchema,
  idempotencyKeySchema,
  type AuditActor,
  type BusinessPermission,
} from "@iskra/shared";
import { Errors, type Context } from "moleculer";
import mongoose, { type ClientSession } from "mongoose";
import type { ZodType } from "zod";
import { requireAccess, type RequestMeta } from "../../auth.js";
import { moduleEnabled } from "../../modules.js";
import { OrderModel } from "../../models/order.js";
import { ReadyIntentModel } from "../../models/ready-intent.js";
import { OrderOperationModel } from "../../models/order-operation.js";
import { parseRequest } from "../../validation.js";
import { decryptResponse, encryptResponse } from "./replay.js";

interface Mutation {
  session: ClientSession;
  actor: AuditActor;
  operationId: string;
  publish: (event: unknown) => void;
}

export async function runMutation<T, P>(
  ctx: Context<P, RequestMeta>,
  action: string,
  permission: BusinessPermission,
  schema: ZodType<T>,
  apply: (mutation: Mutation) => Promise<{ orderId: string; response: T }>,
): Promise<T> {
  const employee = requireAccess(ctx.meta.user, permission);
  const key = parseRequest(idempotencyKeySchema, ctx.meta.idempotencyKey);
  const scope = `${action}:${employee.id}`;
  const requestHash = createHash("sha256").update(JSON.stringify(ctx.params)).digest("hex");
  const operationId = randomUUID();

  async function replay(session: ClientSession | null) {
    const previous = await OrderOperationModel.findOne({ scope, key })
      .select("requestHash encryptedResponse")
      .session(session);
    if (!previous) return null;
    if (previous.requestHash !== requestHash) {
      throw new Errors.MoleculerClientError(
        "Idempotency key already used",
        409,
        "IDEMPOTENCY_CONFLICT",
      );
    }
    return { response: decryptResponse(previous.encryptedResponse, schema), events: [] };
  }

  const result = await mongoose.connection
    .transaction(async (session) => {
      const previous = await replay(session);
      if (previous) return previous;

      const events: ReturnType<typeof domainEventSchema.parse>[] = [];
      const { response, orderId } = await apply({
        session,
        actor: { type: "EMPLOYEE", id: employee.id },
        operationId,
        publish: (event) => events.push(domainEventSchema.parse(event)),
      });
      const ready = events.find((event) => event.type === "order.ready");
      if (
        ready &&
        moduleEnabled("telegramNotifications") &&
        (await OrderModel.exists({ _id: orderId, source: "TELEGRAM" }).session(session))
      ) {
        await new ReadyIntentModel(ready).save({ session });
      }
      await new OrderOperationModel({
        scope,
        key,
        requestHash,
        orderId,
        encryptedResponse: encryptResponse(response),
      }).save({ session });
      return { response, events };
    })
    .catch(async (error: unknown) => {
      if (!(error instanceof mongoose.mongo.MongoServerError) || error.code !== 11000) throw error;
      const committed = await replay(null);
      if (committed) return committed;
      throw new Errors.MoleculerClientError(
        "Concurrent operation conflicts with stored data",
        409,
        "CONFLICT",
      );
    });

  for (const event of result.events) {
    await ctx.broker.emit(event.type, event).catch(() => {
      ctx.broker.logger.warn("Order operation event delivery failed", event.type);
    });
  }
  return result.response;
}
