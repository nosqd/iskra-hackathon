import {
  createOrderRequestSchema,
  orderIssues,
  updateOrderParamsSchema,
  updateOrderRequestSchema,
} from "@iskra/shared";
import { Errors, Validators, type Middleware, type ServiceBroker } from "moleculer";
import type { ZodType } from "zod";

const orderSchemas = new Set<ZodType>([
  createOrderRequestSchema,
  updateOrderParamsSchema,
  updateOrderRequestSchema,
]);

export function parseRequest<T>(schema: ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new Errors.MoleculerClientError(
      "Invalid request parameters",
      422,
      "VALIDATION_ERROR",
      orderSchemas.has(schema) ? { fields: orderIssues(result.error.issues) } : undefined,
    );
  }
  return result.data;
}

export function zodParams(schema: ZodType) {
  return {
    $$zod: (input: unknown) => parseRequest(schema, input ?? {}),
  };
}

export class ZodValidator extends Validators.Fastest {
  override middleware(broker: ServiceBroker): Middleware {
    const builtIn: Middleware = super.middleware(broker);
    return {
      ...builtIn,
      localAction(next, action) {
        const parse = action.params?.$$zod;
        if (typeof parse !== "function") {
          return builtIn.localAction?.call(this, next, action) ?? next;
        }

        return async function (ctx) {
          ctx.params = parse(ctx.params);
          return next.call(this, ctx);
        };
      },
    };
  }
}
