import {
  customerAccountSchema,
  customerAuthOptionsSchema,
  customerGoogleRedirectSchema,
  customerLoginResponseSchema,
} from "@iskra/shared";
import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { request } from "../../../lib/api";
import { customerOrdersKey } from "../queries/order";
import { accountSession, setAccountSession } from "./session";

const googleFlowKey = "iskra-google-flow";
const flowSchema = z.object({
  state: z.string(),
  proof: z.string(),
  next: z.string(),
  link: z.boolean(),
});

export function storeReturn(value?: string) {
  if (!value?.startsWith("/")) return "/my-orders";
  const url = URL.parse(value, window.location.origin);
  if (
    !url ||
    url.origin !== window.location.origin ||
    (!["/", "/cart", "/checkout", "/my-orders", "/account", "/status"].includes(
      url.pathname.replace(/\/$/, "") || "/",
    ) &&
      !/^\/products\/[a-f0-9]{24}\/?$/i.test(url.pathname) &&
      !/^\/tracking\/[a-f0-9]{64}\/?$/.test(url.pathname))
  )
    return "/my-orders";
  return `${url.pathname}${url.search}${url.hash}`;
}

export function clearCustomerAccount(queryClient: QueryClient) {
  setAccountSession();
  queryClient.removeQueries({ queryKey: ["customer-account"] });
  queryClient.removeQueries({ queryKey: customerOrdersKey });
}

export const authOptions = queryOptions({
  queryKey: ["customer-auth-options"],
  queryFn: ({ signal }) =>
    request({
      method: "GET",
      path: "/api/customer/auth/options",
      schema: customerAuthOptionsSchema,
      signal,
    }),
  staleTime: 30_000,
});

export const accountOptions = (token: string, id: string) =>
  queryOptions({
    queryKey: ["customer-account", id],
    queryFn: ({ signal }) =>
      request({
        method: "GET",
        path: "/api/customer/account",
        schema: customerAccountSchema,
        signal,
        auth: token,
      }),
    meta: { inlineError: true },
  });

export async function startGoogle(next: string, link: boolean) {
  const proof = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
  const auth = link ? accountSession()?.accessToken : undefined;
  const { url } = await request({
    method: "POST",
    path: "/api/customer/auth/google/start",
    body: { proof, link },
    schema: customerGoogleRedirectSchema,
    ...(auth && { auth }),
  });
  const provider = new URL(url);
  const state = provider.searchParams.get("state");
  if (provider.origin !== "https://accounts.google.com" || !state)
    throw new Error("Invalid OAuth URL");
  sessionStorage.setItem(
    googleFlowKey,
    JSON.stringify({ state, proof, next: storeReturn(next), link }),
  );
  window.location.assign(url);
}

export async function finishGoogle(code: string | null, state: string | null) {
  const raw = sessionStorage.getItem(googleFlowKey);
  const flow = flowSchema.safeParse(raw ? JSON.parse(raw) : null);
  if (!flow.success || flow.data.state !== state) throw new Error("Invalid OAuth state");
  sessionStorage.removeItem(googleFlowKey);
  if (!code) throw new Error("Google sign-in cancelled");
  const auth = flow.data.link ? accountSession()?.accessToken : undefined;
  const credentials = await request({
    method: "POST",
    path: "/api/customer/auth/google/finish",
    body: { code, state, proof: flow.data.proof },
    schema: customerLoginResponseSchema,
    ...(auth && { auth }),
  });
  setAccountSession(credentials);
  return storeReturn(flow.data.next);
}
