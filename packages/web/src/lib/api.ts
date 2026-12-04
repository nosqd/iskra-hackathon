import { apiErrorSchema, healthSchema } from "@iskra/shared";
import { mutationOptions, queryOptions } from "@tanstack/react-query";
import type { MutationFunction, QueryKey } from "@tanstack/react-query";
import type { z } from "zod";

export class ApiError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type RequestOptions<T> = {
  path: `/api/${string}`;
  schema: z.ZodType<T>;
  signal?: AbortSignal;
  auth?: string;
} & (
  | { method: "GET"; body?: never; idempotencyKey?: never }
  | { method: "POST" | "PATCH"; body?: unknown; idempotencyKey?: string }
);

export async function request<T>({
  method,
  path,
  schema,
  body,
  signal,
  auth,
  idempotencyKey,
}: RequestOptions<T>): Promise<T> {
  const headers = new Headers({ Accept: "application/json" });
  if (body !== undefined) headers.set("Content-Type", "application/json");
  if (auth) headers.set("Authorization", `Bearer ${auth}`);
  if (idempotencyKey) headers.set("Idempotency-Key", idempotencyKey);

  const response = await fetch(path, {
    method,
    headers,
    body: body === undefined ? null : JSON.stringify(body),
    signal: signal ?? null,
  });
  if (!response.ok) {
    const errorBody: unknown = await response.json().catch(() => undefined);
    signal?.throwIfAborted();
    const parsed = apiErrorSchema.safeParse(errorBody);
    if (!parsed.success) throw new ApiError("HTTP_ERROR", response.statusText, response.status);

    const { code, message, details } = parsed.data.error;
    throw new ApiError(code, message, response.status, details);
  }

  const data: unknown = response.status === 204 ? undefined : await response.json();
  return schema.parse(data);
}

export function apiMutationOptions<TData, TVariables>(
  mutationFn: MutationFunction<TData, TVariables>,
  invalidates: (data: TData, variables: TVariables) => readonly QueryKey[],
) {
  return mutationOptions({
    mutationFn,
    async onSuccess(data, variables, _onMutateResult, { client }) {
      await Promise.all(
        invalidates(data, variables).map((queryKey) => client.invalidateQueries({ queryKey })),
      );
    },
  });
}

export const healthOptions = queryOptions({
  queryKey: ["health"],
  meta: { inlineError: true },
  queryFn: ({ signal }) =>
    request({ method: "GET", path: "/api/health", schema: healthSchema, signal }),
  staleTime: 10_000,
  refetchInterval: 15_000,
});
