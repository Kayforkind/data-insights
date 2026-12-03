import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluateOps, type OpsHeartbeat, type WatchdogAlert } from "./opsWatchdog";

const HOUR = 3_600_000;
const NOW = 1_800_000_000_000;

function hb(overrides: Partial<OpsHeartbeat> = {}): OpsHeartbeat {
  return {
    at: NOW - 10 * 60_000, // 10 min ago — fresh
    ok: true,
    durationMs: 90_000,
    ...overrides,
  };
}

function codes(alerts: WatchdogAlert[]): string[] {
  return alerts.map((a) => a.code);
}

// ---------------------------------------------------------------------------
// heartbeat staleness
// ---------------------------------------------------------------------------

test("evaluateOps: fresh healthy tick → no alerts", () => {
  const alerts = evaluateOps(
    hb({ steps: { briefing: 30, assessed: 2 } }),
    [{ geo: "global", generatedAt: NOW - 1 * HOUR }],
    1,
    NOW,
  );
  assert.deepEqual(alerts, []);
});

test("evaluateOps: heartbeat older than 2.5× tick interval → stale alert", () => {
  const alerts = evaluateOps(hb({ at: NOW - 2 * HOUR }), [], 0, NOW);
  assert.deepEqual(codes(alerts), ["heartbeat-stale"]);
  assert.match(alerts[0].message, /2\.0h/);
});

test("evaluateOps: no heartbeat at all → the absent message, not a time math crash", () => {
  const alerts = evaluateOps(null, [], 0, NOW);
  assert.deepEqual(codes(alerts), ["heartbeat-stale"]);
  assert.match(alerts[0].observed, /absent/);
});

test("evaluateOps: stale heartbeat on a FAILED tick says so in observed", () => {
  const alerts = evaluateOps(hb({ at: NOW - 3 * HOUR, ok: false, error: "boom" }), [], 0, NOW);
  assert.match(alerts[0].observed, /FAILED: boom/);
});

test("evaluateOps: fresh heartbeat right at (not past) the threshold → no alert", () => {
  const alerts = evaluateOps(hb({ at: NOW - 75 * 60_000 - 1 }), [], 0, NOW); // 1ms past 75min
  assert.equal(alerts.length, 1); // just past → alert
  const okAlerts = evaluateOps(hb({ at: NOW - 75 * 60_000 + 60_000 }), [], 0, NOW);
  assert.deepEqual(codes(okAlerts), []);
});

// ---------------------------------------------------------------------------
// LLM blackout
// ---------------------------------------------------------------------------

test("evaluateOps: all providers failed and LLM steps are zero → blackout", () => {
  const alerts = evaluateOps(
    hb({
      steps: { briefing: 30, assessed: 0, themes: 0, perspectives: 0 },
      providers: {
        freellmapi: { success: 0, failure: 4, breakerTrips: 1 },
        groq: { success: 0, failure: 2, breakerTrips: 0 },
      },
    }),
    [{ geo: "global", generatedAt: NOW - HOUR }],
    1,
    NOW,
  );
  assert.deepEqual(codes(alerts), ["llm-blackout"]);
  assert.match(alerts[0].observed, /freellmapi: 4 fail \/ 1 trips/);
});

test("evaluateOps: any provider success → no blackout (per-isolate humility)", () => {
  const alerts = evaluateOps(
    hb({
      steps: { briefing: 30, assessed: 0, themes: 0, perspectives: 0 },
      providers: {
        freellmapi: { success: 0, failure: 4, breakerTrips: 1 },
        groq: { success: 1, failure: 0, breakerTrips: 0 },
      },
    }),
    [{ geo: "global", generatedAt: NOW - HOUR }],
    1,
    NOW,
  );
  assert.deepEqual(codes(alerts), []);
});

test("evaluateOps: deterministic trends do NOT mask a blackout", () => {
  const alerts = evaluateOps(
    hb({
      steps: { briefing: 30, assessed: 0, themes: 0, perspectives: 0, trends: 12 },
      providers: { freellmapi: { success: 0, failure: 6, breakerTrips: 2 } },
    }),
    [{ geo: "global", generatedAt: NOW - HOUR }],
    1,
    NOW,
  );
  assert.deepEqual(codes(alerts), ["llm-blackout"]);
});

/**
 * The watchdog is rotation-aware: synthesis now runs one heavy LLM step per
 * tick, so "ideas/themes/perspectives missing" means "not scheduled", not
 * "produced nothing". A blackout is every LLM step that RAN yielding zero.
 */
test("evaluateOps: rotation slot with no synthesis steps → still detects blackout from assessed alone", () => {
  const alerts = evaluateOps(
    hb({
      steps: { briefing: 30, assessed: 0, phase: "themes" },
      providers: { freellmapi: { success: 0, failure: 6, breakerTrips: 2 } },
    }),
    [{ geo: "global", generatedAt: NOW - HOUR }],
    1,
    NOW,
  );
  assert.deepEqual(codes(alerts), ["llm-blackout"]);
});

test("evaluateOps: LLM steps produced output → no blackout even with failures", () => {
  const alerts = evaluateOps(
    hb({
      steps: { briefing: 30, assessed: 3, themes: 0, perspectives: 0 },
      providers: { freellmapi: { success: 2, failure: 6, breakerTrips: 2 } },
    }),
    [{ geo: "global", generatedAt: NOW - HOUR }],
    1,
    NOW,
  );
  assert.deepEqual(codes(alerts), []);
});

test("evaluateOps: failures but no steps map (local loop heartbeat) → no blackout guess", () => {
  const alerts = evaluateOps(
    hb({ providers: { freellmapi: { success: 0, failure: 5, breakerTrips: 1 } } }),
    [],
    0,
    NOW,
  );
  assert.deepEqual(codes(alerts), []);
});

// ---------------------------------------------------------------------------
// trend staleness
// ---------------------------------------------------------------------------

test("evaluateOps: edition older than 8h → trends-stale with the geo named", () => {
  const alerts = evaluateOps(
    hb(),
    [
      { geo: "global", generatedAt: NOW - 9 * HOUR },
      { geo: "us", generatedAt: NOW - 1 * HOUR },
    ],
    2,
    NOW,
  );
  assert.deepEqual(codes(alerts), ["trends-stale"]);
  assert.match(alerts[0].message, /1 trend edition/);
  assert.match(alerts[0].observed, /global:/);
});

test("evaluateOps: all editions missing entirely → trends-stale", () => {
  const alerts = evaluateOps(hb(), [], 12, NOW);
  assert.deepEqual(codes(alerts), ["trends-stale"]);
  assert.match(alerts[0].message, /12 edition\(s\) missing/);
});

test("evaluateOps: some editions missing but others fresh → no alert (partial catch-up)", () => {
  const alerts = evaluateOps(hb(), [{ geo: "global", generatedAt: NOW - 2 * HOUR }], 12, NOW);
  assert.deepEqual(codes(alerts), []);
});

test("evaluateOps: fresh boards on all editions → no trend alert", () => {
  const alerts = evaluateOps(
    hb(),
    [
      { geo: "global", generatedAt: NOW - 4 * HOUR },
      { geo: "us", generatedAt: NOW - 3 * HOUR },
    ],
    2,
    NOW,
  );
  assert.deepEqual(codes(alerts), []);
});

test("evaluateOps: combined failure stacks alerts, all with messages", () => {
  const alerts = evaluateOps(
    hb({
      at: NOW - 4 * HOUR,
      steps: { briefing: 30, assessed: 0, themes: 0, perspectives: 0 },
      providers: { freellmapi: { success: 0, failure: 9, breakerTrips: 3 } },
    }),
    [{ geo: "gb", generatedAt: NOW - 20 * HOUR }],
    2,
    NOW,
  );
  assert.deepEqual(codes(alerts).sort(), ["heartbeat-stale", "llm-blackout", "trends-stale"]);
  for (const a of alerts) {
    assert.ok(a.message.length > 20);
    assert.ok(a.observed.length > 0);
  }
});
