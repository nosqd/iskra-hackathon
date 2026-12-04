import type { ServiceSchema } from "moleculer";
import { storefront } from "./actions/storefront.js";
import { read } from "./actions/read.js";

export const installationService = {
  name: "installation",
  dependencies: ["database"],
  actions: { read, storefront },
} satisfies ServiceSchema;
