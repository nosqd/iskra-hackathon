import { isIP } from "node:net";
import type { IncomingMessage, ServerResponse } from "node:http";
import { apiErrorSchema } from "@project/shared";
import { Errors, type Context, type ServiceSchema } from "moleculer";
import ApiGateway, { type ApiSettingsSchema } from "moleculer-web";
import { authenticateBearer, requireAccess, type RequestMeta } from "../../auth.js";
import { env } from "../../env.js";
import { sessionRoles } from "../session/actions/read.js";

function rateLimitKey(req: IncomingMessage): string {
  const forwardedIp = req.headers["x-forwarded-for"];
  if (env.TRUST_PROXY && typeof forwardedIp === "string" && isIP(forwardedIp)) {
    return forwardedIp;
  }
  return req.socket.remoteAddress ?? "unknown";
}

const publicErrors: Record<number, { code: string; message: string }> = {
  400: { code: "BAD_REQUEST", message: "Invalid request" },
  401: { code: "UNAUTHORIZED", message: "Authentication required" },
  403: { code: "FORBIDDEN", message: "Permission denied" },
  404: { code: "NOT_FOUND", message: "Resource not found" },
  405: { code: "METHOD_NOT_ALLOWED", message: "Method not allowed" },
  413: { code: "PAYLOAD_TOO_LARGE", message: "Request body is too large" },
  415: { code: "UNSUPPORTED_MEDIA_TYPE", message: "Unsupported content type" },
  422: { code: "VALIDATION_ERROR", message: "Invalid request parameters" },
  429: { code: "RATE_LIMITED", message: "Too many requests" },
  503: { code: "SERVICE_UNAVAILABLE", message: "Service unavailable" },
  504: { code: "GATEWAY_TIMEOUT", message: "Service request timed out" },
};

function sendError(_req: IncomingMessage, res: ServerResponse, error: unknown) {
  const code = error instanceof Errors.MoleculerError ? error.code : undefined;
  const status = typeof code === "number" && publicErrors[code] ? code : 500;
  const payload = {
    error: publicErrors[status] ?? { code: "INTERNAL_ERROR", message: "Unexpected server error" },
  };
  if (error instanceof Errors.MoleculerClientError && (status === 401 || status === 403)) {
    payload.error = { code: error.type, message: error.message };
  }
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  if (status === 401) res.setHeader("WWW-Authenticate", "Bearer");
  res.end(JSON.stringify(apiErrorSchema.parse(payload)));
}

function noStore(
  _ctx: Context,
  _route: unknown,
  _req: IncomingMessage,
  res: ServerResponse,
  data: unknown,
) {
  res.setHeader("Cache-Control", "no-store");
  return data;
}

export const gatewayService = {
  name: "gateway",
  mixins: [ApiGateway],
  dependencies: ["health", "session", "catalog"],
  settings: {
    ip: env.HOST,
    port: env.PORT,
    logRequestParams: null,
    logResponseData: null,
    cors: {
      origin: env.CORS_ORIGINS,
      methods: ["GET", "OPTIONS"],
      allowedHeaders: ["Authorization", "Content-Type"],
      credentials: false,
    },
    rateLimit: { window: 60_000, limit: 240, headers: true, key: rateLimitKey },
    onError: sendError,
    routes: [
      {
        path: "/api/session",
        mappingPolicy: "restrict",
        whitelist: ["session.read"],
        aliases: { "GET /": "session.read" },
        authentication: true,
        authorization: true,
        bodyParsers: { json: false, urlencoded: false },
        onAfterCall: noStore,
      },
      {
        path: "/api",
        mappingPolicy: "restrict",
        whitelist: ["health.read", "catalog.list", "catalog.read"],
        aliases: {
          "GET health": "health.read",
          "GET catalog": "catalog.list",
          "GET catalog/:id": "catalog.read",
        },
        bodyParsers: { json: false, urlencoded: false },
        onAfterCall: noStore,
      },
    ],
  },
  methods: {
    async authenticate(_ctx: Context, _route: unknown, req: IncomingMessage) {
      return authenticateBearer(req.headers.authorization);
    },
    authorize(ctx: Context<unknown, RequestMeta>) {
      requireAccess(ctx.meta.user, sessionRoles, "session:read");
    },
  },
} satisfies ServiceSchema<ApiSettingsSchema>;
