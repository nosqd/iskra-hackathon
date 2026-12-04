import {
  emptyParamsSchema,
  healthSchema,
  type Health,
  type HealthInstance,
  type ServiceHealth,
} from "@project/shared";
import type { ActionSchema, Context } from "moleculer";
import { z } from "zod";
import type { RequestMeta } from "../../../auth.js";
import { zodParams } from "../../../validation.js";
import { databaseReadinessSchema } from "../../database/actions/readiness.js";

const registeredServiceSchema = z.object({
  name: z.string().min(1),
  fullName: z.string().min(1),
  version: z.union([z.number(), z.string()]).nullish(),
});

const nodeRegistrySchema = z.array(
  z.object({
    id: z.string().min(1),
    available: z.boolean(),
    services: z.array(registeredServiceSchema).nullish(),
  }),
);

type RegistryEntry = z.infer<typeof registeredServiceSchema> & {
  nodeID: string;
  available: boolean;
};
type HealthContext = Context<Record<string, never>, RequestMeta>;

async function isInstanceReady(ctx: HealthContext, entry: RegistryEntry): Promise<boolean> {
  if (!entry.available) return false;
  if (entry.name !== "database") return true;

  try {
    const result = await ctx.call(
      `${entry.fullName}.readiness`,
      {},
      { nodeID: entry.nodeID, timeout: 1_000 },
    );
    return databaseReadinessSchema.parse(result).ready;
  } catch {
    return false;
  }
}

function summarize(instances: HealthInstance[]): ServiceHealth["status"] {
  if (instances.every(({ status }) => status === "available")) return "available";
  if (instances.some(({ status }) => status === "available")) return "degraded";
  return "unavailable";
}

export const read = {
  params: zodParams(emptyParamsSchema),
  async handler(ctx: HealthContext): Promise<Health> {
    const snapshot = await ctx.call(
      "$node.list",
      { withServices: true, onlyAvailable: false },
      { nodeID: ctx.broker.nodeID },
    );
    const entries = nodeRegistrySchema
      .parse(snapshot)
      .flatMap(({ id, available, services }) =>
        (services ?? [])
          .filter(({ name }) => !name.startsWith("$"))
          .map((service) => ({ ...service, nodeID: id, available })),
      );
    const results = await Promise.all(
      entries.map(async (entry) => ({
        entry,
        instance: {
          nodeId: entry.nodeID,
          status: (await isInstanceReady(ctx, entry)) ? "available" : "unavailable",
        } satisfies HealthInstance,
      })),
    );

    const groups = new Map<string, Omit<ServiceHealth, "status">>();
    for (const { entry, instance } of results) {
      const group = groups.get(entry.fullName) ?? {
        name: entry.name,
        fullName: entry.fullName,
        version: entry.version ?? null,
        instances: [],
      };
      group.instances.push(instance);
      groups.set(entry.fullName, group);
    }

    const services = Array.from(groups.values(), (group) => ({
      ...group,
      instances: group.instances.toSorted((a, b) => a.nodeId.localeCompare(b.nodeId)),
      status: summarize(group.instances),
    })).toSorted((a, b) => a.fullName.localeCompare(b.fullName));

    const isAvailable = (name: string) =>
      services.some((service) => service.name === name && service.status !== "unavailable");

    return healthSchema.parse({
      services,
      components: [
        { name: "api", status: isAvailable("gateway") ? "healthy" : "unavailable" },
        { name: "database", status: isAvailable("database") ? "healthy" : "unavailable" },
      ],
    });
  },
} satisfies ActionSchema;
