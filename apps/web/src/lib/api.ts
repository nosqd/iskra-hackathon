import { apiErrorSchema, healthSchema } from "@project/shared";
import { queryOptions } from "@tanstack/react-query";
import type { z } from "zod";

export class ApiError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function get<T>(path: string, schema: z.ZodType<T>, signal: AbortSignal): Promise<T> {
  const response = await fetch(path, { headers: { Accept: "application/json" }, signal });
  const body: unknown = await response.json().catch(() => undefined);
  if (!response.ok) {
    const parsed = apiErrorSchema.safeParse(body);
    const error = parsed.success
      ? parsed.data.error
      : { code: "HTTP_ERROR", message: response.statusText };
    throw new ApiError(error.code, error.message, response.status);
  }

  return schema.parse(body);
}

export const healthOptions = queryOptions({
  queryKey: ["health"],
  queryFn: ({ signal }) => get("/api/health", healthSchema, signal),
  staleTime: 10_000,
  refetchInterval: 15_000,
});
