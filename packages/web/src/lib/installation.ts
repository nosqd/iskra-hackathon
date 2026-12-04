import { installationSchema } from "@iskra/shared";
import { queryOptions } from "@tanstack/react-query";
import { request } from "./api";

export const installationOptions = queryOptions({
  queryKey: ["installation"],
  queryFn: ({ signal }) =>
    request({ method: "GET", path: "/api/installation", schema: installationSchema, signal }),
  staleTime: 5_000,
  meta: { inlineError: true },
});
