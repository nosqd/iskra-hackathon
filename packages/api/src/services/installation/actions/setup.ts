import { createHash, timingSafeEqual } from "node:crypto";
import {
  emptyParamsSchema,
  installationStateSchema,
  setupOptionsSchema,
  setupRequestSchema,
  type SetupRequest,
} from "@iskra/shared";
import { Errors, type Context } from "moleculer";
import { env } from "../../../env.js";
import { AccountModel } from "../../../models/account.js";
import { InstallationModel } from "../../../models/installation.js";
import {
  checkDependencies,
  configuredModules,
  defaultModules,
  installationId,
  installationState,
} from "../../../modules.js";
import { hashPassword } from "../../../password.js";
import { zodParams } from "../../../validation.js";
import { withEmployeeWrite } from "../../employees/write-lock.js";

function closed() {
  return new Errors.MoleculerClientError("Route or resource not found", 404, "NOT_FOUND");
}

export const setupOptions = {
  params: zodParams(emptyParamsSchema),
  async handler() {
    const { modules, setupRequired } = await installationState();
    if (!setupRequired) throw closed();
    const fixed = configuredModules();
    return setupOptionsSchema.parse({
      modules,
      available: fixed ?? defaultModules(),
      modulesLocked: Boolean(fixed),
    });
  },
};

function digest(value: string) {
  return createHash("sha256").update(value).digest();
}

export const setup = {
  params: zodParams(setupRequestSchema),
  tracing: false,
  async handler({ params }: Context<SetupRequest>) {
    if (!(await installationState()).setupRequired) throw closed();
    if (!timingSafeEqual(digest(params.secret), digest(env.ISKRA_SETUP_SECRET))) {
      throw new Errors.MoleculerClientError("Invalid installation secret", 403, "FORBIDDEN");
    }

    const { name, modules, subject, password } = params;
    const fixed = configuredModules();
    const available = fixed ?? defaultModules();
    if (
      modules.some((module) => !available.includes(module)) ||
      (fixed && fixed.length !== modules.length)
    ) {
      throw new Errors.MoleculerClientError(
        "Invalid installation modules",
        422,
        "VALIDATION_ERROR",
      );
    }

    const passwordHash = await hashPassword(password);
    await withEmployeeWrite(async (session) => {
      const current = await InstallationModel.findById(installationId).session(session);
      if (!current || current.name || (await AccountModel.exists({}).session(session))) {
        throw closed();
      }
      await checkDependencies(modules, session);
      await new AccountModel({ subject, role: "admin", passwordHash }).save({ session });
      current.modules = modules;
      current.name = name;
      await current.save({ session });
    });

    return installationStateSchema.parse(await installationState());
  },
};
