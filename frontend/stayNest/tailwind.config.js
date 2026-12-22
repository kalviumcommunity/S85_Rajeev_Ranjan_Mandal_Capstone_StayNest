import colors from "tailwindcss/colors";

const accent = {
  ...colors.teal,
  500: "#168078",
  600: "#0f7168",
  700: "#115c54",
  800: "#164c46",
  900: "#203b36",
};

/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        blue: accent,
        primary: accent,
      },
      fontFamily: {
        sans: ["Manrope", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
