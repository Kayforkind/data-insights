import { ingestAll } from "./ingest";
import { assembleDailyReport, synthesizeIncoming } from "./synthesize";
import { clearCachedReport, getCachedReport, setCachedReport } from "./cache";
import { selectIncoming, uniqueSourceIds } from "./incremental";
import {
  archiveCount,
  archiveUpdatedAt,
  mergeStoriesIntoArchive,
  readArchiveStories,
  storyFingerprints,
} from "./storyArchive";
import type { DailyReport } from "./types";

let ingestInFlight: Promise<DailyReport> | null = null;

async function assembleFromArchive(): Promise<DailyReport> {
  const stories = await readArchiveStories();
  const updatedAt = await archiveUpdatedAt();
  return assembleDailyReport(
    stories.slice(0, 30),
    uniqueSourceIds(stories),
    [],
    {
      generatedAt: updatedAt || Date.now(),
      themeTitles: stories.slice(0, 80),
    },
  );
}

async function ingestAndAssemble(): Promise<DailyReport> {
  const { events, sourcesUsed, sourcesFailed, sourcesNotModified } = await ingestAll();
  const incoming = selectIncoming(events, await storyFingerprints());
  if (incoming.length > 0) {
    const added = await mergeStoriesIntoArchive(await synthesizeIncoming(incoming));
    console.log(
      `[ingest] ${incoming.length} new/changed, ${added} archive inserts, ${sourcesNotModified.length} feeds unchanged`,
    );
  } else {
    console.log(`[ingest] no new stories; ${sourcesNotModified.length} feeds unchanged`);
  }
  const stories = await readArchiveStories();
  const report = assembleDailyReport(
    stories.slice(0, 30),
    sourcesUsed,
    sourcesFailed,
    {
      generatedAt: Date.now(),
      themeTitles: stories.slice(0, 80),
    },
  );
  setCachedReport(report);
  return report;
}

/**
 * Daily briefing. Page loads read the on-disk archive (no network) once it
 * has any stories. Scheduler and Refresh pass `{ force: true }` to pull
 * feeds incrementally (HTTP 304 + skip known story ids).
 */
export async function loadDailyReport(options?: { force?: boolean }): Promise<DailyReport> {
  if (!options?.force) {
    const cached = getCachedReport();
    if (cached) return cached;
    if ((await archiveCount()) > 0) return assembleFromArchive();
  } else {
    clearCachedReport();
  }

  if (ingestInFlight) return ingestInFlight;
  ingestInFlight = ingestAndAssemble().finally(() => {
    ingestInFlight = null;
  });
  return ingestInFlight;
}

/** Cold-start helper: network ingest only when the archive is empty. */
export async function ensureStories(): Promise<void> {
  if ((await archiveCount()) > 0) return;
  await loadDailyReport({ force: true });
}
