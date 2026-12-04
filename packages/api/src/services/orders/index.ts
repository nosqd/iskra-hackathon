import type { ServiceSchema } from "moleculer";
import { create } from "./actions/create.js";
import { list } from "./actions/list.js";
import { read } from "./actions/read.js";
import { track } from "./actions/track.js";

export const ordersService = {
  name: "orders",
  dependencies: ["database"],
  actions: { create, list, read, track },
} satisfies ServiceSchema;
