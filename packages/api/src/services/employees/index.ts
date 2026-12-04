import type { ServiceSchema } from "moleculer";
import { audit } from "./actions/audit.js";
import { create, list, update } from "./actions/manage.js";

export const employeesService = {
  name: "employees",
  dependencies: ["database"],
  actions: { audit, create, list, update },
} satisfies ServiceSchema;
