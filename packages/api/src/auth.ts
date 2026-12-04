import {
  employeeLoginResponseSchema,
  employeeRolePermissions,
  employeeSessionSchema,
  type BusinessPermission,
  type CustomerSession,
  type EmployeeSession,
} from "@iskra/shared";
import { errors as jwtErrors, jwtVerify, SignJWT } from "jose";
import { Errors } from "moleculer";
import { env } from "./env.js";
import { AccountModel } from "./models/account.js";

export interface RequestMeta {
  user?: EmployeeSession;
  customer?: CustomerSession;
  idempotencyKey?: string;
}

const employeeTokenLifetimeSeconds = 30 * 60;

export function toEmployeeSession(account: Pick<EmployeeSession, "id" | "subject" | "role">) {
  const { id, subject, role } = account;
  return employeeSessionSchema.parse({
    id,
    subject,
    role,
    permissions: employeeRolePermissions[role],
  });
}

export async function issueEmployeeLogin(session: EmployeeSession, version: number) {
  const issuedAt = Math.floor(Date.now() / 1000);
  const expiresAt = issuedAt + employeeTokenLifetimeSeconds;
  const accessToken = await new SignJWT({ iskra_employee_version: version })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(session.subject)
    .setIssuer(env.JWT_ISSUER)
    .setAudience(env.JWT_AUDIENCE)
    .setIssuedAt(issuedAt)
    .setExpirationTime(expiresAt)
    .sign(env.JWT_SECRET);
  return employeeLoginResponseSchema.parse({
    session,
    accessToken,
    expiresAt: new Date(expiresAt * 1000).toISOString(),
  });
}

export async function authenticateBearer(authorization: string | undefined) {
  const token = /^Bearer ([^\s]+)$/i.exec(authorization ?? "")?.[1];
  if (!token) throw new Errors.MoleculerClientError("Bearer token required", 401, "UNAUTHORIZED");

  const claims = await verifyEmployeeToken(token);
  const account = await AccountModel.findOne({ subject: claims.sub, disabled: { $ne: true } })
    .select("subject role sessionVersion sessionsInvalidatedAt")
    .lean();
  if (!account)
    throw new Errors.MoleculerClientError("Account is not authorized", 403, "FORBIDDEN");

  const version = account.sessionVersion ?? 0;
  const cutoff = Math.floor((account.sessionsInvalidatedAt?.getTime() ?? 0) / 1000);
  const valid =
    claims.ver === undefined ? version === 0 || (claims.iat ?? 0) > cutoff : claims.ver === version;
  if (!valid) throw new Errors.MoleculerClientError("Session expired", 401, "UNAUTHORIZED");

  return toEmployeeSession({
    id: account._id.toHexString(),
    subject: account.subject,
    role: account.role,
  });
}

async function verifyEmployeeToken(token: string) {
  try {
    const { payload } = await jwtVerify(token, env.JWT_SECRET, {
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
      algorithms: ["HS256"],
      requiredClaims: ["sub", "exp"],
    });
    if (payload.sub?.trim())
      return { sub: payload.sub, ver: payload.iskra_employee_version, iat: payload.iat };
  } catch (error) {
    if (!(error instanceof jwtErrors.JOSEError)) throw error;
  }
  throw new Errors.MoleculerClientError("Invalid bearer token", 401, "UNAUTHORIZED");
}

export function requireAccess(user: unknown, permission: BusinessPermission): EmployeeSession {
  if (!user) throw new Errors.MoleculerClientError("Authentication required", 401, "UNAUTHORIZED");
  const session = employeeSessionSchema.safeParse(user);
  if (!session.success) {
    throw new Errors.MoleculerClientError("Permission denied", 403, "FORBIDDEN");
  }
  const rolePermissions: readonly BusinessPermission[] = employeeRolePermissions[session.data.role];
  if (!rolePermissions.includes(permission) || !session.data.permissions.includes(permission)) {
    throw new Errors.MoleculerClientError("Permission denied", 403, "FORBIDDEN");
  }
  return session.data;
}
