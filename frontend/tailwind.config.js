/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        cream: "#FFF6EB",
        paper: "#F8EBD8",
        ink: "#2A1810",
        rust: "#C2410C",
        saffron: "#E05A1A",
        leaf: "#3D6B4F",
        sand: "#E8C9A0",
      },
      fontFamily: {
        display: ["Georgia", "Times New Roman", "serif"],
        sans: ["Segoe UI", "system-ui", "sans-serif"],
      },
      boxShadow: {
        ticket: "0 12px 40px rgba(42, 24, 16, 0.12)",
      },
    },
  },
  plugins: [],
};
