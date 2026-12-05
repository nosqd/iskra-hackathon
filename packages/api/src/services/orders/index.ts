import { search } from "./actions/search.js";
import type { ServiceSchema } from "moleculer";
import { customerList } from "./actions/customer-list.js";
import { create } from "./actions/create.js";
import { confirm } from "./actions/confirm.js";
import { cancel, complete } from "./actions/settle.js";
import { update } from "./actions/update.js";
import { history } from "./actions/history.js";
import { list } from "./actions/list.js";
import { read } from "./actions/read.js";
import { track } from "./actions/track.js";

export const ordersService = {
  name: "orders",
  dependencies: ["database"],
  actions: {
    create,
    customerList,
    history,
    list,
    search,
    read,
    track,
    update,
    confirm,
    cancel,
    complete,
  },
} satisfies ServiceSchema;
