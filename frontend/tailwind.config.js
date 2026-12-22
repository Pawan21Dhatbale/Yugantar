export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Inter"', '"Plus Jakarta Sans"', "ui-sans-serif", "system-ui", "sans-serif"],
      },
      colors: {
        brand: {
          DEFAULT: "#0F5E4D",
          hover: "#0B4A3C",
          deep: "#08382D",
          soft: "#E8F4F0",
          border: "#C5E0D7",
          ink: "#1B2220",
          muted: "#5F6B66",
          canvas: "#F7F6F2",
          line: "#E5E2DA",
          warm: "#C86D2D",
          "warm-hover": "#AD5B21",
          "warm-soft": "#FDF2E6",
          "warm-border": "#EED4B7",
          plum: "#5B4B8A",
          "plum-soft": "#F1EEF7",
          "plum-border": "#D8D0EA",
          rose: "#B43B32",
          "rose-soft": "#FBECEB",
          "rose-border": "#EFCAC6",
          sand: "#D8C3A5",
          "sand-soft": "#F4EFE6",
          ok: "#157347",
          "ok-soft": "#E9F5EE",
        },
      },
    },
  },
  plugins: [],
};
