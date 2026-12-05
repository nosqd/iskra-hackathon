import { theme, type ThemeConfig } from "antd";

export function primaryActionText(dark: boolean) {
  return dark ? "#23170f" : "#ffffff";
}

export function designTheme(dark: boolean): ThemeConfig {
  const accent = dark ? "#ff9957" : "#b83b0c";
  const text = dark ? "#f3f1ed" : "#202322";
  const muted = dark ? "#b2b4b2" : "#5c615f";
  const surface = dark ? "#202321" : "#ffffff";
  const border = dark ? "#494d49" : "#d3d7d3";
  const field = {
    hoverBorderColor: accent,
    activeBorderColor: accent,
    activeShadow: "none",
  };
  return {
    algorithm: dark ? theme.darkAlgorithm : theme.defaultAlgorithm,
    token: {
      colorPrimary: accent,
      colorLink: dark ? "#ffac76" : "#aa360a",
      colorBgLayout: dark ? "#181b19" : "#f5f6f3",
      colorBgContainer: surface,
      colorBorder: border,
      colorBorderSecondary: dark ? "#363b37" : "#e0e3de",
      colorText: text,
      colorTextSecondary: muted,
      colorTextDescription: muted,
      colorTextPlaceholder: dark ? "#929791" : "#6c746e",
      colorTextTertiary: muted,
      colorTextQuaternary: dark ? "#8b908b" : "#727973",
      colorFillQuaternary: dark ? "#292e2a" : "#ebeeea",
      borderRadius: 8,
      borderRadiusLG: 10,
      fontFamily: '"Onest", system-ui, sans-serif',
      fontSize: 14,
      fontSizeHeading1: 36,
      fontSizeHeading2: 28,
      fontSizeHeading3: 22,
      fontSizeHeading4: 18,
      fontWeightStrong: 650,
      controlHeight: 40,
      controlHeightSM: 32,
      controlHeightLG: 48,
      lineHeight: 1.5,
      motionDurationFast: "0.12s",
      motionDurationMid: "0.16s",
    },
    components: {
      Button: {
        fontWeight: 600,
        primaryShadow: "none",
        defaultShadow: "none",
        primaryColor: primaryActionText(dark),
      },
      Input: { ...field, paddingInline: 12, paddingInlineSM: 9, paddingInlineLG: 14 },
      InputNumber: field,
      Select: { ...field, optionSelectedFontWeight: 600 },
      DatePicker: field,
      Form: {
        labelColor: text,
        labelFontSize: 14,
        labelHeight: "auto",
        itemMarginBottom: 18,
        verticalLabelPadding: "0 0 6px",
      },
      Card: { headerHeight: 52, headerFontSize: 16, bodyPadding: 24, bodyPaddingSM: 18 },
      Modal: { titleFontSize: 20 },
      Drawer: { fontSizeLG: 18, paddingLG: 24 },
      Table: {
        headerBg: dark ? "#2a302c" : "#edf0ec",
        headerColor: muted,
        headerSplitColor: "transparent",
        rowHoverBg: dark ? "#292e2a" : "#f5f7f4",
        cellPaddingBlockSM: 12,
        cellPaddingInlineSM: 14,
        fontSize: 14,
      },
      Tag: { defaultBg: dark ? "#303631" : "#eef1ed", defaultColor: text },
      Segmented: {
        itemSelectedColor: text,
        itemSelectedBg: surface,
        trackBg: dark ? "#2b302c" : "#e9ece8",
      },
    },
  };
}
