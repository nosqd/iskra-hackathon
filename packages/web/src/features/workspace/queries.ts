import {
  managedCustomerListSchema,
  managedCustomerDetailSchema,
  analyticsOverviewSchema,
  catalogListResponseSchema,
  createOrderResponseSchema,
  inventoryListResponseSchema,
  orderHistoryResponseSchema,
  orderListResponseSchema,
  orderSearchPageSchema,
  type OrderSearch,
  orderSchema,
  productionListResponseSchema,
  productionTaskSchema,
  type CreateOrderRequest,
  type UpdateOrderRequest,
} from "@iskra/shared";
import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouteContext } from "@tanstack/react-router";
import { useRef } from "react";
import type { z } from "zod";
import { ApiError, apiMutationOptions, request } from "../../lib/api";

type Credentials = ReturnType<typeof useWorkspaceCredentials>;
type WorkspaceResource = "orders" | "inventory" | "production" | "analytics";

export function useWorkspaceCredentials() {
  return useRouteContext({ from: "/workspace/_protected" }).credentials;
}

function readOptions<T>(
  credentials: Credentials,
  resource: WorkspaceResource,
  suffix: string[],
  schema: z.ZodType<T>,
) {
  return queryOptions({
    queryKey: ["workspace", credentials.id, resource, ...suffix],
    queryFn: ({ signal }) =>
      request({
        method: "GET",
        path: `/api/${[resource, ...suffix].join("/")}`,
        auth: credentials.accessToken,
        schema,
        signal,
      }),
  });
}

export const internalCatalogOptions = ({ id, accessToken }: Credentials) =>
  queryOptions({
    queryKey: ["workspace", id, "catalog", "products"],
    queryFn: ({ signal }) =>
      request({
        method: "GET",
        path: "/api/workspace/catalog/products",
        auth: accessToken,
        schema: catalogListResponseSchema,
        signal,
      }),
  });

export const ordersOptions = (credentials: Credentials) =>
  readOptions(credentials, "orders", [], orderListResponseSchema);
export function orderSearchOptions(credentials: Credentials, filters: OrderSearch) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined) params.set(key, String(value));
  }
  return queryOptions({
    queryKey: ["workspace", credentials.id, "orders", "search", filters],
    queryFn: ({ signal }) =>
      request({
        method: "GET",
        path: `/api/orders/search?${params}`,
        schema: orderSearchPageSchema,
        auth: credentials.accessToken,
        signal,
      }),
  });
}

export const orderOptions = (credentials: Credentials, id: string) =>
  readOptions(credentials, "orders", [id], orderSchema);
export const historyOptions = (credentials: Credentials, id: string) =>
  readOptions(credentials, "orders", [id, "history"], orderHistoryResponseSchema);
export const orderTasksOptions = (credentials: Credentials, id: string) =>
  readOptions(credentials, "orders", [id, "production"], productionListResponseSchema);
export const inventoryOptions = (credentials: Credentials) =>
  readOptions(credentials, "inventory", [], inventoryListResponseSchema);
export const productionOptions = (credentials: Credentials) =>
  readOptions(credentials, "production", [], productionListResponseSchema);

export const overviewOptions = (credentials: Credentials) =>
  queryOptions({
    ...readOptions(credentials, "analytics", ["overview"], analyticsOverviewSchema),
    staleTime: 10_000,
    refetchInterval: 15_000,
    meta: { inlineError: true },
  });

type OrderOperation = "confirm" | "cancel" | "complete";

type WorkspaceWrite =
  | { kind: "create"; body: CreateOrderRequest }
  | { kind: "update"; id: string; body: UpdateOrderRequest }
  | { kind: "order"; id: string; action: OrderOperation; version: number }
  | { kind: "production"; id: string; version: number };

export function useWorkspaceWrite(inline = false) {
  const credentials = useWorkspaceCredentials();
  const client = useQueryClient();
  const queryKey = ["workspace", credentials.id];
  const last = useRef<{ signature: string; key: string }>(null);
  const busy = useRef(false);
  const mutation = useMutation({
    ...apiMutationOptions(
      async (operation: WorkspaceWrite & { key: string }) => {
        const common = { auth: credentials.accessToken, idempotencyKey: operation.key };
        switch (operation.kind) {
          case "create":
            return request({
              ...common,
              method: "POST",
              path: "/api/orders",
              body: operation.body,
              schema: createOrderResponseSchema,
            });
          case "update":
            return request({
              ...common,
              method: "PATCH",
              path: `/api/orders/${operation.id}`,
              body: operation.body,
              schema: orderSchema,
            });
          case "order":
            return request({
              ...common,
              method: "POST",
              path: `/api/orders/${operation.id}/${operation.action}`,
              body: { version: operation.version },
              schema: orderSchema,
            });
          case "production":
            return request({
              ...common,
              method: "POST",
              path: `/api/production/${operation.id}/complete`,
              body: { version: operation.version },
              schema: productionTaskSchema,
            });
        }
      },
      () => [queryKey],
    ),
    meta: { inlineError: inline },
    async onError(error, operation) {
      if (
        error instanceof ApiError &&
        error.status === 409 &&
        !(inline && operation.kind === "update")
      )
        await client.invalidateQueries({ queryKey });
    },
  });

  async function submit(
    operation: WorkspaceWrite,
    onSuccess?: () => void,
    onError?: (error: unknown) => void,
  ) {
    if (busy.current) return;
    const signature = JSON.stringify(operation);
    if (last.current?.signature !== signature)
      last.current = { signature, key: crypto.randomUUID() };
    busy.current = true;
    try {
      await mutation.mutateAsync({ ...operation, key: last.current.key });
      last.current = null;
      onSuccess?.();
    } catch (error) {
      onError?.(error);
    } finally {
      busy.current = false;
    }
  }

  return { isPending: mutation.isPending, submit };
}

export const customersOptions = (
  credentials: Credentials,
  filters: { q?: string | undefined; page: number },
) => {
  const params = new URLSearchParams({ page: String(filters.page) });
  if (filters.q) params.set("q", filters.q);
  return queryOptions({
    queryKey: ["workspace", credentials.id, "customers", filters],
    queryFn: ({ signal }) =>
      request({
        method: "GET",
        path: `/api/workspace/customers?${params}`,
        schema: managedCustomerListSchema,
        auth: credentials.accessToken,
        signal,
      }),
  });
};

export const customerOptions = (credentials: Credentials, id: string) =>
  queryOptions({
    queryKey: ["workspace", credentials.id, "customers", id],
    queryFn: ({ signal }) =>
      request({
        method: "GET",
        path: `/api/workspace/customers/${id}`,
        schema: managedCustomerDetailSchema,
        auth: credentials.accessToken,
        signal,
      }),
  });
