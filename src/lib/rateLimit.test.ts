import { test } from "node:test";
import assert from "node:assert/strict";
import { takeToken, clientKey, RATE_LIMITS } from "./rateLimit";

test("bucket allows the burst capacity then refuses", () => {
  const cfg = { capacity: 2, refillPerMinute: 1 };
  const t0 = 1_000_000;
  assert.equal(takeToken("ip-a", cfg, t0).ok, true);
  assert.equal(takeToken("ip-a", cfg, t0).ok, true);
  const third = takeToken("ip-a", cfg, t0 + 5_000);
  assert.equal(third.ok, false);
  assert.ok(third.retryAfterSec >= 1);
});

test("bucket refills continuously over time", () => {
  const cfg = { capacity: 1, refillPerMinute: 6 }; // one token per 10s
  const t0 = 2_000_000;
  assert.equal(takeToken("ip-b", cfg, t0).ok, true);
  // ~10s later one token has refilled
  assert.equal(takeToken("ip-b", cfg, t0 + 10_000).ok, true);
  assert.equal(takeToken("ip-b", cfg, t0 + 11_000).ok, false);
});

test("buckets are isolated per key", () => {
  const cfg = { capacity: 1, refillPerMinute: 1 };
  const t0 = 3_000_000;
  assert.equal(takeToken("ip-c", cfg, t0).ok, true);
  assert.equal(takeToken("ip-d", cfg, t0).ok, true);
});

test("retryAfterSec reflects the refill rate", () => {
  const cfg = { capacity: 1, refillPerMinute: 1 }; // 60s per token
  const t0 = 4_000_000;
  takeToken("ip-e", cfg, t0);
  const denied = takeToken("ip-e", cfg, t0 + 1_000);
  assert.equal(denied.ok, false);
  assert.ok(denied.retryAfterSec > 45 && denied.retryAfterSec <= 60);
});

test("documented endpoint policies are bounded", () => {
  assert.ok(RATE_LIMITS.refresh.refillPerMinute <= 2, "refresh should be tightly bounded");
  assert.ok(RATE_LIMITS.ideasGenerate.refillPerMinute <= 10, "idea generation spends LLM quota");
  assert.ok(RATE_LIMITS.img.capacity >= 120, "image proxy must cover a full river of cards");
});

test("clientKey scopes by ip and endpoint", () => {
  const req = new Request("http://localhost/api/x", {
    headers: { "x-forwarded-for": "10.0.0.1, 10.0.0.2" },
  });
  assert.equal(clientKey(req, "refresh"), "refresh:10.0.0.1");
  const bare = new Request("http://localhost/api/x");
  assert.equal(clientKey(bare, "ideas"), "ideas:local");
});
