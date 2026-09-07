import type { DailyReport } from "./types";
import { recordAvailability } from "./uptime";
import { saveDailyReport } from "./storage";

// Short-lived in-memory cache so a forced ingest + immediate reload
// (Refresh button, scheduler tick) does not hit the network twice.
// Page loads prefer the on-disk archive and do not depend on this TTL.
const TTL_MS = 120_000;
let cached: { report: DailyReport; at: number } | null = null;

export function getCachedReport(): DailyReport | null {
  if (!cached) return null;
  if (Date.now() - cached.at > TTL_MS) {
    cached = null;
    return null;
  }
  return cached.report;
}

export function setCachedReport(report: DailyReport): void {
  cached = { report, at: Date.now() };
  // Record source availability for uptime tracking.
  recordAvailability(report.sourcesUsed, report.sourcesFailed);
  void saveDailyReport(report);
}

export function clearCachedReport(): void {
  cached = null;
}
