import { z } from "zod";
import { createEmployeeSchema } from "./employees.js";

export const requiredModules = ["workspace", "accounts", "orders", "audit", "catalog"] as const;
export const optionalModules = [
  "sales",
  "storefront",
  "inventory",
  "production",
  "control",
  "telegramMiniApp",
  "telegramNotifications",
] as const;

export const moduleSchema = z.enum([...requiredModules, ...optionalModules]);
export type InstallationModule = z.infer<typeof moduleSchema>;
type OptionalModule = (typeof optionalModules)[number];

export const moduleDependencies: Record<OptionalModule, readonly InstallationModule[]> = {
  sales: ["catalog", "orders"],
  storefront: ["catalog", "orders"],
  inventory: ["catalog"],
  production: ["inventory"],
  control: ["orders"],
  telegramMiniApp: ["storefront"],
  telegramNotifications: ["telegramMiniApp", "orders"],
};

export const enabledModulesSchema = z.array(moduleSchema).superRefine((enabled, context) => {
  const modules = new Set(enabled);
  const issue = (message: string) => context.addIssue({ code: "custom", message });
  if (modules.size !== enabled.length) issue("Duplicate module");
  for (const module of requiredModules) {
    if (!modules.has(module)) issue(`Required module missing: ${module}`);
  }
  for (const module of optionalModules) {
    if (!modules.has(module)) continue;
    const missing = moduleDependencies[module].filter((dependency) => !modules.has(dependency));
    for (const dependency of missing) issue(`${module} requires ${dependency}`);
  }
});

const installationNameSchema = z.string().trim().min(1).max(100);

export const installationSchema = z.strictObject({ modules: enabledModulesSchema });
export const installationStateSchema = installationSchema.extend({
  name: installationNameSchema.optional(),
  setupRequired: z.boolean(),
});

export const setupOptionsSchema = z.strictObject({
  modules: enabledModulesSchema,
  available: z.array(moduleSchema),
  modulesLocked: z.boolean(),
});

export const setupRequestSchema = createEmployeeSchema.omit({ role: true }).extend({
  name: installationNameSchema,
  modules: enabledModulesSchema,
  secret: z.string().min(32).max(256),
});
export type SetupRequest = z.infer<typeof setupRequestSchema>;
export type Installation = z.infer<typeof installationSchema>;
