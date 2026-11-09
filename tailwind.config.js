/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "var(--bg-canvas)",
        reader: "var(--bg-reader)",
        "fg-primary": "var(--fg-primary)",
        "fg-secondary": "var(--fg-secondary)",
        "fg-muted": "var(--fg-muted)",
        "fg-accent": "var(--fg-accent)",
        "fg-accent-warm": "var(--fg-accent-warm)",
        "fg-positive": "var(--fg-positive)",
        "fg-on-accent": "var(--fg-on-accent)",
      },
      fontFamily: {
        sans: ["var(--font-ui)"],
        mono: ["var(--font-numeric)"],
        script: ["var(--font-script)"],
      },
      fontSize: {
        xs: ["var(--fs-label)", { lineHeight: "var(--lh-label)", letterSpacing: "var(--ls-label)" }],
        sm: ["var(--fs-label)", { lineHeight: "var(--lh-label)", letterSpacing: "var(--ls-label)" }],
        base: ["var(--fs-ui-md)", { lineHeight: "var(--lh-ui)", letterSpacing: "var(--ls-ui)" }],
        lg: ["var(--fs-ui-lg)", { lineHeight: "var(--lh-ui)", letterSpacing: "var(--ls-ui)" }],
        xl: "var(--fs-title-md)",
        "2xl": "var(--fs-title-md)",
        "3xl": "var(--fs-title-lg)",
        "4xl": "var(--fs-title-xl)",
        label: ["var(--fs-label)", { lineHeight: "var(--lh-label)", letterSpacing: "var(--ls-label)" }],
        micro: ["var(--fs-micro)", { lineHeight: "var(--lh-label)", letterSpacing: "var(--ls-label)" }],
        "script-xl": ["var(--fs-script-xl)", { lineHeight: "var(--lh-script)", letterSpacing: "var(--ls-script)" }],
        "script-lg": ["var(--fs-script-lg)", { lineHeight: "var(--lh-script)", letterSpacing: "var(--ls-script)" }],
        "script-md": ["var(--fs-script-md)", { lineHeight: "var(--lh-script)", letterSpacing: "var(--ls-script)" }],
      },
      fontWeight: {
        normal: "400",
        medium: "500",
        semibold: "500",
        bold: "600",
        extrabold: "600",
      },
    },
  },
  plugins: [],
};
