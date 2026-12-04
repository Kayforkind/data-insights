import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ALERT_COOLDOWN_MS,
  filterAlertsByCooldown,
  type AlertCooldownState,
  type WatchdogAlert,
} from "./opsWatchdog";
import { GET as imgGet } from "../app/api/img/route";
import { GET as securityTxtGet } from "../app/api/security-txt/route";

test("filterAlertsByCooldown deduplicates repeated alerts and honors 429 rate-limit backoff", () => {
  const now = 1_800_000_000_000;
  const alerts: WatchdogAlert[] = [
    { code: "trends-stale", message: "stale", observed: "global" },
    { code: "llm-blackout", message: "blackout", observed: "groq" },
  ];

  const fresh: AlertCooldownState = { sentAtByCode: {} };
  assert.equal(filterAlertsByCooldown(alerts, fresh, now).length, 2);

  // One code sent 1h ago is suppressed; the unseen code still passes.
  const partial: AlertCooldownState = {
    sentAtByCode: { "trends-stale": now - 3_600_000 },
  };
  assert.deepEqual(
    filterAlertsByCooldown(alerts, partial, now).map((a) => a.code),
    ["llm-blackout"],
  );

  // After full 6h cooldown expires, the alert is eligible again.
  const expired: AlertCooldownState = {
    sentAtByCode: { "trends-stale": now - ALERT_COOLDOWN_MS - 1 },
  };
  assert.equal(filterAlertsByCooldown(alerts, expired, now).length, 2);

  // Active 429 rate-limit window suppresses all deliveries.
  const rateLimited: AlertCooldownState = {
    sentAtByCode: {},
    rateLimitedUntil: now + 60_000,
  };
  assert.deepEqual(filterAlertsByCooldown(alerts, rateLimited, now), []);
});

test("/api/img returns 204 (never 502) on dead upstream images and caches both positive and negative edge hits", async () => {
  // Reject unsafe local/private addresses cleanly with 400.
  const bad = await imgGet(
    new Request("https://insights.navigatorslab.com/api/img?u=http%3A%2F%2F127.0.0.1%2Fsecret.png"),
  );
  assert.equal(bad.status, 400);

  const origFetch = globalThis.fetch;
  const origCaches = (globalThis as unknown as { caches?: unknown }).caches;
  const origWebSocketPair = (globalThis as unknown as { WebSocketPair?: unknown }).WebSocketPair;

  const store = new Map<string, Response>();
  const mockCache = {
    async match(req: Request | string): Promise<Response | undefined> {
      const k = typeof req === "string" ? req : req.url;
      const hit = store.get(k);
      return hit ? hit.clone() : undefined;
    },
    async put(req: Request | string, res: Response): Promise<void> {
      const k = typeof req === "string" ? req : req.url;
      store.set(k, res.clone());
    },
  };

  let fetchCalls = 0;
  try {
    (globalThis as unknown as { caches: unknown }).caches = { default: mockCache };
    (globalThis as unknown as { WebSocketPair: unknown }).WebSocketPair = function MockWs() {};

    // 1. Upstream 404 -> returns 204 No Content (NOT 502) and caches negative marker.
    globalThis.fetch = (async () => {
      fetchCalls += 1;
      return new Response("Not Found", { status: 404 });
    }) as typeof fetch;

    const deadUrl = "https://cdn.example.com/missing-thumb-404.jpg";
    const req1 = new Request(
      `https://insights.navigatorslab.com/api/img?u=${encodeURIComponent(deadUrl)}`,
    );
    const res1 = await imgGet(req1);
    assert.equal(res1.status, 204);
    assert.equal(res1.headers.get("X-Image-Cache"), "upstream-unavailable");
    assert.equal(fetchCalls, 1);

    // 2. Second request for the same dead URL serves from edge negative cache (0 fetch calls).
    const res2 = await imgGet(
      new Request(`https://insights.navigatorslab.com/api/img?u=${encodeURIComponent(deadUrl)}`),
    );
    assert.equal(res2.status, 204);
    assert.equal(res2.headers.get("X-Image-Cache"), "edge-neg-hit");
    assert.equal(fetchCalls, 1);

    // 3. Valid upstream JPEG -> returns 200 OK with CDN-Cache-Control and hits edge cache on repeat.
    const fakeJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0xff, 0xd9]);
    globalThis.fetch = (async () => {
      fetchCalls += 1;
      return new Response(fakeJpeg, {
        status: 200,
        headers: { "Content-Type": "image/jpeg" },
      });
    }) as typeof fetch;

    const liveUrl = "https://cdn.example.com/live-photo.jpg";
    const ok1 = await imgGet(
      new Request(`https://insights.navigatorslab.com/api/img?u=${encodeURIComponent(liveUrl)}`),
    );
    assert.equal(ok1.status, 200);
    assert.equal(ok1.headers.get("X-Image-Cache"), "miss");
    assert.match(ok1.headers.get("CDN-Cache-Control") ?? "", /max-age=604800/);
    assert.equal(fetchCalls, 2);

    const ok2 = await imgGet(
      new Request(`https://insights.navigatorslab.com/api/img?u=${encodeURIComponent(liveUrl)}`),
    );
    assert.equal(ok2.status, 200);
    assert.equal(ok2.headers.get("X-Image-Cache"), "edge-hit");
    assert.equal(fetchCalls, 2);
  } finally {
    globalThis.fetch = origFetch;
    if (origCaches === undefined) {
      delete (globalThis as unknown as { caches?: unknown }).caches;
    } else {
      (globalThis as unknown as { caches?: unknown }).caches = origCaches;
    }
    if (origWebSocketPair === undefined) {
      delete (globalThis as unknown as { WebSocketPair?: unknown }).WebSocketPair;
    } else {
      (globalThis as unknown as { WebSocketPair?: unknown }).WebSocketPair = origWebSocketPair;
    }
  }
});

test("/api/security-txt serves RFC 9116 disclosure text with CDN edge cache headers", async () => {
  const res = await securityTxtGet();
  assert.equal(res.status, 200);
  const text = await res.text();
  assert.match(text, /Contact: https:\/\/insights\.navigatorslab\.com\/contact/);
  assert.match(text, /Canonical: https:\/\/insights\.navigatorslab\.com\/\.well-known\/security\.txt/);
  assert.match(res.headers.get("CDN-Cache-Control") ?? "", /max-age=604800/);
});
