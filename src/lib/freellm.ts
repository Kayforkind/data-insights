/**
 * FreeLLMAPI gateway location — the single shared copy of the resolution
 * rules (local Docker router vs. cloud tunnel). `enrich.ts` keeps its own
 * richer provider-chain logic; this module exists so non-chat features
 * (portrait generation, future audio, etc.) resolve the same gateway
 * without importing the whole assessment engine.
 */

const LOCAL = "http://127.0.0.1:3001/v1";
const CLOUD = "https://freellmapi.trueleast.com/v1";

export function freellmapiBase(): string {
  const override = process.env.FREELLMAPI_BASE_URL?.trim();
  if (override) return override.replace(/\/+$/, "");
  const cloud =
    process.env.FREELLMAPI_CLOUD === "1" ||
    process.env.VERCEL === "1" ||
    !!process.env.RENDER ||
    !!process.env.CLOUDFLARE ||
    !!process.env.CF_PAGES ||
    (process.env.FREELLMAPI_CLOUD_AUTO !== "0" && !!process.env.CI);
  return cloud ? CLOUD : LOCAL;
}

/** Full images/generations endpoint. */
export function freellmapiImagesUrl(): string {
  return `${freellmapiBase()}/images/generations`;
}

/** API key from the environment, when configured. */
export const FREELLMAPI_KEY = process.env.FREELLMAPI_API_KEY?.trim() || undefined;
