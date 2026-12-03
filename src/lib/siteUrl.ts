/**
 * Canonical site URL for metadata, sitemap, RSS, and social tags.
 *
 * Resolution order:
 * 1. NEXT_PUBLIC_SITE_URL (set this in production — the runbook already
 *    includes it in the Cloudflare secret list).
 * 2. VERCEL_URL / CF_PAGES_URL style platform defaults.
 * 3. localhost:3000 for local development.
 *
 * Never ends with a slash, so string concatenation stays safe.
 */
export function siteUrl(): string {
  const isWorkersRuntime =
    Symbol.for("__cloudflare-context__") in globalThis ||
    typeof (globalThis as { WebSocketPair?: unknown }).WebSocketPair !== "undefined";
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    process.env.CF_PAGES_URL?.trim() ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "") ||
    (isWorkersRuntime ? "https://insights.navigatorslab.com" : "http://localhost:3000");
  return raw.replace(/\/+$/, "");
}

/** Absolute URL helper. */
export function absUrl(path: string): string {
  return `${siteUrl()}${path.startsWith("/") ? path : `/${path}`}`;
}
