/**
 * Custom worker entry (wrangler.jsonc `main`).
 *
 * Wraps the OpenNext-generated worker (.open-next/worker.js) with:
 *  1. `fetch`: Cloudflare PoP edge caching (`caches.default`) for anonymous
 *     public read-only GET pages, sitemaps, feeds, and llms.txt — cutting
 *     bot/crawler SSR CPU and KV reads by ~75%–85% while strictly bypassing
 *     admin sessions, RSC client navigations, and dynamic/mutation APIs.
 *  2. `scheduled`: In-isolate loopback call to `/api/scheduler/tick` for
 *     30-minute ingestion, trend, and perspective cron cycles.
 *
 * Kept plain `.mjs` so `tsc` never tries to type-check `.open-next/worker.js`.
 */
import worker from "./.open-next/worker.js";
import { resolveEdgeCacheTtl } from "./edge-cache-policy.mjs";

const NEXT_CLIENT_VARY =
  "rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch";

export default {
  ...worker,

  async fetch(request, env, ctx) {
    const policy = resolveEdgeCacheTtl(request);
    const cache = globalThis.caches?.default;
    if (!policy || !cache) {
      return worker.fetch(request, env, ctx);
    }

    const cacheKey = new Request(request.url, { method: "GET" });

    try {
      const cached = await cache.match(cacheKey);
      if (cached) {
        const hitHeaders = new Headers(cached.headers);
        hitHeaders.set("Vary", NEXT_CLIENT_VARY);
        hitHeaders.set("X-NI-Edge-Cache", "HIT");
        return new Response(cached.body, {
          status: cached.status,
          statusText: cached.statusText,
          headers: hitHeaders,
        });
      }
    } catch {
      // Cache read failure falls through cleanly to live SSR
    }

    const res = await worker.fetch(request, env, ctx);

    if (res.status !== 200 || res.headers.has("set-cookie")) {
      return res;
    }

    const ct = (res.headers.get("content-type") || "").toLowerCase();
    const isCacheableType =
      ct.includes("text/html") ||
      ct.includes("xml") ||
      ct.includes("text/plain") ||
      ct.includes("application/json");
    if (!isCacheableType) {
      return res;
    }

    const cacheControl = `public, max-age=60, s-maxage=${policy.sMaxAge}, stale-while-revalidate=${policy.swr}`;
    const cdnCacheControl = `public, max-age=${policy.sMaxAge}, stale-while-revalidate=${policy.swr}`;

    const [clientBody, storeBody] = res.body ? res.body.tee() : [null, null];

    const storeHeaders = new Headers(res.headers);
    storeHeaders.set("Cache-Control", cacheControl);
    storeHeaders.set("CDN-Cache-Control", cdnCacheControl);
    storeHeaders.set("Vary", "Accept-Encoding");
    storeHeaders.delete("set-cookie");

    const toStore = new Response(storeBody, {
      status: res.status,
      statusText: res.statusText,
      headers: storeHeaders,
    });

    ctx.waitUntil(cache.put(cacheKey, toStore).catch(() => {}));

    const clientHeaders = new Headers(res.headers);
    clientHeaders.set("Cache-Control", cacheControl);
    clientHeaders.set("CDN-Cache-Control", cdnCacheControl);
    clientHeaders.set("Vary", NEXT_CLIENT_VARY);
    clientHeaders.set("X-NI-Edge-Cache", "MISS");

    return new Response(clientBody, {
      status: res.status,
      statusText: res.statusText,
      headers: clientHeaders,
    });
  },

  async scheduled(controller, env, ctx) {
    const base = env.NEXT_PUBLIC_SITE_URL || "https://insights.navigatorslab.com";
    const req = new Request(`${base}/api/scheduler/tick`, {
      method: "POST",
      headers: { "x-scheduler-secret": env.SCHEDULER_SECRET ?? "" },
    });
    ctx.waitUntil(
      worker
        .fetch(req, env, ctx)
        .then((r) => r.text())
        .then((t) => console.log("[cron] scheduler tick:", t.slice(0, 300)))
        .catch((err) => console.error("[cron] tick failed:", err?.message ?? err)),
    );
  },
};
