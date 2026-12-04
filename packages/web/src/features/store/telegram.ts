import { useEffect, useState } from "react";

type ColorScheme = "light" | "dark";

interface TelegramWebApp {
  initData: string;
  colorScheme: ColorScheme;
  ready(): void;
  expand(): void;
  onEvent(event: "themeChanged", handler: () => void): void;
  offEvent(event: "themeChanged", handler: () => void): void;
}

declare global {
  interface Window {
    Telegram?: { WebApp?: TelegramWebApp };
  }
}

const miniAppKey = "iskra-telegram-launch";
let sdk: Promise<void> | undefined;

export function isTelegramLaunch() {
  const hasLaunchData = new URLSearchParams(location.hash.slice(1)).has("tgWebAppData");
  if (window.Telegram?.WebApp?.initData) return true;
  try {
    if (hasLaunchData) sessionStorage.setItem(miniAppKey, "1");
    return hasLaunchData || sessionStorage.getItem(miniAppKey) === "1";
  } catch {
    return hasLaunchData;
  }
}

export function loadTelegramSdk() {
  if (window.Telegram?.WebApp) return Promise.resolve();
  if (sdk) return sdk;
  sdk = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://telegram.org/js/telegram-web-app.js?65";
    script.addEventListener("load", () => resolve(), { once: true });
    script.addEventListener(
      "error",
      () => {
        sdk = undefined;
        script.remove();
        reject(new Error("Telegram SDK failed to load"));
      },
      { once: true },
    );
    document.head.append(script);
  });
  return sdk;
}

export function useTelegramColorScheme() {
  const [colorScheme, setColorScheme] = useState<ColorScheme>();

  useEffect(() => {
    if (!isTelegramLaunch()) return;
    let mounted = true;
    const root = document.documentElement;
    let disconnect: (() => void) | undefined;

    function connect() {
      const webApp = window.Telegram?.WebApp;
      if (!mounted || !webApp?.initData || disconnect) return;

      const updateTheme = () => setColorScheme(webApp.colorScheme);
      webApp.onEvent("themeChanged", updateTheme);
      updateTheme();
      root.classList.add("telegram-mini-app");
      webApp.ready();
      webApp.expand();

      disconnect = () => {
        webApp.offEvent("themeChanged", updateTheme);
        root.classList.remove("telegram-mini-app");
      };
    }

    void loadTelegramSdk().then(connect, () => undefined);

    return () => {
      mounted = false;
      disconnect?.();
    };
  }, []);

  return colorScheme;
}
