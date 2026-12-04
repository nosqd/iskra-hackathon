import { randomUUID } from "node:crypto";
import { idParamsSchema, productImageUploadFormSchema, productRevisionSchema } from "@iskra/shared";
import type { ActionSchema, Context } from "moleculer";
import type { output } from "zod";
import { requireAccess, type RequestMeta } from "../../../auth.js";
import { zodParams } from "../../../validation.js";
import { readProductForImageUpload } from "../product.js";
import { presignImageUpload } from "../storage.js";
import { issueUploadTicket, uploadFormLifetimeSeconds } from "../upload-ticket.js";

const params = productRevisionSchema.extend(idParamsSchema.shape);

export const startImageUpload = {
  params: zodParams(params),
  tracing: false,
  async handler(ctx: Context<output<typeof params>, RequestMeta>) {
    const employee = requireAccess(ctx.meta.user, "catalog:manage");
    const { id, revision } = ctx.params;
    await readProductForImageUpload(id, revision);
    const uploadId = randomUUID();
    const [form, ticket] = await Promise.all([
      presignImageUpload(uploadId, uploadFormLifetimeSeconds),
      issueUploadTicket(employee.id, id, uploadId, revision),
    ]);
    return productImageUploadFormSchema.parse({ ...form, ticket });
  },
} satisfies ActionSchema;
