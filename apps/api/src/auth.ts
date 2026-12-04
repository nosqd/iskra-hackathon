import { sessionSchema, type Permission, type Role, type Session } from "@project/shared";
import { errors as jwtErrors, jwtVerify } from "jose";
import { Errors } from "moleculer";
import { env } from "./env.js";
import { AccountModel } from "./models/account.js";

export interface RequestMeta {
  user?: Session;
  idempotencyKey?: string;
}

const rolePermissions: Record<Role, Permission[]> = {
  viewer: ["session:read"],
  admin: ["session:read", "dashboard:manage"],
};

export async function authenticateBearer(authorization: string | undefined) {
  const token = /^Bearer ([^\s]+)$/i.exec(authorization ?? "")?.[1];
  if (!token) throw new Errors.MoleculerClientError("Bearer token required", 401, "UNAUTHORIZED");

  const subject = await verifySubject(token);
  const account = await AccountModel.findOne({ subject }).select("subject role").lean().exec();
  if (!account)
    throw new Errors.MoleculerClientError("Account is not authorized", 403, "FORBIDDEN");

  return sessionSchema.parse({
    id: account._id.toHexString(),
    subject: account.subject,
    role: account.role,
    permissions: rolePermissions[account.role],
  });
}

async function verifySubject(token: string): Promise<string> {
  try {
    const { payload } = await jwtVerify(token, env.JWT_SECRET, {
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
      algorithms: ["HS256"],
      requiredClaims: ["sub", "exp"],
    });
    if (payload.sub?.trim()) return payload.sub;
  } catch (error) {
    if (!(error instanceof jwtErrors.JOSEError)) throw error;
  }
  throw new Errors.MoleculerClientError("Invalid bearer token", 401, "UNAUTHORIZED");
}

export function requireAccess(
  user: Session | undefined,
  roles: readonly Role[],
  permission: Permission,
): Session {
  if (!user) throw new Errors.MoleculerClientError("Authentication required", 401, "UNAUTHORIZED");
  if (!roles.includes(user.role) || !user.permissions.includes(permission)) {
    throw new Errors.MoleculerClientError("Permission denied", 403, "FORBIDDEN");
  }
  return user;
}
