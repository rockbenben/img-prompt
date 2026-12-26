// @ts-check
import { theme } from "antd";

export const ANTD_CSS_VAR_KEY = "imgprompt-antd";

const INK = "#1e1d30";
const PAPER_INK = "#eef1f6";

/** @type {import("antd").ThemeConfig["token"]} */
const sharedToken = {
  fontFamily: 'var(--font-display, "Plus Jakarta Sans"), -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif',
  borderRadius: 10,
  borderRadiusSM: 8,
  borderRadiusLG: 14,
  controlHeight: 34,
  lineWidth: 1,
  fontSize: 14,
};

/** @type {import("antd").ThemeConfig} */
const lightTheme = {
  cssVar: { key: ANTD_CSS_VAR_KEY },
  hashed: false,
  algorithm: [theme.defaultAlgorithm],
  token: {
    ...sharedToken,
    colorPrimary: "#6945da",
    colorInfo: "#6945da",
    colorSuccess: "#059669",
    colorWarning: "#d97706",
    colorError: "#dc2626",
    colorTextBase: INK,
    colorBgBase: "#f6f6fa",
    colorBgContainer: "#ffffff",
    colorBgElevated: "#ffffff",
    colorBorder: "#e4e3ed",
    colorBorderSecondary: "#e4e3ed",
    colorTextSecondary: "#504f64",
    colorTextTertiary: "#8b93a1",
    boxShadow: "0 1px 2px rgba(15, 23, 42, 0.04)",
    boxShadowSecondary: "0 6px 20px rgba(15, 23, 42, 0.07), 0 1px 2px rgba(15, 23, 42, 0.04)",
  },
  components: {
    Button: {
      fontWeight: 500,
      defaultBorderColor: "#e4e3ed",
      defaultShadow: "none",
      primaryShadow: "none",
      primaryColor: "#ffffff",
      contentFontSize: 13,
    },
    Segmented: {
      itemSelectedBg: "#ffffff",
      itemSelectedColor: INK,
      trackBg: "#efeff6",
      borderRadius: 8,
    },
    Input: {
      activeBorderColor: "#6945da",
      hoverBorderColor: "#cecdda",
      activeShadow: "0 0 0 2px rgba(105, 69, 218, 0.14)",
    },
    Collapse: {
      headerPadding: "8px 0",
      contentPadding: "8px 0",
    },
    Tooltip: {
      colorBgSpotlight: INK,
      borderRadius: 8,
    },
    Menu: {
      horizontalItemSelectedColor: "#6945da",
      activeBarHeight: 2,
      colorPrimary: "#6945da",
    },
    Dropdown: {
      borderRadiusLG: 12,
    },
    Drawer: {
      borderRadiusLG: 14,
    },
  },
};

/** @type {import("antd").ThemeConfig} */
const darkTheme = {
  cssVar: { key: ANTD_CSS_VAR_KEY },
  hashed: false,
  algorithm: [theme.darkAlgorithm],
  token: {
    ...sharedToken,
    colorPrimary: "#b39afa",
    colorInfo: "#b39afa",
    colorSuccess: "#34d399",
    colorWarning: "#fbbf24",
    colorError: "#f87171",
    colorTextBase: PAPER_INK,
    colorBgBase: "#12121a",
    colorBgContainer: "#1d1d29",
    colorBgElevated: "#292938",
    colorBorder: "#343446",
    colorBorderSecondary: "#343446",
    colorTextSecondary: "#9aa3b2",
    colorTextTertiary: "#697282",
    boxShadow: "0 1px 2px rgba(0, 0, 0, 0.28)",
    boxShadowSecondary: "0 8px 24px rgba(0, 0, 0, 0.38)",
  },
  components: {
    Button: {
      fontWeight: 500,
      defaultBorderColor: "#343446",
      defaultShadow: "none",
      primaryShadow: "none",
      primaryColor: "#0b1120",
      contentFontSize: 13,
    },
    Segmented: {
      itemSelectedBg: "#1d1d29",
      itemSelectedColor: PAPER_INK,
      trackBg: "#292938",
      borderRadius: 8,
    },
    Input: {
      activeBorderColor: "#b39afa",
      hoverBorderColor: "#47475b",
      activeShadow: "0 0 0 2px rgba(179, 154, 250, 0.2)",
    },
    Collapse: {
      headerPadding: "8px 0",
      contentPadding: "8px 0",
    },
    Tooltip: {
      colorBgSpotlight: "#292938",
      borderRadius: 8,
    },
    Menu: {
      horizontalItemSelectedColor: "#b39afa",
      activeBarHeight: 2,
      colorPrimary: "#b39afa",
    },
    Dropdown: {
      borderRadiusLG: 12,
    },
    Drawer: {
      borderRadiusLG: 14,
    },
  },
};

/** @param {boolean} isDark */
export function antdThemeFor(isDark) {
  return isDark ? darkTheme : lightTheme;
}
