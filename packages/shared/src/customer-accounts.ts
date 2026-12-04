import { z } from "zod";
import { customerAuthResponseSchema } from "./access.js";
import { accountPasswordSchema } from "./employees.js";
import { trackingTokenSchema } from "./domain.js";

const username = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9][a-z0-9._-]{2,63}$/);
const password = z.string().min(1).max(256);
const name = z.string().trim().min(1).max(200);
const proof = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
const recoveryCode = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9_-]{43}$/);

export const customerRegisterSchema = z.strictObject({
  username,
  name,
  password: accountPasswordSchema,
});
export const customerLoginSchema = z.strictObject({ username, password });
export const customerRecoverySchema = z.strictObject({
  username,
  recoveryCode,
  password: accountPasswordSchema,
});
export const customerLoginResponseSchema = customerAuthResponseSchema.extend({
  recoveryCode: recoveryCode.optional(),
});
export const customerAccountSchema = z.strictObject({
  name,
  username: username.nullable(),
  googleLinked: z.boolean(),
});
export const customerAuthOptionsSchema = z.strictObject({ google: z.boolean() });
export const customerGoogleStartSchema = z.strictObject({ proof, link: z.boolean() });
export const customerGoogleRedirectSchema = z.strictObject({ url: z.string().url() });
export const customerGoogleFinishSchema = z.strictObject({
  state: proof,
  proof,
  code: z.string().min(1).max(4096),
});
export const customerClaimSchema = z.strictObject({
  token: trackingTokenSchema,
  contact: z.string().trim().min(3).max(254),
});
