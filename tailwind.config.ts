import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: { 50: "#f2f5f9", 100: "#e3e9f2", 200: "#c4d0e2", 400: "#5b7299", 600: "#2b4470", 700: "#1f3459", 800: "#172846", 900: "#0f1c33" },
        paper: "#fafaf7",
      },
      fontFamily: {
        sans: ['"Noto Sans JP"', "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
    },
  },
  plugins: [],
} satisfies Config;
