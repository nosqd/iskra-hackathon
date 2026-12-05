import type { ServiceSchema } from "moleculer";
import { storefront } from "./actions/storefront.js";
import { setup, setupOptions } from "./actions/setup.js";
import { read, state } from "./actions/read.js";

export const installationService = {
  name: "installation",
  dependencies: ["database"],
  actions: { read, state, storefront, setup, setupOptions },
} satisfies ServiceSchema;
