/**
 * FreeLLMAPI gateway location — the single shared copy of the resolution
 * rules (local Docker router vs. cloud tunnel). `enrich.ts` keeps its own
 * richer provider-chain logic; this module exists so non-chat features
 * (portrait generation, future audio, etc.) resolve the same gateway
 * without importing the whole assessment engine.
 *
 * It also owns URL *normalization*, because the configured value is a base
 * URL while callers need complete endpoints, and the gateway's web UI answers
 * `200 text/html` on both `/` and `/v1`. A value off by one path segment
 * therefore looks exactly like a healthy provider that speaks HTML — the
 * failure mode that silently removed the first link from the chain in
 * production. Every shape an operator might write is absorbed here.
 */

const LOCAL = "http://127.0.0.1:3001/v1";
const CLOUD = "https://freellmapi.trueleast.com/v1";

/**
 * The gateway's API root (`…/v1`), from any of:
 * `https://host`, `https://host/`, `https://host/v1`, `https://host/v1/`, or a
 * full `https://host/v1/chat/completions`. Returns undefined for a value that
 * is not a URL at all.
 */
export function normalizeGatewayBase(configured: string | undefined | null): string | undefined {
  const raw = configured?.trim();
  if (!raw) return undefined;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return undefined;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return undefined;
  const path = url.pathname.replace(/\/+$/, "");
  const withoutChat = path.replace(/\/chat\/completions$/, "");
  if (withoutChat.endsWith("/v1")) return `${url.origin}${withoutChat}`;
  return `${url.origin}${withoutChat}/v1`;
}

/** Detect Cloudflare Workers / OpenNext runtime without relying on env flags. */
export function isCloudflareWorkersEnv(
  g: Record<PropertyKey, unknown> = globalThis as Record<PropertyKey, unknown>,
): boolean {
  return (
    Symbol.for("__cloudflare-context__") in g ||
    typeof g.WebSocketPair === "function"
  );
}

/**
 * True when executing in a cloud runtime where 127.0.0.1 is unreachable.
 * Honors `FREELLMAPI_CLOUD=0` for explicit local-router testing.
 */
export function isCloudRuntime(
  env: Record<string, string | undefined> = process.env,
  g: Record<PropertyKey, unknown> = globalThis as Record<PropertyKey, unknown>,
): boolean {
  if (env.FREELLMAPI_CLOUD === "0") return false;
  return Boolean(
    env.FREELLMAPI_CLOUD === "1" ||
      env.VERCEL === "1" ||
      env.RENDER ||
      env.CLOUDFLARE ||
      env.CF_PAGES ||
      isCloudflareWorkersEnv(g) ||
      (env.FREELLMAPI_CLOUD_AUTO !== "0" && env.CI),
  );
}

export function freellmapiBase(): string {
  const normalized = normalizeGatewayBase(process.env.FREELLMAPI_CHAT_URL ?? process.env.FREELLMAPI_BASE_URL);
  if (normalized) return normalized;
  return isCloudRuntime() ? CLOUD : LOCAL;
}

/** Full images/generations endpoint. */
export function freellmapiImagesUrl(): string {
  return `${freellmapiBase()}/images/generations`;
}

/** Full chat/completions endpoint on the same gateway. */
export function freellmapiChatUrl(): string {
  return `${freellmapiBase()}/chat/completions`;
}

/** API key from the environment, when configured. */
export const FREELLMAPI_KEY = process.env.FREELLMAPI_API_KEY?.trim() || undefined;
