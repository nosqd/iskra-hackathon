import { customerAuthResponseSchema, type CustomerAuthResponse } from "@iskra/shared";
import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { StoreSessionContext } from "../telegram-session";

const storageKey = "iskra-customer-account";
const events = new EventTarget();
let current: CustomerAuthResponse | undefined;

try {
  const serialized = sessionStorage.getItem(storageKey);
  if (serialized) current = customerAuthResponseSchema.parse(JSON.parse(serialized));
} catch {
  current = undefined;
}

export function accountSession() {
  return current && Date.parse(current.session.expiresAt) > Date.now() ? current : undefined;
}

export function setAccountSession(credentials?: CustomerAuthResponse) {
  current =
    credentials &&
    customerAuthResponseSchema.parse({
      session: credentials.session,
      accessToken: credentials.accessToken,
    });
  try {
    if (current) sessionStorage.setItem(storageKey, JSON.stringify(current));
    else sessionStorage.removeItem(storageKey);
  } catch {
    // HACK: Keep the customer session in memory if browser storage is blocked.
  }
  events.dispatchEvent(new Event("change"));
}

function subscribe(listener: () => void) {
  events.addEventListener("change", listener);
  return () => events.removeEventListener("change", listener);
}

export function useAccountSession() {
  return useSyncExternalStore(subscribe, accountSession);
}

export function CustomerAccountProvider({ children }: { children: ReactNode }) {
  const credentials = useAccountSession();
  useEffect(() => {
    if (!credentials) return;
    const id = window.setTimeout(
      () => setAccountSession(),
      Math.max(0, Date.parse(credentials.session.expiresAt) - Date.now()),
    );
    return () => window.clearTimeout(id);
  }, [credentials]);
  return (
    <StoreSessionContext.Provider
      value={credentials ? { kind: "account", credentials } : { kind: "guest" }}
    >
      {children}
    </StoreSessionContext.Provider>
  );
}
