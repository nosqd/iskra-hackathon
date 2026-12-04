import {
  createOrderResponseSchema,
  customerOrdersSchema,
  type TelegramAuthResponse,
  trackingOrderSchema,
  type CreateOrderRequest,
} from "@iskra/shared";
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

export const customerOrdersKey = ["customer-orders"] as const;

export const customerOrdersOptions = ({ session, accessToken }: TelegramAuthResponse) =>
  queryOptions({
    queryKey: [...customerOrdersKey, session.customerId, session.expiresAt],
    queryFn: ({ signal }) =>
      request({
        method: "GET",
        path: "/api/customer/orders",
        schema: customerOrdersSchema,
        auth: accessToken,
        signal,
      }),
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
    meta: { inlineError: true },
  });

export function createOrder(input: CreateOrderRequest, idempotencyKey: string, auth?: string) {
  return request({
    method: "POST",
    path: "/api/orders",
    body: input,
    idempotencyKey,
    ...(auth && { auth }),
    schema: createOrderResponseSchema,
  });
}
