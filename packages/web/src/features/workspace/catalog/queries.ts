import { z } from "zod";
import {
  managedCatalogSchema,
  productSchema,
  productImageUploadFormSchema,
  type ProductInput,
  type productGallerySchema,
  type productUpdateSchema,
} from "@iskra/shared";
import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import type { output } from "zod";
import { ApiError, apiMutationOptions, request } from "../../../lib/api";
import { useWorkspaceCredentials } from "../queries";

type Credentials = ReturnType<typeof useWorkspaceCredentials>;

export const managedCatalogOptions = (credentials: Credentials) =>
  queryOptions({
    queryKey: ["workspace", credentials.id, "catalog"],
    queryFn: ({ signal }) =>
      request({
        method: "GET",
        path: "/api/workspace/catalog",
        auth: credentials.accessToken,
        schema: managedCatalogSchema,
        signal,
      }),
  });

type CatalogWrite =
  | { kind: "create"; body: ProductInput }
  | { kind: "update"; id: string; body: output<typeof productUpdateSchema> }
  | { kind: "deactivate"; id: string; body: { revision: number } }
  | { kind: "gallery"; id: string; body: output<typeof productGallerySchema> }
  | { kind: "images"; id: string; revision: number; file: File };

async function uploadProductImage(auth: string, id: string, revision: number, file: File) {
  const path = `/api/workspace/catalog/${id}/images` as const;
  const { url, fields, ticket } = await request({
    method: "POST",
    path: `${path}/upload-form`,
    auth,
    body: { revision },
    schema: productImageUploadFormSchema,
  });
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) form.append(name, value);
  form.append("file", file);
  const uploaded = await fetch(url, {
    method: "POST",
    body: form,
    credentials: "omit",
    redirect: "error",
    signal: AbortSignal.timeout(90_000),
  });
  if (!uploaded.ok)
    throw new ApiError("IMAGE_UPLOAD_FAILED", "Image upload failed", uploaded.status);
  return request({ method: "POST", path, auth, body: { ticket }, schema: productSchema });
}

export function useCatalogWrite() {
  const credentials = useWorkspaceCredentials();
  const client = useQueryClient();
  const queryKey = managedCatalogOptions(credentials).queryKey;
  return useMutation({
    ...apiMutationOptions(
      (operation: CatalogWrite) => {
        if (operation.kind === "images") {
          return uploadProductImage(
            credentials.accessToken,
            operation.id,
            operation.revision,
            operation.file,
          );
        }
        const common = {
          auth: credentials.accessToken,
          schema: productSchema,
          body: operation.body,
        };
        if (operation.kind === "create") {
          return request({ ...common, method: "POST", path: "/api/workspace/catalog" });
        }
        const path = `/api/workspace/catalog/${operation.id}` as const;
        if (operation.kind === "update") return request({ ...common, method: "PATCH", path });
        return request({
          ...common,
          method: operation.kind === "gallery" ? "PATCH" : "POST",
          path: `${path}/${operation.kind}`,
        });
      },
      () => [queryKey, ["catalog"]],
    ),
    async onError(error) {
      if (error instanceof ApiError && error.code === "PRODUCT_CHANGED")
        await client.invalidateQueries({ queryKey });
    },
  });
}

export function workspaceImageOptions(
  credentials: ReturnType<typeof useWorkspaceCredentials>,
  productId: string,
  imageId: string,
) {
  return queryOptions({
    queryKey: ["workspace", credentials.id, "catalog-image", productId, imageId],
    queryFn: ({ signal }) =>
      request({
        method: "GET",
        path: `/api/workspace/catalog/${productId}/images/${imageId}`,
        schema: z.string(),
        auth: credentials.accessToken,
        signal,
      }),
    staleTime: 60_000,
  });
}
