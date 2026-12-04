import type { TelegramAuthResponse } from "@iskra/shared";
import { createContext, useContext } from "react";

type StoreSession =
  | { kind: "guest" }
  | { kind: "loading" }
  | { kind: "unavailable"; retry: () => void }
  | { kind: "telegram"; credentials: TelegramAuthResponse };

export const StoreSessionContext = createContext<StoreSession>({ kind: "guest" });

export function useStoreSession() {
  return useContext(StoreSessionContext);
}
