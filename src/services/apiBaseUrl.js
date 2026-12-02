const DEFAULT_API_URL =
  "https://teleprompter-redeglobo-mvp-backend.onrender.com";

const configuredApiUrl =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV ? "" : DEFAULT_API_URL);

export const API_BASE_URL = configuredApiUrl
  .replace(/localhost|127\.0\.0\.1/, () =>
    typeof window !== "undefined" && window.location.hostname
      ? window.location.hostname
      : "localhost",
  )
  .replace(/\/$/, "");
