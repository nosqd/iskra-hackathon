import { createContext } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";

type ThemeMode = "light" | "dark";

export const ThemeModeContext = createContext<ThemeMode>("light");

interface UiState {
  themeMode: ThemeMode | undefined;
  setThemeMode: (themeMode: ThemeMode) => void;
}

export const useUiState = create<UiState>()(
  persist(
    (set) => ({
      themeMode: undefined,
      setThemeMode: (themeMode) => set({ themeMode }),
    }),
    { name: "dashboard-ui" },
  ),
);
