import type { Config } from "tailwindcss";

// 配色: 藍(インク)+ 蛍光マーカー。slate も藍寄りの無彩色に差し替える。
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: { 50: "#f1f4fa", 100: "#e2e8f3", 200: "#c3cfe4", 400: "#5a77ad", 600: "#2b55a0", 700: "#21457f", 800: "#1a355f", 900: "#142038" },
        slate: { 50: "#f4f6f9", 100: "#eceff4", 200: "#dde2ea", 300: "#c9d0db", 400: "#8f99aa", 500: "#5d6b82", 600: "#47546a", 700: "#344055", 800: "#222c3d", 900: "#142038" },
        paper: "#f6f8fb",
        ink: "#142038",
        rule: "#d3dae6",
        marker: "#f4ff3a",
      },
      fontFamily: {
        sans: ['"Noto Sans JP"', "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
        serif: ['"Noto Serif JP"', '"Hiragino Mincho ProN"', '"Yu Mincho"', "serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
    },
  },
  plugins: [],
} satisfies Config;
