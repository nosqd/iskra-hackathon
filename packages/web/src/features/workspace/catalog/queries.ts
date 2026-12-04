import {
  managedCatalogSchema,
  productSchema,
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
  | { kind: "images"; id: string; body: { revision: number; base64: string } };

export function useCatalogWrite() {
  const credentials = useWorkspaceCredentials();
  const client = useQueryClient();
  const queryKey = managedCatalogOptions(credentials).queryKey;
  return useMutation({
    ...apiMutationOptions(
      (operation: CatalogWrite) => {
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
