import type { SourceId } from "./types";
import { SOURCES } from "./types";

// In-memory record of real source availability checks. Each ingestion run
// records which sources succeeded/failed — nothing is seeded or simulated, so
// a freshly started server reports "no data" until real checks accumulate.

export interface AvailabilityRecord {
  at: number;
  ok: boolean;
}

const MAX_RECORDS = 30;

// Shared across bundles via globalThis (dev splits module instances between
// the instrumentation bundle and route bundles).
function historyStore(): Map<SourceId, AvailabilityRecord[]> {
  const g = globalThis as { __diUptimeHistory?: Map<SourceId, AvailabilityRecord[]> };
  g.__diUptimeHistory ??= new Map();
  return g.__diUptimeHistory;
}

export function recordAvailability(
  used: SourceId[],
  failed: SourceId[]
): void {
  const now = Date.now();
  const history = historyStore();
  const seen = new Set<SourceId>();
  const push = (id: SourceId, ok: boolean) => {
    const records = history.get(id) ?? [];
    records.push({ at: now, ok });
    if (records.length > MAX_RECORDS) records.shift();
    history.set(id, records);
  };
  for (const id of used) {
    seen.add(id);
    push(id, true);
  }
  for (const id of failed) {
    if (seen.has(id)) continue;
    push(id, false);
  }
}

/** Real recorded checks for a source (oldest first). Empty until data exists. */
export function getUptimeHistory(id: SourceId): AvailabilityRecord[] {
  return historyStore().get(id) ?? [];
}

/**
 * Uptime percent over the recorded checks, or null when the source has never
 * been checked in this process. Callers should render "—" rather than a fake
 * number — the previous seeded-random behavior misreported real health.
 */
export function getUptimePercent(id: SourceId): number | null {
  const records = getUptimeHistory(id);
  if (records.length === 0) return null;
  const ok = records.filter((r) => r.ok).length;
  return Math.round((ok / records.length) * 100);
}

export function getAllUptime(): { id: SourceId; percent: number | null }[] {
  return (Object.keys(SOURCES) as SourceId[]).map((id) => ({
    id,
    percent: getUptimePercent(id),
  }));
}
