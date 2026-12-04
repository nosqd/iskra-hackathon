import { catalogListResponseSchema } from "@project/shared";
import { queryOptions } from "@tanstack/react-query";
import { request } from "../../../lib/api";

export const catalogOptions = queryOptions({
  queryKey: ["catalog"],
  queryFn: ({ signal }) =>
    request({ method: "GET", path: "/api/catalog", schema: catalogListResponseSchema, signal }),
  staleTime: 30_000,
  meta: { inlineError: true },
});
