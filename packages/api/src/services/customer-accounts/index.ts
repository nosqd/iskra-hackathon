import type { ServiceSchema } from "moleculer";
import { account, claim, options } from "./actions/account.js";
import { googleFinish, googleStart } from "./actions/google.js";
import { login, recover, register } from "./actions/local.js";

export const customerAccountsService = {
  name: "customerAccounts",
  dependencies: ["database"],
  actions: { account, claim, options, googleFinish, googleStart, login, recover, register },
} satisfies ServiceSchema;
