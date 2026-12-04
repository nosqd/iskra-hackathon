import { z } from "zod";

export const objectIdSchema = z.string().regex(/^[0-9a-f]{24}$/);
export const timestampSchema = z.iso.datetime();
export const quantitySchema = z.int().positive();
export const nonnegativeQuantitySchema = z.int().nonnegative();
export const moneyMinorSchema = z.int().nonnegative();
export const versionSchema = z.int().nonnegative();
export const idempotencyKeySchema = z.uuid();
export const trackingTokenSchema = z.string().regex(/^[0-9a-f]{64}$/);

export const domainErrorCodeSchema = z.enum([
  "BAD_REQUEST",
  "UNAUTHORIZED",
  "FORBIDDEN",
  "NOT_FOUND",
  "CONFLICT",
  "VALIDATION_ERROR",
  "RATE_LIMITED",
  "INTERNAL_ERROR",
  "SERVICE_UNAVAILABLE",
  "GATEWAY_TIMEOUT",
  "VERSION_CONFLICT",
  "INVALID_TRANSITION",
  "INSUFFICIENT_STOCK",
  "DUE_DATE_REQUIRED",
  "PRODUCTION_RUNNING",
  "IDEMPOTENCY_CONFLICT",
]);

export const idParamsSchema = z.strictObject({ id: objectIdSchema });
export const versionRequestSchema = z.strictObject({ version: versionSchema });
export const versionedIdParamsSchema = versionRequestSchema.extend(idParamsSchema.shape);
export type VersionedIdParams = z.infer<typeof versionedIdParamsSchema>;
export const trackingParamsSchema = z.strictObject({ token: trackingTokenSchema });

export type DomainErrorCode = z.infer<typeof domainErrorCodeSchema>;
