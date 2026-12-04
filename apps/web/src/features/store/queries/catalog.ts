import { catalogListResponseSchema, catalogReadResponseSchema } from "@project/shared";
import { queryOptions } from "@tanstack/react-query";
import { request } from "../../../lib/api";

export const catalogOptions = queryOptions({
  queryKey: ["catalog"],
  queryFn: ({ signal }) =>
    request({ method: "GET", path: "/api/catalog", schema: catalogListResponseSchema, signal }),
  staleTime: 30_000,
  meta: { inlineError: true },
});

export const productOptions = (id: string) =>
  queryOptions({
    queryKey: ["catalog", id],
    queryFn: ({ signal }) =>
      request({
        method: "GET",
        path: `/api/catalog/${encodeURIComponent(id)}`,
        schema: catalogReadResponseSchema,
        signal,
      }),
    staleTime: 30_000,
    meta: { inlineError: true },
  });
