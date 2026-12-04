import type { ServiceSchema } from "moleculer";
import { login } from "./actions/login.js";
import { read } from "./actions/read.js";

export const sessionService = {
  name: "session",
  dependencies: ["database"],
  actions: { read, login },
} satisfies ServiceSchema;
