import { telegramAuthResponseSchema } from "@iskra/shared";
import { useEffect, useState, type ReactNode } from "react";
import { request } from "../../../lib/api";
import { StoreSessionContext } from "../telegram-session";

function launchData() {
  return window.Telegram?.WebApp?.initData ?? "";
}

const openFromTelegram = new URLSearchParams(location.hash.slice(1)).has("tgWebAppData");

export function StoreSessionProvider({ children }: { children: ReactNode }) {
  const [initData, setInitData] = useState(launchData);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{
    attempt: number;
    credentials: Awaited<ReturnType<typeof login>> | null;
  }>();
  const [expired, setExpired] = useState(false);

  useEffect(() => {
    const script = document.getElementById("telegram-web-app");
    const onLoad = () => setInitData(launchData());
    script?.addEventListener("load", onLoad);
    onLoad();
    return () => script?.removeEventListener("load", onLoad);
  }, []);

  useEffect(() => {
    if (!initData) return;
    const controller = new AbortController();
    void login(initData, controller.signal).then(
      (credentials) => setResult({ attempt, credentials }),
      () => {
        if (!controller.signal.aborted) setResult({ attempt, credentials: null });
      },
    );
    return () => controller.abort();
  }, [attempt, initData]);

  const expiresAt = result?.credentials?.session.expiresAt;
  useEffect(() => {
    if (!expiresAt) return;
    const timeout = setTimeout(
      () => setExpired(true),
      Math.max(Date.parse(expiresAt) - Date.now(), 0),
    );
    return () => clearTimeout(timeout);
  }, [expiresAt]);

  function retry() {
    if (!initData) {
      window.location.reload();
      return;
    }
    setExpired(false);
    setAttempt((value) => value + 1);
  }

  if (!initData && !openFromTelegram) return children;
  const session =
    !initData || expired
      ? ({ kind: "unavailable", retry } as const)
      : result?.attempt !== attempt
        ? ({ kind: "loading" } as const)
        : result.credentials
          ? ({ kind: "telegram", credentials: result.credentials } as const)
          : ({ kind: "unavailable", retry } as const);

  return <StoreSessionContext.Provider value={session}>{children}</StoreSessionContext.Provider>;
}

function login(initData: string, signal: AbortSignal) {
  return request({
    method: "POST",
    path: "/api/auth/telegram",
    schema: telegramAuthResponseSchema,
    body: { initData },
    signal,
  });
}
