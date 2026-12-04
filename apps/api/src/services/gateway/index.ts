import { isIP } from "node:net";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Service, ServiceSchema } from "moleculer";
import ApiGateway, { type ApiSettingsSchema } from "moleculer-web";
import { env } from "../../env.js";
import { sendError } from "./errors.js";
import { routes } from "./routes.js";

function rateLimitKey(req: IncomingMessage): string {
  const forwardedIp = req.headers["x-forwarded-for"];
  if (env.TRUST_PROXY && typeof forwardedIp === "string" && isIP(forwardedIp)) {
    return forwardedIp;
  }
  return req.socket.remoteAddress ?? "unknown";
}

export const gatewayService = {
  name: "gateway",
  mixins: [ApiGateway],
  dependencies: ["health", "session", "catalog", "inventory"],
  settings: {
    ip: env.HOST,
    port: env.PORT,
    logRequest: null,
    logRequestParams: null,
    logResponse: null,
    logResponseData: null,
    cors: {
      origin: env.CORS_ORIGINS,
      methods: ["GET", "POST", "PATCH", "OPTIONS"],
      allowedHeaders: ["Authorization", "Content-Type", "Idempotency-Key"],
      credentials: false,
    },
    rateLimit: { window: 60_000, limit: 240, headers: true, key: rateLimitKey },
    onError: sendError,
    routes,
  },
  actions: {
    rest: { tracing: false },
  },
  methods: {
    errorHandler(this: Service, req: IncomingMessage, res: ServerResponse, error: unknown) {
      const status = sendError(req, res, error);
      if (status && status >= 500) this.logger.error("Gateway request failed", status);
    },
  },
} satisfies ServiceSchema<ApiSettingsSchema>;
