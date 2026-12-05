import { installationStateSchema, setupOptionsSchema, type SetupRequest } from "@iskra/shared";
import { queryOptions } from "@tanstack/react-query";
import { request } from "./api";

export const installationOptions = queryOptions({
  queryKey: ["installation"],
  queryFn: ({ signal }) =>
    request({
      method: "GET",
      path: "/api/installation/state",
      schema: installationStateSchema,
      signal,
    }),
  staleTime: 5_000,
  meta: { inlineError: true },
});

export const setupOptions = queryOptions({
  queryKey: ["installation", "setup"],
  queryFn: ({ signal }) =>
    request({ method: "GET", path: "/api/installation/setup", schema: setupOptionsSchema, signal }),
  meta: { inlineError: true },
});

export function finishSetup(body: SetupRequest) {
  return request({
    method: "POST",
    path: "/api/installation/setup",
    schema: installationStateSchema,
    body,
  });
}
