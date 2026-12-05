import { isSafeRemoteImageUrl, normalizeImageUrl } from "@/lib/imageUrl";
import { clientKey, RATE_LIMITS, takeToken, tooManyRequests } from "@/lib/rateLimit";
import { getCachedImage, putCachedImage } from "@/lib/imageCache";

export const dynamic = "force-dynamic";

const MAX_BYTES = 5 * 1024 * 1024;
const TIMEOUT_MS = 6_500;
const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const WIKIMEDIA_UA =
  "NavigatorsInsights/1.0 (https://insights.navigatorslab.com; contact@navigatorslab.com)";

interface EdgeCacheLike {
  match(request: Request | string): Promise<Response | undefined>;
  put(request: Request | string, response: Response): Promise<void>;
}

function isWorkersRuntime(): boolean {
  return (
    Symbol.for("__cloudflare-context__") in globalThis ||
    typeof (globalThis as { WebSocketPair?: unknown }).WebSocketPair !== "undefined"
  );
}

function edgeCache(): EdgeCacheLike | null {
  const c = (globalThis as unknown as { caches?: { default?: EdgeCacheLike } }).caches?.default;
  return c && typeof c.match === "function" && typeof c.put === "function" ? c : null;
}

function refererFor(url: URL): string {
  const host = url.hostname.replace(/^www\./, "");
  if (host === "pbs.twimg.com" || host === "twimg.com" || host === "twitter.com" || host === "x.com") {
    return "https://twitter.com/";
  }
  return `${url.protocol}//${url.host}/`;
}

/**
 * Return 204 No Content on dead/hotlink-blocked/oversized upstream thumbnails
 * instead of 502/415 so:
 *  - `SmartImage` detects `naturalWidth === 0` / `onError` and shows its
 *    designed editorial fallback plate immediately.
 *  - Cloudflare Analytics logs `204` (2xx) instead of inflating 5xx errors.
 *  - Negative results are edge-cached for 30 minutes to stop repeated timeouts.
 */
function unavailableImageResponse(cacheHeader: string): Response {
  return new Response(null, {
    status: 204,
    headers: {
      "Cache-Control": "public, max-age=1800, s-maxage=1800, stale-while-revalidate=3600",
      "CDN-Cache-Control": "public, max-age=1800",
      "X-Image-Cache": cacheHeader,
    },
  });
}

async function storeNegativeEdgeCache(
  cache: EdgeCacheLike | null,
  cacheKeyReq: Request,
): Promise<void> {
  if (!cache) return;
  try {
    await cache.put(
      cacheKeyReq,
      new Response("unavailable", {
        status: 200,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "public, max-age=1800, s-maxage=1800",
          "X-Image-Negative": "1",
        },
      }),
    );
  } catch {
    // edge cache write failure is non-fatal
  }
}

/**
 * Same-origin thumbnail proxy with Cloudflare Edge Cache (`caches.default`)
 * on Workers and disk WebP cache locally.
 */
export async function GET(req: Request) {
  const limit = takeToken(clientKey(req, "img"), RATE_LIMITS.img);
  if (!limit.ok) return tooManyRequests(limit.retryAfterSec);

  const raw = new URL(req.url).searchParams.get("u");
  const url = normalizeImageUrl(raw ?? undefined);
  if (!url || !isSafeRemoteImageUrl(url)) {
    return new Response("bad image url", { status: 400 });
  }

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return new Response("bad image url", { status: 400 });
  }

  const cache = edgeCache();
  const cacheKeyReq = new Request(
    `https://img-cache.navigatorslab.internal/v1?u=${encodeURIComponent(url)}`,
    { method: "GET" },
  );

  // 1. Cloudflare Edge Cache (0ms PoP hit for both valid thumbnails & negative markers).
  if (cache) {
    try {
      const hit = await cache.match(cacheKeyReq);
      if (hit) {
        if (hit.headers.get("X-Image-Negative") === "1") {
          return unavailableImageResponse("edge-neg-hit");
        }
        const headers = new Headers(hit.headers);
        headers.set(
          "Cache-Control",
          "public, max-age=86400, s-maxage=604800, stale-while-revalidate=604800",
        );
        headers.set("CDN-Cache-Control", "public, max-age=604800");
        headers.set("X-Image-Cache", "edge-hit");
        return new Response(hit.body, { status: 200, headers });
      }
    } catch {
      // fall through on cache API errors
    }
  }

  // 2. Local disk cache when running outside Cloudflare Workers.
  const workers = isWorkersRuntime();
  if (!workers) {
    const cached = await getCachedImage(url);
    if (cached) {
      return new Response(new Uint8Array(cached.bytes), {
        headers: {
          "Content-Type": cached.contentType,
          "Cache-Control":
            "public, max-age=86400, s-maxage=604800, stale-while-revalidate=604800",
          "CDN-Cache-Control": "public, max-age=604800",
          "X-Image-Cache": "disk-hit",
        },
      });
    }
  }

  // 3. Upstream publisher fetch (strict timeout, zero 502s on dead third-party images).
  const isWikimedia =
    parsed.hostname.endsWith(".wikimedia.org") ||
    parsed.hostname.endsWith(".wikipedia.org") ||
    parsed.hostname === "wikimedia.org" ||
    parsed.hostname === "wikipedia.org";
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      redirect: "follow",
      headers: {
        Accept: "image/avif,image/webp,image/*,*/*;q=0.8",
        "User-Agent": isWikimedia ? WIKIMEDIA_UA : BROWSER_UA,
        ...(isWikimedia ? {} : { Referer: refererFor(parsed) }),
      },
    });
    if (!res.ok) {
      if (res.status === 429) {
        return unavailableImageResponse("upstream-rate-limited");
      }
      await storeNegativeEdgeCache(cache, cacheKeyReq);
      return unavailableImageResponse("upstream-unavailable");
    }
    const ctype = (res.headers.get("content-type") ?? "").toLowerCase();
    if (ctype && !ctype.startsWith("image/") && !ctype.startsWith("application/octet-stream")) {
      await storeNegativeEdgeCache(cache, cacheKeyReq);
      return unavailableImageResponse("upstream-non-image");
    }
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.byteLength === 0 || buf.byteLength > MAX_BYTES) {
      await storeNegativeEdgeCache(cache, cacheKeyReq);
      return unavailableImageResponse("upstream-size-rejected");
    }

    const mime = ctype.startsWith("image/") ? ctype.split(";")[0] : "image/jpeg";
    const stored = workers ? { bytes: buf, contentType: mime } : await putCachedImage(url, buf, mime);

    const response = new Response(new Uint8Array(stored.bytes), {
      status: 200,
      headers: {
        "Content-Type": stored.contentType,
        "Cache-Control":
          "public, max-age=86400, s-maxage=604800, stale-while-revalidate=604800",
        "CDN-Cache-Control": "public, max-age=604800",
        "X-Image-Cache": "miss",
      },
    });

    if (cache) {
      try {
        await cache.put(cacheKeyReq, response.clone());
      } catch {
        // non-fatal
      }
    }

    return response;
  } catch {
    await storeNegativeEdgeCache(cache, cacheKeyReq);
    return unavailableImageResponse("upstream-timeout");
  } finally {
    clearTimeout(timer);
  }
}
