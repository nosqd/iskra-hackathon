import { createHash, randomBytes } from "node:crypto";
import {
  customerGoogleFinishSchema,
  customerGoogleRedirectSchema,
  customerGoogleStartSchema,
} from "@iskra/shared";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { Errors, type Context } from "moleculer";
import mongoose from "mongoose";
import { z, type output } from "zod";
import type { RequestMeta } from "../../../auth.js";
import { issueAccountSession, requireWebCustomer } from "../../../customer-auth.js";
import { env } from "../../../env.js";
import { CustomerAccountModel } from "../../../models/customer-account.js";
import { CustomerModel } from "../../../models/customer.js";
import { GoogleFlowModel } from "../../../models/google-flow.js";
import { requireModule } from "../../../modules.js";
import { zodParams } from "../../../validation.js";

const googleKeys = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
const identitySchema = z.object({
  sub: z.string().min(1).max(255),
  nonce: z.string(),
  name: z.string().trim().min(1).max(200).optional(),
  azp: z.string().optional(),
});

function invalidLogin() {
  return new Errors.MoleculerClientError(
    "Google sign-in could not be completed",
    401,
    "INVALID_GOOGLE_LOGIN",
  );
}

function digest(value: string) {
  return createHash("sha256").update(value).digest("base64url");
}

function requireGoogle() {
  requireModule("storefront", "public");
  if (!env.GOOGLE_LOGIN_ENABLED)
    throw new Errors.MoleculerClientError("Google sign-in unavailable", 404, "NOT_FOUND");
}

async function exchange(code: string, verifier: string, nonce: string) {
  const token = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: env.GOOGLE_REDIRECT_URI,
      grant_type: "authorization_code",
      code_verifier: verifier,
    }),
    signal: AbortSignal.timeout(10_000),
    redirect: "error",
  }).catch(() => {
    throw invalidLogin();
  });
  if (!token.ok) throw invalidLogin();
  const result = z.object({ id_token: z.string() }).safeParse(await token.json().catch(() => null));
  if (!result.success) throw invalidLogin();
  const verified = await jwtVerify(result.data.id_token, googleKeys, {
    issuer: ["https://accounts.google.com", "accounts.google.com"],
    audience: env.GOOGLE_CLIENT_ID,
    algorithms: ["RS256"],
    requiredClaims: ["sub", "exp", "iat", "nonce"],
  }).catch(() => {
    throw invalidLogin();
  });
  const identity = identitySchema.safeParse(verified.payload);
  if (
    !identity.success ||
    identity.data.nonce !== nonce ||
    (identity.data.azp !== undefined && identity.data.azp !== env.GOOGLE_CLIENT_ID)
  )
    throw invalidLogin();
  return identity.data;
}

export const googleStart = {
  params: zodParams(customerGoogleStartSchema),
  tracing: false,
  async handler(ctx: Context<output<typeof customerGoogleStartSchema>, RequestMeta>) {
    requireGoogle();
    const customer = ctx.params.link ? requireWebCustomer(ctx.meta.customer) : undefined;
    const state = randomBytes(32).toString("base64url");
    const verifier = randomBytes(32).toString("base64url");
    const nonce = randomBytes(32).toString("base64url");
    await new GoogleFlowModel({
      _id: digest(state),
      proofHash: digest(ctx.params.proof),
      verifier,
      nonce,
      expiresAt: new Date(Date.now() + 10 * 60_000),
      ...(customer && { customerId: customer.customerId }),
    }).save();
    const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    url.search = new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID,
      redirect_uri: env.GOOGLE_REDIRECT_URI,
      response_type: "code",
      scope: "openid profile",
      state,
      nonce,
      code_challenge_method: "S256",
      code_challenge: digest(verifier),
      prompt: "select_account",
    }).toString();
    return customerGoogleRedirectSchema.parse({ url: url.href });
  },
};

function googleConflict() {
  return new Errors.MoleculerClientError(
    "Google account is already linked",
    409,
    "GOOGLE_ALREADY_LINKED",
  );
}

async function linkGoogle(customerId: string, googleSubject: string) {
  try {
    const target = await CustomerAccountModel.findOneAndUpdate(
      {
        customerId,
        $or: [{ googleSubject: { $exists: false } }, { googleSubject }],
      },
      { $set: { googleSubject } },
      { returnDocument: "after" },
    ).lean();
    if (!target) throw googleConflict();
    return target;
  } catch (error) {
    if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000)
      throw googleConflict();
    throw error;
  }
}

async function loginGoogle(googleSubject: string, name: string) {
  try {
    return await mongoose.connection.transaction(async (session) => {
      const current = await CustomerAccountModel.findOne({ googleSubject }).session(session);
      if (current) return current;
      const profile = await new CustomerModel({ contact: { name } }).save({ session });
      return new CustomerAccountModel({ googleSubject, customerId: profile._id }).save({ session });
    });
  } catch (error) {
    if (!(error instanceof mongoose.mongo.MongoServerError) || error.code !== 11000) throw error;
    const winner = await CustomerAccountModel.findOne({ googleSubject });
    if (!winner) throw error;
    return winner;
  }
}

export const googleFinish = {
  params: zodParams(customerGoogleFinishSchema),
  tracing: false,
  async handler(ctx: Context<output<typeof customerGoogleFinishSchema>, RequestMeta>) {
    requireGoogle();
    const { state, proof, code } = ctx.params;
    const customerId = ctx.meta.customer?.telegramUserId
      ? undefined
      : ctx.meta.customer?.customerId;
    const flow = await GoogleFlowModel.findOneAndDelete({
      _id: digest(state),
      proofHash: digest(proof),
      expiresAt: { $gt: new Date() },
      $or: [{ customerId: { $exists: false } }, ...(customerId ? [{ customerId }] : [])],
    }).lean();
    if (!flow) throw invalidLogin();

    const identity = await exchange(code, flow.verifier, flow.nonce);
    const account = flow.customerId
      ? await linkGoogle(flow.customerId.toHexString(), identity.sub)
      : await loginGoogle(identity.sub, identity.name ?? "Google");
    return issueAccountSession(account.customerId.toHexString(), account.sessionVersion);
  },
};
