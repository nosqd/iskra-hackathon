import { theme, type ThemeConfig } from "antd";

function primaryActionText(dark: boolean) {
  return dark ? "#21150d" : "#ffffff";
}

export function designTheme(dark: boolean): ThemeConfig {
  return {
    algorithm: dark ? theme.darkAlgorithm : theme.defaultAlgorithm,
    token: {
      colorPrimary: dark ? "#f28b46" : "#be4611",
      colorLink: dark ? "#f5a46e" : "#a83b0b",
      colorBgLayout: dark ? "#191a1c" : "#fafaf9",
      colorBgContainer: dark ? "#222426" : "#ffffff",
      colorBorder: dark ? "#484b4e" : "#d6d7d4",
      colorText: dark ? "#f1f1ef" : "#242526",
      colorTextSecondary: dark ? "#b5b7b8" : "#5b6063",
      colorTextDescription: dark ? "#b5b7b8" : "#5b6063",
      colorTextPlaceholder: dark ? "#9a9c9e" : "#74787b",
      borderRadius: 8,
      fontFamily: '"Golos Text", system-ui, sans-serif',
      fontSize: 14,
      controlHeight: 36,
      controlHeightSM: 28,
      controlHeightLG: 44,
    },
    components: {
      Button: { fontWeight: 500, primaryShadow: "none", primaryColor: primaryActionText(dark) },
      Card: { headerHeight: 52, headerFontSize: 16 },
      Form: { itemMarginBottom: 16 },
      Table: {
        headerBg: dark ? "#2a2c2e" : "#f3f2ef",
        headerSplitColor: "transparent",
        cellPaddingBlockSM: 10,
        cellPaddingInlineSM: 12,
      },
    },
  };
}
