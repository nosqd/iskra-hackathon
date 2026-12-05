import type { IncomingMessage, ServerResponse } from "node:http";
import { apiErrorSchema, orderIssuesSchema } from "@iskra/shared";
import { Errors } from "moleculer";
import { env } from "../../env.js";

const publicErrors: Record<number, { code: string; message: string }> = {
  400: { code: "BAD_REQUEST", message: "Invalid request" },
  401: { code: "UNAUTHORIZED", message: "Authentication required" },
  403: { code: "FORBIDDEN", message: "Permission denied" },
  404: { code: "NOT_FOUND", message: "Route or resource not found" },
  405: { code: "METHOD_NOT_ALLOWED", message: "Method not allowed" },
  409: { code: "CONFLICT", message: "Request conflicts with the current state" },
  413: { code: "PAYLOAD_TOO_LARGE", message: "Request body is too large" },
  415: { code: "UNSUPPORTED_MEDIA_TYPE", message: "Unsupported content type or encoding" },
  422: { code: "VALIDATION_ERROR", message: "Invalid request parameters" },
  429: { code: "RATE_LIMITED", message: "Too many requests" },
  503: { code: "SERVICE_UNAVAILABLE", message: "Service unavailable" },
  504: { code: "GATEWAY_TIMEOUT", message: "Service request timed out" },
};

const businessMessages = new Map([
  ["MODULE_DISABLED", "Module disabled for this installation"],
  ["LAST_ADMIN", "At least one active administrator is required"],
  ["EMPLOYEE_EXISTS", "Employee login already exists"],
  ["CUSTOMER_USERNAME_EXISTS", "Username is in use"],
  ["GOOGLE_ALREADY_LINKED", "Google account is already linked"],
  ["SKU_EXISTS", "SKU already exists"],
  ["PRODUCT_CHANGED", "The product version has changed"],
  ["INVALID_PRODUCT_IMAGE", "Invalid product image"],
  ["IMAGE_UPLOAD_MISSING", "Image upload missing"],
  ["INVALID_IMAGE_UPLOAD", "Invalid image upload ticket"],
  ["IMAGE_LIMIT", "Product image limit reached"],
  ["PHYSICAL_STOCK_REQUIRED", "Only physical products can be received"],
  ["STOCK_QUANTITY_LIMIT", "Stock quantity is too large"],
  ["DUE_DATE_REQUIRED", "Agree a due date before confirming a shortage"],
  ["PRODUCTION_RUNNING", "Production is in progress"],
  ["VERSION_CONFLICT", "The resource version has changed"],
  ["INVALID_TRANSITION", "The requested status transition is invalid"],
  ["INSUFFICIENT_STOCK", "Insufficient stock"],
  ["IDEMPOTENCY_CONFLICT", "The idempotency key was already used for a different request"],
]);

const parserStatuses = new Map([
  ["entity.parse.failed", 400],
  ["request.aborted", 400],
  ["request.size.invalid", 400],
  ["entity.too.large", 413],
  ["charset.unsupported", 415],
  ["encoding.unsupported", 415],
]);

function errorStatus(error: unknown): number {
  if (error instanceof Errors.ServiceNotAvailableError) return 503;
  if (error instanceof Errors.RequestSkippedError) return 504;
  if (error instanceof Errors.MoleculerError) return publicErrors[error.code] ? error.code : 500;
  if (error instanceof Error && "type" in error && typeof error.type === "string") {
    return parserStatuses.get(error.type) ?? 500;
  }
  return 500;
}

export function sendError(req: IncomingMessage, res: ServerResponse, error: unknown) {
  if (res.headersSent || res.destroyed) return;

  const status = errorStatus(error);
  const businessMessage =
    (status === 409 || status === 422) && error instanceof Errors.MoleculerError
      ? businessMessages.get(error.type)
      : undefined;
  const details =
    status === 422 && error instanceof Errors.MoleculerError && error.type === "VALIDATION_ERROR"
      ? orderIssuesSchema.safeParse(error.data).data
      : undefined;
  const payload = {
    error:
      businessMessage && error instanceof Errors.MoleculerError
        ? { code: error.type, message: businessMessage }
        : {
            ...(publicErrors[status] ?? {
              code: "INTERNAL_ERROR",
              message: "Unexpected server error",
            }),
            ...(details && { details }),
          },
  };
  const origin = req.headers.origin;
  if (
    origin &&
    env.CORS_ORIGINS.includes(origin) &&
    !res.hasHeader("Access-Control-Allow-Origin")
  ) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.appendHeader("Vary", "Origin");
  }

  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  if (status === 401) res.setHeader("WWW-Authenticate", "Bearer");
  res.end(JSON.stringify(apiErrorSchema.parse(payload)));
  return status;
}
