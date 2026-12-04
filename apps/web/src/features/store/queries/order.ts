import {
  createOrderResponseSchema,
  trackingOrderSchema,
  type CreateOrderRequest,
} from "@project/shared";
import { queryOptions } from "@tanstack/react-query";
import { request } from "../../../lib/api";

export const trackingOptions = (token: string) =>
  queryOptions({
    queryKey: ["tracking", token],
    queryFn: ({ signal }) =>
      request({
        method: "GET",
        path: `/api/tracking/${encodeURIComponent(token)}`,
        schema: trackingOrderSchema,
        signal,
      }),
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
    meta: { inlineError: true },
  });

export function createOrder(input: CreateOrderRequest, idempotencyKey: string) {
  return request({
    method: "POST",
    path: "/api/orders",
    body: input,
    idempotencyKey,
    schema: createOrderResponseSchema,
  });
}
