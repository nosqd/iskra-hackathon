import {
  employeeLoginResponseSchema,
  employeeSessionSchema,
  type EmployeeLoginRequest,
} from "@iskra/shared";
import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import { z } from "zod";
import { ApiError, request } from "./api";

const sessionKey = "iskra-employee-session";
const credentialsSchema = employeeLoginResponseSchema
  .pick({ accessToken: true, expiresAt: true })
  .extend({ id: z.uuid() });
type Credentials = z.infer<typeof credentialsSchema>;

const sessionEvents = new EventTarget();

let credentials: Credentials | undefined;
try {
  const stored = sessionStorage.getItem(sessionKey);
  if (stored) credentials = credentialsSchema.parse(JSON.parse(stored));
} catch {
  credentials = undefined;
}

export function getCredentials() {
  return credentials;
}

function subscribe(listener: () => void) {
  sessionEvents.addEventListener("change", listener);
  return () => sessionEvents.removeEventListener("change", listener);
}

export function useEmployeeCredentials() {
  return useSyncExternalStore(subscribe, getCredentials);
}

export function isExpired({ expiresAt }: Credentials) {
  return Date.parse(expiresAt) <= Date.now();
}

export function isSessionRejected(error: unknown) {
  return error instanceof ApiError && (error.status === 401 || error.status === 403);
}

export function sessionOptions({ id, accessToken }: Credentials) {
  return queryOptions({
    queryKey: ["employee-session", id],
    queryFn: ({ signal }) =>
      request({
        method: "GET",
        path: "/api/session",
        schema: employeeSessionSchema,
        auth: accessToken,
        signal,
      }),
    staleTime: 30_000,
    refetchInterval: 30_000,
    meta: { inlineError: true },
  });
}

export async function signIn(body: EmployeeLoginRequest) {
  const { accessToken, expiresAt } = await request({
    method: "POST",
    path: "/api/session/login",
    schema: employeeLoginResponseSchema,
    body,
  });
  credentials = { accessToken, expiresAt, id: crypto.randomUUID() };
  sessionEvents.dispatchEvent(new Event("change"));
  try {
    sessionStorage.setItem(sessionKey, JSON.stringify(credentials));
  } catch {
    // HACK: Keep the session in memory if the browser blocks storage.
  }
}

export function clearSession(queryClient: QueryClient, current: Credentials) {
  if (credentials?.id !== current.id) return;
  credentials = undefined;
  sessionEvents.dispatchEvent(new Event("change"));
  queryClient.removeQueries({ queryKey: sessionOptions(current).queryKey, exact: true });
  try {
    sessionStorage.removeItem(sessionKey);
  } catch {
    // HACK: The in-memory session is already cleared when browser storage is blocked.
  }
}
