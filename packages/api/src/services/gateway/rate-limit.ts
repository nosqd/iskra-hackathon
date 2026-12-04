import type { IncomingMessage } from "node:http";
import { isIP } from "node:net";
import { env } from "../../env.js";

export function rateLimitKey(req: IncomingMessage): string {
  const forwardedIp = req.headers["x-forwarded-for"];
  if (env.TRUST_PROXY && typeof forwardedIp === "string" && isIP(forwardedIp)) {
    return forwardedIp;
  }
  return req.socket.remoteAddress ?? "unknown";
}
