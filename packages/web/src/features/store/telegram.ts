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

export function useTelegramColorScheme() {
  const [colorScheme, setColorScheme] = useState<ColorScheme>();

  useEffect(() => {
    const script = document.getElementById("telegram-web-app");
    const root = document.documentElement;
    let disconnect: (() => void) | undefined;

    function connect() {
      const webApp = window.Telegram?.WebApp;
      if (!webApp?.initData || disconnect) return;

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

    script?.addEventListener("load", connect);
    connect();

    return () => {
      script?.removeEventListener("load", connect);
      disconnect?.();
    };
  }, []);

  return colorScheme;
}
