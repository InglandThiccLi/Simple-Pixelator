/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        surface: {
          DEFAULT: "#16181d",
          raised: "#1e2128",
          overlay: "#262a33",
        },
        ink: {
          DEFAULT: "#e8eaf0",
          muted: "#9aa1b0",
          faint: "#6b7280",
        },
        accent: {
          DEFAULT: "#7c6cf0",
          hover: "#8f81f5",
          soft: "#2c2850",
        },
      },
      fontFamily: {
        sans: [
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "Consolas", "monospace"],
      },
    },
  },
  plugins: [],
};