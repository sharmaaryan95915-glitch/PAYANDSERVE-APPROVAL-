import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: "#0A1A3F", soft: "#3A4A6B", mute: "#6B7894" },
        mist: { DEFAULT: "#EEF3FB", deep: "#DDE6F5" },
        cyan: { brand: "#2CC7EE" },
        royal: { DEFAULT: "#2E6BF6", dark: "#1D4FD1" },
        marigold: "#FFB21E",
        mint: "#12B886",
        coral: "#F2545B",
      },
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        sans: ["var(--font-body)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        lift: "0 1px 0 rgba(10,26,63,.04), 0 12px 32px -12px rgba(30,79,209,.22)",
        ring: "0 0 0 4px rgba(46,107,246,.18)",
      },
      keyframes: {
        draw: { to: { strokeDashoffset: "0" } },
        pop: { "0%": { transform: "scale(.6)", opacity: "0" }, "60%": { transform: "scale(1.06)", opacity: "1" }, "100%": { transform: "scale(1)" } },
        confetti: {
          "0%": { transform: "translate3d(0,0,0) rotate(0)", opacity: "1" },
          "100%": { transform: "translate3d(var(--dx), var(--dy), 0) rotate(var(--rot))", opacity: "0" },
        },
        rise: { from: { opacity: "0", transform: "translateY(12px)" }, to: { opacity: "1", transform: "none" } },
      },
      animation: {
        draw: "draw .7s .35s cubic-bezier(.65,0,.35,1) forwards",
        pop: "pop .55s cubic-bezier(.2,.9,.3,1.2) both",
        confetti: "confetti 1.4s cubic-bezier(.15,.7,.4,1) forwards",
        rise: "rise .5s cubic-bezier(.2,.8,.2,1) both",
      },
    },
  },
  plugins: [],
} satisfies Config;
