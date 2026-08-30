import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Core neutral surface
        surface: {
          DEFAULT: "#F6F7F9",
          card: "#FFFFFF",
          border: "#E3E7ED",
          muted: "#F0F2F5",
        },
        ink: {
          900: "#141A24",
          700: "#33404F",
          500: "#5B6B7F",
          300: "#93A2B4",
        },
        // Brand: deep navy, used for nav/sidebar/headers
        brand: {
          50: "#EAF0F8",
          100: "#CFDDEE",
          300: "#7C9BC0",
          500: "#2C4A6E",
          700: "#1B3252",
          900: "#0F2138",
        },
        // Accent: teal, used for primary actions and positive states
        accent: {
          50: "#E7F7F4",
          100: "#C6EEE7",
          400: "#2BB3A0",
          500: "#0F9D8C",
          600: "#0B8072",
        },
        // Status colors
        status: {
          success: "#0F9D6B",
          successBg: "#E6F6EE",
          warning: "#B4790E",
          warningBg: "#FBF0DD",
          danger: "#C23A34",
          dangerBg: "#FBE9E7",
          info: "#2C6CB0",
          infoBg: "#E9F1FB",
        },
      },
      fontFamily: {
        sans: [
          "-apple-system",
          "BlinkMacSystemFont",
          '"Segoe UI"',
          "Roboto",
          '"Helvetica Neue"',
          "Arial",
          "sans-serif",
        ],
        display: [
          "-apple-system",
          "BlinkMacSystemFont",
          '"Segoe UI"',
          "Roboto",
          '"Helvetica Neue"',
          "Arial",
          "sans-serif",
        ],
        mono: [
          "ui-monospace",
          "SFMono-Regular",
          '"SF Mono"',
          "Menlo",
          "Consolas",
          '"Liberation Mono"',
          "monospace",
        ],
      },
      borderRadius: {
        card: "0.625rem",
      },
      boxShadow: {
        card: "0 1px 2px rgba(15, 33, 56, 0.06), 0 1px 1px rgba(15, 33, 56, 0.04)",
        popover: "0 8px 24px rgba(15, 33, 56, 0.12)",
      },
    },
  },
  plugins: [],
};

export default config;
