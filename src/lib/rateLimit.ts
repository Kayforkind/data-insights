/**
 * In-memory token-bucket rate limiting for expensive endpoints.
 *
 * Protects the LLM-spending and full-re-ingest routes from hammering:
 * - POST /api/refresh forces a full source re-ingest (~seconds of work)
 * - POST /api/ideas/generate spends free-provider quota
 *
 * Per-IP buckets refill continuously; `now` is injectable for tests.
 */

export interface RateLimitConfig {
  /** Max tokens available at once (burst size). */
  capacity: number;
  /** Tokens refilled per minute (sustained rate). */
  refillPerMinute: number;
}

export interface RateLimitResult {
  ok: boolean;
  remaining: number;
  /** Seconds until the next token is available (0 when ok). */
  retryAfterSec: number;
}

interface Bucket {
  tokens: number;
  updatedAt: number;
}

const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 10_000;

/** Endpoint rate-limit policy, documented in one place. */
export const RATE_LIMITS = {
  // Full re-ingest is expensive: one immediate run, then 1/min sustained.
  refresh: { capacity: 1, refillPerMinute: 1 } as RateLimitConfig,
  ideasGenerate: { capacity: 4, refillPerMinute: 8 } as RateLimitConfig,
  // Comment posting (each post costs an LLM moderation call): 3 burst, then
  // 1/min sustained.
  comments: { capacity: 3, refillPerMinute: 1 } as RateLimitConfig,
  // On-demand agent replies: bursts of 3, sustained 6/hour (LLM spend).
  agentReply: { capacity: 3, refillPerMinute: 0.1 } as RateLimitConfig,
  // Thumbnail proxy: a homepage river is dozens of cards; burst must
  // cover a full first paint or every image after the cap looks broken.
  img: { capacity: 200, refillPerMinute: 300 } as RateLimitConfig,
} as const;

export function takeToken(
  key: string,
  config: RateLimitConfig,
  now: number = Date.now(),
): RateLimitResult {
  let bucket = buckets.get(key);
  if (!bucket) {
    if (buckets.size >= MAX_BUCKETS) buckets.clear(); // safety valve
    bucket = { tokens: config.capacity, updatedAt: now };
  }
  // Refill continuously.
  const elapsedMin = Math.max(0, now - bucket.updatedAt) / 60_000;
  bucket.tokens = Math.min(config.capacity, bucket.tokens + elapsedMin * config.refillPerMinute);
  bucket.updatedAt = now;

  if (bucket.tokens >= 1) {
    bucket.tokens -= 1;
    buckets.set(key, bucket);
    return { ok: true, remaining: Math.floor(bucket.tokens), retryAfterSec: 0 };
  }

  buckets.set(key, bucket);
  const deficit = 1 - bucket.tokens;
  const retryAfterSec = Math.max(1, Math.ceil((deficit / config.refillPerMinute) * 60));
  return { ok: false, remaining: 0, retryAfterSec };
}

/** Best-effort client identity from proxy headers (localhost → "local"). */
export function clientKey(req: Request, scope: string): string {
  const fwd = req.headers.get("x-forwarded-for");
  const ip = fwd?.split(",")[0]?.trim() || req.headers.get("x-real-ip")?.trim() || "local";
  return `${scope}:${ip}`;
}

/** Standard 429 response with Retry-After. */
export function tooManyRequests(retryAfterSec: number): Response {
  return new Response(
    JSON.stringify({
      error: "rate_limited",
      message: `Too many requests — retry in ${retryAfterSec}s.`,
      retryAfterSec,
    }),
    {
      status: 429,
      headers: {
        "Content-Type": "application/json",
        "Retry-After": String(retryAfterSec),
      },
    },
  );
}
