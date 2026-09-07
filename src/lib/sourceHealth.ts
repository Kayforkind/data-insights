import type { SourceId } from "./types";
import { SOURCES } from "./types";

/**
 * Real per-source ingestion health, tracked in-process from actual fetch
 * attempts. Unlike the old uptime view, nothing here is seeded or simulated —
 * a source with no attempts yet simply has no data.
 *
 * Consumed by /api/health (operational summary) and by the source registry so
 * operators see latency and last errors, not invented percentages.
 */

const LATENCY_WINDOW = 20;

export interface SourceHealthRecord {
  id: SourceId;
  label: string;
  attempts: number;
  failures: number;
  consecutiveFailures: number;
  lastSuccessAt: number | null;
  lastFailureAt: number | null;
  lastError: string | null;
  lastLatencyMs: number | null;
  avgLatencyMs: number | null;
}

// State lives on globalThis: in dev, the instrumentation bundle and route
// bundles get separate module instances, so a module-level Map would split
// the truth. One shared store keeps health reporting accurate.
function healthStore(): Map<SourceId, SourceHealthRecord> {
  const g = globalThis as { __diSourceHealth?: Map<SourceId, SourceHealthRecord> };
  g.__diSourceHealth ??= new Map();
  return g.__diSourceHealth;
}

function latencyStore(): Map<SourceId, number[]> {
  const g = globalThis as { __diSourceLatency?: Map<SourceId, number[]> };
  g.__diSourceLatency ??= new Map();
  return g.__diSourceLatency;
}

function recordFor(id: SourceId): SourceHealthRecord {
  const health = healthStore();
  let rec = health.get(id);
  if (!rec) {
    rec = {
      id,
      label: SOURCES[id]?.label ?? id,
      attempts: 0,
      failures: 0,
      consecutiveFailures: 0,
      lastSuccessAt: null,
      lastFailureAt: null,
      lastError: null,
      lastLatencyMs: null,
      avgLatencyMs: null,
    };
    health.set(id, rec);
  }
  return rec;
}

export function recordSourceSuccess(id: SourceId, latencyMs: number): void {
  const rec = recordFor(id);
  rec.attempts += 1;
  rec.consecutiveFailures = 0;
  rec.lastSuccessAt = Date.now();
  rec.lastLatencyMs = Math.round(latencyMs);
  const window = latencyStore().get(id) ?? [];
  window.push(rec.lastLatencyMs);
  if (window.length > LATENCY_WINDOW) window.shift();
  latencyStore().set(id, window);
  rec.avgLatencyMs = Math.round(window.reduce((a, b) => a + b, 0) / window.length);
}

export function recordSourceFailure(id: SourceId, error: string): void {
  const rec = recordFor(id);
  rec.attempts += 1;
  rec.failures += 1;
  rec.consecutiveFailures += 1;
  rec.lastFailureAt = Date.now();
  rec.lastError = error.slice(0, 200);
}

export function getSourceHealth(id: SourceId): SourceHealthRecord {
  return recordFor(id);
}

export function getSourceHealthAll(): SourceHealthRecord[] {
  return (Object.keys(SOURCES) as SourceId[]).map(recordFor);
}

export interface SourceHealthSummary {
  attempts: number;
  failures: number;
  ok: number;
  failing: number;
  untried: number;
  failingSources: { id: SourceId; consecutiveFailures: number; lastError: string | null }[];
}

/** Compact view for /api/health. A source is "untried" until its first attempt. */
export function sourceHealthSummary(): SourceHealthSummary {
  const all = getSourceHealthAll();
  const failingSources = all
    .filter((r) => r.consecutiveFailures >= 2)
    .map((r) => ({ id: r.id, consecutiveFailures: r.consecutiveFailures, lastError: r.lastError }));
  return {
    attempts: all.reduce((n, r) => n + r.attempts, 0),
    failures: all.reduce((n, r) => n + r.failures, 0),
    ok: all.filter((r) => r.attempts > 0 && r.consecutiveFailures === 0).length,
    failing: failingSources.length,
    untried: all.filter((r) => r.attempts === 0).length,
    failingSources,
  };
}
