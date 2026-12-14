/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "#101413",
        panel: "#171D1A",
        surface: "#202824",
        line: "#303A34",
        ink: "#F5F5F5",
        muted: "#A1A1AA",
        accent: "#10B981",
        "accent-2": "#34D399",
        danger: "#F87171",
        warn: "#FBBF24",
      },
      fontFamily: {
        sans: ["Inter", "Noto Sans Tamil", "system-ui", "sans-serif"],
        tamil: ["Noto Sans Tamil", "Inter", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "monospace"],
      },
      letterSpacing: {
        tightest: "-0.055em",
      },
      boxShadow: {
        panel: "0 24px 70px -30px rgba(0,0,0,0.9)",
        accent: "0 0 0 1px rgba(16,185,129,0.35), 0 16px 50px -20px rgba(16,185,129,0.35)",
      },
    },
  },
  plugins: [],
};
