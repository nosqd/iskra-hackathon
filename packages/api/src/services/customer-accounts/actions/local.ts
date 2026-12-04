import { createHash, randomBytes } from "node:crypto";
import {
  customerLoginResponseSchema,
  customerLoginSchema,
  customerRecoverySchema,
  customerRegisterSchema,
} from "@iskra/shared";
import { Errors, type Context } from "moleculer";
import mongoose from "mongoose";
import type { output } from "zod";
import { issueAccountSession } from "../../../customer-auth.js";
import { CustomerAccountModel } from "../../../models/customer-account.js";
import { CustomerModel } from "../../../models/customer.js";
import { requireModule } from "../../../modules.js";
import { hashPassword, verifyPassword } from "../../../password.js";
import { zodParams } from "../../../validation.js";

function recoveryHash(code: string) {
  return createHash("sha256").update(code).digest("hex");
}

function invalidCredentials() {
  return new Errors.MoleculerClientError("Invalid credentials", 401, "UNAUTHORIZED");
}

export const register = {
  params: zodParams(customerRegisterSchema),
  tracing: false,
  async handler(ctx: Context<output<typeof customerRegisterSchema>>) {
    requireModule("storefront", "public");
    const { username, name, password } = ctx.params;
    const recoveryCode = randomBytes(32).toString("base64url");
    const passwordHash = await hashPassword(password);
    try {
      const account = await mongoose.connection.transaction(async (session) => {
        const profile = await new CustomerModel({ contact: { name } }).save({ session });
        return new CustomerAccountModel({
          customerId: profile._id,
          username,
          passwordHash,
          recoveryHash: recoveryHash(recoveryCode),
        }).save({ session });
      });
      return customerLoginResponseSchema.parse({
        ...(await issueAccountSession(account.customerId.toHexString(), account.sessionVersion)),
        recoveryCode,
      });
    } catch (error) {
      if (!(error instanceof mongoose.mongo.MongoServerError) || error.code !== 11000) throw error;
      throw new Errors.MoleculerClientError("Username is in use", 409, "CUSTOMER_USERNAME_EXISTS");
    }
  },
};

export const login = {
  params: zodParams(customerLoginSchema),
  tracing: false,
  async handler(ctx: Context<output<typeof customerLoginSchema>>) {
    requireModule("storefront", "public");
    const { username, password } = ctx.params;
    const account = await CustomerAccountModel.findOne({ username }).select("+passwordHash").lean();
    const matches = await verifyPassword(password, account?.passwordHash);
    if (!matches || !account) throw invalidCredentials();
    return issueAccountSession(account.customerId.toHexString(), account.sessionVersion);
  },
};

export const recover = {
  params: zodParams(customerRecoverySchema),
  tracing: false,
  async handler(ctx: Context<output<typeof customerRecoverySchema>>) {
    requireModule("storefront", "public");
    const { username, recoveryCode: previous, password } = ctx.params;
    const match = { username, recoveryHash: recoveryHash(previous) };
    const recoveryCode = randomBytes(32).toString("base64url");
    const passwordHash = await hashPassword(password);
    const account = await CustomerAccountModel.findOneAndUpdate(
      match,
      {
        $set: { passwordHash, recoveryHash: recoveryHash(recoveryCode) },
        $inc: { sessionVersion: 1 },
      },
      { returnDocument: "after" },
    ).lean();
    if (!account) throw invalidCredentials();
    return customerLoginResponseSchema.parse({
      ...(await issueAccountSession(account.customerId.toHexString(), account.sessionVersion)),
      recoveryCode,
    });
  },
};
