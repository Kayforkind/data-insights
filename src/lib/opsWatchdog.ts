import { readDoc, writeDoc } from "./storage";
import { readTrendBoard } from "./trendPulseStore";
import { effectiveGeos } from "./trendGeos";

/**
 * The ops watchdog (harness work, Sept 7 2026).
 *
 * The edge pipeline ran unattended and honestly — but it failed *quietly*:
 * a stale trend board or a tripped LLM breaker was only visible to someone
 * who went looking. This module makes the harness announce itself.
 *
 * Three pieces:
 * 1. Heartbeat — the scheduler tick records what it did and what it saw into
 *    KV (`ops-heartbeat.json`), success or failure. One document, overwritten
 *    each tick: the freshest truth, cheap to read.
 * 2. Watchdog checks — computed from the heartbeat plus the live trend boards:
 *    cron staleness, trend staleness, and a total LLM blackout. Every rule has
 *    a threshold and an honest "what we saw" message; nothing is inferred.
 * 3. Alerts — POSTed to ntfy.sh (phone push, no signup) when NTFY_TOPIC is
 *    configured, and always returned to the caller so /api/health and the
 *    admin desk can show them even without a push channel.
 */

export const HEARTBEAT_DOC = "ops-heartbeat.json";
export const ALERT_COOLDOWN_DOC = "ops-alert-cooldown.json";
export const ALERT_COOLDOWN_MS = 6 * 3_600_000;
export const ALERT_RATE_LIMIT_BACKOFF_MS = 12 * 3_600_000;

export interface AlertCooldownState {
  sentAtByCode: Record<string, number>;
  rateLimitedUntil?: number;
}

/** One tick's worth of recorded truth. */
export interface OpsHeartbeat {
  at: number;
  ok: boolean;
  durationMs: number;
  error?: string;
  steps?: Record<string, string | number>;
  /** Provider counters as this isolate saw them at tick end. */
  providers?: Record<string, { success: number; failure: number; breakerTrips: number }>;
}

/** One watchdog finding. Alerts fire per finding, never aggregated away. */
export interface WatchdogAlert {
  code: "heartbeat-stale" | "trends-stale" | "llm-blackout";
  message: string;
  observed: string;
}

const TICK_INTERVAL_MIN = 30;
/** Alert when no heartbeat has landed for 2.5× the tick interval. */
const HEARTBEAT_STALE_MS = (TICK_INTERVAL_MIN * 2.5) * 60_000;
/** Trend cadence is 4h; alert at 2× cadence. */
const TRENDS_STALE_MS = 8 * 60 * 60_000;

export async function recordHeartbeat(
  info: Omit<OpsHeartbeat, "at"> & { at?: number },
): Promise<void> {
  const hb: OpsHeartbeat = { at: info.at ?? Date.now(), ...info };
  try {
    await writeDoc(HEARTBEAT_DOC, hb);
  } catch (err) {
    console.warn("[ops] heartbeat write failed:", err instanceof Error ? err.message : err);
  }
}

export async function readHeartbeat(): Promise<OpsHeartbeat | null> {
  try {
    return await readDoc<OpsHeartbeat>(HEARTBEAT_DOC);
  } catch {
    return null;
  }
}

/**
 * The watchdog's rules, as a pure function — the testable core. Every rule
 * has a threshold and an honest "what we saw" message; nothing is inferred.
 *
 * @param hb the freshest heartbeat, or null when none has ever landed
 * @param boards generatedAt per shipped trend edition (missing editions omitted)
 * @param expectedGeos how many editions the site actually ships
 */
export function evaluateOps(
  hb: OpsHeartbeat | null,
  boards: { geo: string; generatedAt: number }[],
  expectedGeos: number,
  now = Date.now(),
): WatchdogAlert[] {
  const alerts: WatchdogAlert[] = [];

  if (!hb) {
    alerts.push({
      code: "heartbeat-stale",
      message: "No heartbeat has ever been recorded — the scheduler tick has not completed since the watchdog deployed.",
      observed: "heartbeat: absent",
    });
    return alerts;
  }

  const age = now - hb.at;
  if (age > HEARTBEAT_STALE_MS) {
    alerts.push({
      code: "heartbeat-stale",
      message: `The scheduler tick has not completed for ${(age / 3600000).toFixed(1)}h — the cron or the tick route is down.`,
      observed: `last heartbeat ${new Date(hb.at).toISOString()}${hb.ok ? "" : ` (last run FAILED: ${hb.error ?? "unknown"})`}`,
    });
  }

  // LLM blackout: the freshest tick saw failures on every provider, zero
  // successes anywhere, and zero output from the steps that REQUIRE a live
  // LLM (enriched/themes/perspectives — trends still synthesizes
  // deterministically during a blackout, so it can't count as a vital sign).
  // One bad isolate shouldn't page anyone, hence the strict conjunction.
  if (hb.providers) {
    const entries = Object.values(hb.providers);
    const anySuccess = entries.some((p) => p.success > 0);
    const anyFailure = entries.some((p) => p.failure > 0);
    if (!anySuccess && anyFailure && hb.steps) {
      // Steps whose output requires a live LLM. Synthesis is rotated one step
      // per tick, so absence here means "not scheduled this tick" — the rule
      // fires only when every LLM step that ran produced nothing at all.
      const llmSteps = ["assessed", "ideas", "themes", "perspectives"];
      const allZero = llmSteps.every((s) => !hb.steps?.[s] || Number(hb.steps[s]) === 0);
      if (allZero) {
        alerts.push({
          code: "llm-blackout",
          message: "The last tick completed but every LLM provider failed — synthesis is running on deterministic fallbacks only.",
          observed: Object.entries(hb.providers)
            .map(([name, p]) => `${name}: ${p.failure} fail / ${p.breakerTrips} trips`)
            .join(" · "),
        });
      }
    }
  }

  // Trend staleness: shipped editions must stay within 2× the 4h cadence.
  const stale = boards.filter((b) => now - b.generatedAt > TRENDS_STALE_MS);
  const missing = expectedGeos - boards.length;
  if (stale.length > 0 || (expectedGeos > 0 && missing >= expectedGeos)) {
    alerts.push({
      code: "trends-stale",
      message: `${stale.length} trend edition(s) older than 8h${missing > 0 ? ` · ${missing} edition(s) missing entirely` : ""} — the TrendPulse step is not running.`,
      observed: stale.map((b) => `${b.geo}: ${new Date(b.generatedAt).toISOString()}`).join(" · "),
    });
  }

  return alerts;
}

/** The watchdog itself: read the recorded truth, evaluate, return. */
export async function runWatchdog(now = Date.now()): Promise<{
  ok: boolean;
  alerts: WatchdogAlert[];
  heartbeat: OpsHeartbeat | null;
}> {
  const hb = await readHeartbeat();
  let boards: { geo: string; generatedAt: number }[] = [];
  let expectedGeos = 0;
  try {
    const geos = effectiveGeos();
    expectedGeos = geos.length;
    const loaded = await Promise.all(geos.map((g) => readTrendBoard(g.id)));
    boards = loaded
      .filter((b): b is NonNullable<typeof b> => !!b)
      .map((b) => ({ geo: b.geo, generatedAt: b.generatedAt }));
  } catch {
    // Boards unreadable: the heartbeat check still runs; trend rules see an
    // empty list, which (with expectedGeos > 0) reports the editions missing.
  }
  const alerts = evaluateOps(hb, boards, expectedGeos, now);
  return { ok: alerts.length === 0, alerts, heartbeat: hb };
}

/**
 * Pure alert cooldown gate — prevents ntfy.sh HTTP 429 storms by ensuring each
 * alert code fires at most once per cooldown window (default 6h) and respects
 * a 12h backoff whenever ntfy answers 429.
 */
export function filterAlertsByCooldown(
  alerts: readonly WatchdogAlert[],
  state: AlertCooldownState,
  now = Date.now(),
  cooldownMs = ALERT_COOLDOWN_MS,
): WatchdogAlert[] {
  if (alerts.length === 0) return [];
  if (state.rateLimitedUntil && now < state.rateLimitedUntil) return [];
  return alerts.filter((a) => {
    const last = state.sentAtByCode[a.code];
    return !last || now - last >= cooldownMs;
  });
}

/**
 * Deliver alerts. ntfy needs no account: subscribing to the topic on a phone
 * is the whole setup. Delivery is best-effort and deduplicated via KV cooldown
 * so persistent degradations never trigger ntfy.sh HTTP 429 rate-limit loops.
 */
export async function deliverAlerts(
  alerts: WatchdogAlert[],
  now = Date.now(),
): Promise<void> {
  if (alerts.length === 0) return;
  const topic = process.env.NTFY_TOPIC?.trim();
  const webhook = process.env.ALERT_WEBHOOK_URL?.trim();

  const stored = (await readDoc<AlertCooldownState>(ALERT_COOLDOWN_DOC).catch(() => null)) ?? {
    sentAtByCode: {},
  };
  const state: AlertCooldownState = {
    sentAtByCode: { ...(stored.sentAtByCode ?? {}) },
    rateLimitedUntil: stored.rateLimitedUntil,
  };
  const dueAlerts = filterAlertsByCooldown(alerts, state, now);
  if (dueAlerts.length === 0) return;

  const body = dueAlerts.map((a) => `[${a.code}] ${a.message}\n  saw: ${a.observed}`).join("\n\n");

  const posts: Promise<void>[] = [];
  let deliveredAny = false;
  let sawRateLimit = false;

  if (topic) {
    posts.push(
      fetch(`https://ntfy.sh/${topic}`, {
        method: "POST",
        headers: {
          Title: "Navigators Insights — ops alert",
          Priority: "high",
          Tags: "warning",
        },
        body,
        signal: AbortSignal.timeout(10_000),
      })
        .then((res) => {
          if (res.status === 429) {
            sawRateLimit = true;
          } else if (res.ok) {
            deliveredAny = true;
          }
        })
        .catch((err) => console.warn("[ops] ntfy delivery failed:", err?.message ?? err)),
    );
  }
  if (webhook) {
    posts.push(
      fetch(webhook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: body, text: body }),
        signal: AbortSignal.timeout(10_000),
      })
        .then((res) => {
          if (res.ok) deliveredAny = true;
        })
        .catch((err) => console.warn("[ops] webhook delivery failed:", err?.message ?? err)),
    );
  }
  if (posts.length > 0) {
    await Promise.allSettled(posts);
    if (sawRateLimit) {
      state.rateLimitedUntil = now + ALERT_RATE_LIMIT_BACKOFF_MS;
    }
    if (deliveredAny) {
      for (const a of dueAlerts) {
        state.sentAtByCode[a.code] = now;
      }
    }
    if (sawRateLimit || deliveredAny) {
      await writeDoc(ALERT_COOLDOWN_DOC, state).catch(() => undefined);
    }
  } else {
    console.warn(`[ops] alerts fired with no channel configured:\n${body}`);
  }
}
