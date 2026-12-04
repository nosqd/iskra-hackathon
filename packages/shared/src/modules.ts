import { z } from "zod";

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

const dependencies: Record<OptionalModule, readonly InstallationModule[]> = {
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
    const missing = dependencies[module].filter((dependency) => !modules.has(dependency));
    for (const dependency of missing) issue(`${module} requires ${dependency}`);
  }
});

export const installationSchema = z.strictObject({ modules: enabledModulesSchema });
export type Installation = z.infer<typeof installationSchema>;
