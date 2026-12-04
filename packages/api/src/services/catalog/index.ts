import { manageList } from "./actions/manage-list.js";
import { create } from "./actions/create.js";
import { update } from "./actions/update.js";
import { deactivate } from "./actions/deactivate.js";
import { uploadImage } from "./actions/upload-image.js";
import { updateGallery } from "./actions/update-gallery.js";
import { readImage } from "./actions/read-image.js";
import type { ServiceSchema } from "moleculer";
import { list } from "./actions/list.js";
import { read } from "./actions/read.js";

export const catalogService = {
  name: "catalog",
  dependencies: ["database"],
  actions: {
    list,
    read,
    manageList,
    create,
    update,
    deactivate,
    uploadImage,
    updateGallery,
    readImage,
  },
} satisfies ServiceSchema;
