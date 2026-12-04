import { startImageUpload } from "./actions/start-image-upload.js";
import { manageList } from "./actions/manage-list.js";
import { create } from "./actions/create.js";
import { update } from "./actions/update.js";
import { deactivate } from "./actions/deactivate.js";
import { uploadImage } from "./actions/upload-image.js";
import { updateGallery } from "./actions/update-gallery.js";
import { readImage, workspaceImage } from "./actions/read-image.js";
import type { ServiceSchema } from "moleculer";
import { list, workspaceList } from "./actions/list.js";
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
    startImageUpload,
    uploadImage,
    updateGallery,
    readImage,
    workspaceImage,
    workspaceList,
  },
} satisfies ServiceSchema;
