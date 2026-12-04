import {
  employeeLoginRequestSchema,
  type EmployeeLoginRequest,
  type EmployeeLoginResponse,
} from "@iskra/shared";
import { Errors, type ActionSchema, type Context } from "moleculer";
import { issueEmployeeLogin, toEmployeeSession } from "../../../auth.js";
import { AccountModel } from "../../../models/account.js";
import { verifyPassword } from "../../../password.js";
import { zodParams } from "../../../validation.js";

export const login = {
  params: zodParams(employeeLoginRequestSchema),
  tracing: false,
  async handler(ctx: Context<EmployeeLoginRequest>): Promise<EmployeeLoginResponse> {
    const { subject, password } = ctx.params;
    const account = await AccountModel.findOne({ subject }).select("+passwordHash").lean().exec();
    const matches = await verifyPassword(password, account?.passwordHash);
    if (!account || account.disabled || !matches) {
      throw new Errors.MoleculerClientError("Invalid credentials", 401, "UNAUTHORIZED");
    }

    return issueEmployeeLogin(
      toEmployeeSession({
        id: account._id.toHexString(),
        subject: account.subject,
        role: account.role,
      }),
      account.sessionVersion ?? 0,
    );
  },
} satisfies ActionSchema;
