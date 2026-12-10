import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        salla: {
          50: "#eefbf7",
          100: "#d5f5ea",
          500: "#00b48a",
          600: "#009673",
          700: "#00785c",
          900: "#004d3b",
        },
      },
    },
  },
  plugins: [],
};

export default config;
