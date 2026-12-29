/**
 * Single API_BASE_URL constant (Spec Section 8).
 * When empty (""), the app runs in mock mode returning Examples A, B, and C from Spec Section 6.
 */
export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ?? ""
).replace(/\/+$/, "");
