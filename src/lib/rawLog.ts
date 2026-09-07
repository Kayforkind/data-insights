import { docStore } from "./storage";
import type { SourceId } from "./types";

/**
 * Raw ingestion record retention.
 *
 * Keeps an immutable per-run record of what every source actually returned —
 * the ground truth for debugging a bad parse, auditing what the pipeline saw,
 * and explaining why a story appeared (or didn't). Bounded: the last
 * MAX_RUNS runs (48 ticks ≈ 4 hours at the 5-minute schedule), with a small
 * per-source item sample so the file stays in the low hundreds of KB.
 */

const RUNS_DOC = "raw/ingestion-runs.json";

const MAX_RUNS = 48;
const SAMPLE_PER_SOURCE = 3;

export interface IngestionRunSource {
  id: SourceId;
  ok: boolean;
  items: number;
  error?: string;
  latencyMs?: number;
  /** True when the source returned HTTP 304 / unchanged. */
  notModified?: boolean;
}

export interface IngestionRunRecord {
  at: number;
  /** First few raw items as fetched (title/url only — no body text). */
  sample: { source: SourceId; title: string; url: string; publishedAt: number }[];
  sources: IngestionRunSource[];
}

export async function recordIngestionRun(run: Omit<IngestionRunRecord, "at">): Promise<void> {
  const record: IngestionRunRecord = { at: Date.now(), ...run };
  await writeWith(record);
}

async function writeWith(record: IngestionRunRecord): Promise<void> {
  const runs = await readIngestionRuns();
  const next = [...runs, record].slice(-MAX_RUNS);
  await docStore().write(RUNS_DOC, JSON.stringify(next, null, 2));
}

export async function readIngestionRuns(): Promise<IngestionRunRecord[]> {
  try {
    const raw = await docStore().read(RUNS_DOC);
    if (raw === null) return [];
    const parsed = JSON.parse(raw) as IngestionRunRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** Summary for /api/health and /api/metrics (no raw items — counts only). */
export async function ingestionRunSummary(): Promise<{
  runsRetained: number;
  lastRunAt: number | null;
  lastRunOkSources: number;
  lastRunFailedSources: number;
  lastRunNotModifiedSources: number;
}> {
  const runs = await readIngestionRuns();
  const last = runs[runs.length - 1];
  return {
    runsRetained: runs.length,
    lastRunAt: last?.at ?? null,
    lastRunOkSources: last?.sources.filter((s) => s.ok).length ?? 0,
    lastRunFailedSources: last?.sources.filter((s) => !s.ok).length ?? 0,
    lastRunNotModifiedSources: last?.sources.filter((s) => s.notModified).length ?? 0,
  };
}

/** Build the retention record from an ingest result (never throws). */
export function buildRunRecord(
  results: {
    id: SourceId;
    ok: boolean;
    items: number;
    error?: string;
    latencyMs?: number;
    notModified?: boolean;
  }[],
  events: { source: SourceId; title: string; url: string; publishedAt: number }[],
): Omit<IngestionRunRecord, "at"> {
  const sample = events.slice(0, SAMPLE_PER_SOURCE * 8).map((e) => ({
    source: e.source,
    title: e.title,
    url: e.url,
    publishedAt: e.publishedAt,
  }));
  return { sources: results, sample };
}
