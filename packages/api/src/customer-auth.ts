import { createHmac } from "node:crypto";
import { customerSessionSchema, telegramAuthResponseSchema } from "@iskra/shared";
import { errors as jwtErrors, jwtVerify, SignJWT } from "jose";
import { Errors } from "moleculer";
import { env } from "./env.js";

const tokenType = "iskra-customer+jwt";
const lifetimeSeconds = 8 * 60 * 60;
const audience = `${env.JWT_AUDIENCE}:customer`;
const signingKey = createHmac("sha256", env.JWT_SECRET)
  .update("iskra:telegram-customer-session:v1")
  .digest();

export async function issueCustomerSession(customerId: string, telegramUserId: string) {
  const issuedAt = Math.floor(Date.now() / 1000);
  const expiresAt = issuedAt + lifetimeSeconds;
  const accessToken = await new SignJWT({ telegramUserId })
    .setProtectedHeader({ alg: "HS256", typ: tokenType })
    .setSubject(customerId)
    .setIssuer(env.JWT_ISSUER)
    .setAudience(audience)
    .setIssuedAt(issuedAt)
    .setExpirationTime(expiresAt)
    .sign(signingKey);
  return telegramAuthResponseSchema.parse({
    session: { customerId, telegramUserId, expiresAt: new Date(expiresAt * 1000).toISOString() },
    accessToken,
  });
}

export async function authenticateCustomer(authorization: string | undefined) {
  const token = /^Bearer ([^\s]+)$/i.exec(authorization ?? "")?.[1];
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, signingKey, {
      issuer: env.JWT_ISSUER,
      audience,
      typ: tokenType,
      algorithms: ["HS256"],
      requiredClaims: ["sub", "exp", "telegramUserId"],
    });
    const parsed = customerSessionSchema.safeParse({
      customerId: payload.sub,
      telegramUserId: payload.telegramUserId,
      expiresAt: new Date(Number(payload.exp) * 1000).toISOString(),
    });
    return parsed.success ? parsed.data : null;
  } catch (error) {
    if (error instanceof jwtErrors.JOSEError) return null;
    throw error;
  }
}

export function requireCustomer(value: unknown) {
  const parsed = customerSessionSchema.safeParse(value);
  if (!parsed.success || Date.parse(parsed.data.expiresAt) <= Date.now()) {
    throw new Errors.MoleculerClientError("Customer session required", 401, "UNAUTHORIZED");
  }
  return parsed.data;
}
