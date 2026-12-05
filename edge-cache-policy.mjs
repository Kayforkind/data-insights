/**
 * Pure, zero-dependency edge cache eligibility policy for `cloudflare-worker.mjs`.
 *
 * Keeps admin desks, mutations, authenticated sessions, and Next.js App Router
 * RSC client navigations strictly uncached while caching anonymous public HTML,
 * XML feeds, sitemaps, and AI discovery endpoints in `caches.default`.
 */

const PRIVATE_PREFIXES = [
  "/admin",
  "/manager",
  "/kits",
  "/profile",
  "/readers",
  "/command-center",
  "/agents",
  "/search",
  "/_next/",
];

const PUBLIC_API_LONG = new Set(["/api/feed", "/api/capabilities", "/api/health-atlas"]);

const LONG_EXACT = new Set([
  "/sitemap.xml",
  "/news-sitemap.xml",
  "/feed.xml",
  "/llms.txt",
  "/llms-full.txt",
  "/robots.txt",
  "/ads.txt",
  "/about",
  "/methodology",
  "/privacy",
  "/terms",
  "/contact",
]);

const LIVE_ROOM_EXACT = new Set([
  "/",
  "/categories",
  "/health",
  "/trends",
  "/analytics",
  "/creators",
  "/ideas",
  "/report",
  "/weekly",
  "/launch",
  "/history",
  "/atrium",
  "/inspiration",
]);

const LIVE_ROOM_PREFIXES = [
  "/category/",
  "/health/",
  "/topics/",
  "/trends/",
  "/weekly/",
  "/launch/",
  "/history/",
  "/inspiration/",
];

/**
 * Resolve edge cache TTL for an inbound Request, or `null` to bypass caching.
 * @param {Request} request
 * @returns {{ sMaxAge: number, swr: number } | null}
 */
export function resolveEdgeCacheTtl(request) {
  if (!request || request.method !== "GET") return null;

  // Never serve cached full HTML when Next.js App Router requests an RSC payload
  // or Server Action, and never cache authenticated / admin sessions.
  const h = request.headers;
  if (
    h.get("rsc") ||
    h.get("next-router-prefetch") ||
    h.get("next-router-segment-prefetch") ||
    h.get("next-action") ||
    h.get("x-admin-token") ||
    h.get("authorization")
  ) {
    return null;
  }

  const cookie = h.get("cookie") || "";
  if (cookie.includes("nav_admin=")) return null;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return null;
  }

  if (url.searchParams.has("token")) return null;

  const p = url.pathname;
  for (const prefix of PRIVATE_PREFIXES) {
    if (p === prefix || p.startsWith(prefix)) return null;
  }

  if (p.startsWith("/api/")) {
    if (PUBLIC_API_LONG.has(p)) return { sMaxAge: 900, swr: 3600 };
    return null;
  }

  if (
    LONG_EXACT.has(p) ||
    p.startsWith("/story/") ||
    p.startsWith("/ideas/") ||
    p === "/sources" ||
    p.startsWith("/sources/")
  ) {
    return { sMaxAge: 900, swr: 3600 };
  }

  if (LIVE_ROOM_EXACT.has(p)) {
    return { sMaxAge: 300, swr: 900 };
  }

  for (const prefix of LIVE_ROOM_PREFIXES) {
    if (p.startsWith(prefix)) return { sMaxAge: 300, swr: 900 };
  }

  return null;
}
