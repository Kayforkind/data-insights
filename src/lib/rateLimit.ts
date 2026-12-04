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
  // Admin login: the one route that grants access gets the strictest door —
  // 5 attempts burst, then ~1/minute sustained. Failure streaks stack extra
  // backoff on top (see loginFailureBackoff).
  login: { capacity: 5, refillPerMinute: 1 } as RateLimitConfig,
  // Newsletter signup: a person may correct a typo a few times, but nobody
  // needs to add six addresses a minute.
  subscribe: { capacity: 5, refillPerMinute: 1 } as RateLimitConfig,
  // Product launch submission (1 per business email + Turnstile): strict burst.
  launchSubmit: { capacity: 3, refillPerMinute: 0.5 } as RateLimitConfig,
  // Product launch upvotes (1 per IP per product + Turnstile).
  launchVote: { capacity: 15, refillPerMinute: 10 } as RateLimitConfig,
  // Contact form submissions (Turnstile-protected).
  contact: { capacity: 3, refillPerMinute: 0.5 } as RateLimitConfig,
  // First-party privacy-safe pageview & gate funnel beacon.
  telemetry: { capacity: 40, refillPerMinute: 60 } as RateLimitConfig,
  // Story view counter beacon (human + non-human views).
  storyView: { capacity: 60, refillPerMinute: 60 } as RateLimitConfig,
  // Reader profile create/update calls.
  profileWrite: { capacity: 15, refillPerMinute: 15 } as RateLimitConfig,
  // Bookmark toggle / note / share attribution calls.
  bookmarkWrite: { capacity: 40, refillPerMinute: 40 } as RateLimitConfig,
  // Execution Kit personalized plan stress-test runs.
  kitStressTest: { capacity: 10, refillPerMinute: 6 } as RateLimitConfig,
} as const;

/** Failure-streak backoff for the login route (token-bucket alone is too lenient). */
const loginFailures = new Map<string, { count: number; lastAt: number }>();

/**
 * Record a failed login attempt. Returns the extra backoff seconds now in
 * force: 0 for a first failure, doubling per consecutive failure, capped at
 * 15 minutes. Calling this deliberately never clears the streak — only a
 * successful login does.
 */
export function recordLoginFailure(key: string, now = Date.now()): number {
  const entry = loginFailures.get(key);
  const count = Math.min((entry?.count ?? 0) + 1, 20);
  loginFailures.set(key, { count, lastAt: now });
  return Math.min(count * count * 2, 900);
}

/** Clear the failure streak after a successful login. */
export function clearLoginFailures(key: string): void {
  loginFailures.delete(key);
}

/** Current extra backoff seconds for a key (0 when the streak is cold/expired). */
export function loginFailureBackoff(key: string, now = Date.now()): number {
  const entry = loginFailures.get(key);
  if (!entry) return 0;
  // Streak cools after 15 quiet minutes.
  if (now - entry.lastAt > 900_000) {
    loginFailures.delete(key);
    return 0;
  }
  return Math.min(entry.count * entry.count * 2, 900);
}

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

/** Authoritative visitor IP: prefers Cloudflare's non-spoofable cf-connecting-ip header. */
export function clientIp(req: Request): string {
  const cfIp = req.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;
  const fwd = req.headers.get("x-forwarded-for");
  return fwd?.split(",")[0]?.trim() || req.headers.get("x-real-ip")?.trim() || "local";
}

/** Best-effort client identity from proxy headers (localhost → "local"). */
export function clientKey(req: Request, scope: string): string {
  return `${scope}:${clientIp(req)}`;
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
