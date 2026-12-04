import type { CustomerAuthResponse } from "@iskra/shared";
import { createContext, useContext } from "react";

type StoreSession =
  | { kind: "guest" }
  | { kind: "loading" }
  | { kind: "unavailable"; retry: () => void }
  | { kind: "account" | "telegram"; credentials: CustomerAuthResponse };

export const StoreSessionContext = createContext<StoreSession>({ kind: "guest" });

export function useStoreSession() {
  return useContext(StoreSessionContext);
}
