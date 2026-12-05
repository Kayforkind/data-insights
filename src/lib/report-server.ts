import { ingestAll } from "./ingest";
import { setSourceCursorsBatch } from "./sourceCursors";
import { assembleDailyReport, synthesizeIncoming } from "./synthesize";
import { clearCachedReport, getCachedReport, setCachedReport } from "./cache";
import { selectIncoming, uniqueSourceIds } from "./incremental";
import {
  archiveCount,
  archivedCountsBySource,
  archiveUpdatedAt,
  mergeStoriesIntoArchive,
  readArchiveStories,
  storyFingerprints,
} from "./storyArchive";
import { SOURCES, type DailyReport, type SourceId } from "./types";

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
  // Any source currently holding 0 archived stories bypasses stored ETag/Last-Modified
  // cursors so a previously dropped/raced batch immediately re-hydrates instead of
  // remaining stuck on HTTP 304 Not Modified.
  const countsBySource = await archivedCountsBySource();
  const bypassCursorSources = new Set<SourceId>();
  for (const id of Object.keys(SOURCES) as SourceId[]) {
    if (id === "instagram" || id === "reddit") continue;
    if ((countsBySource[id] ?? 0) === 0) bypassCursorSources.add(id);
  }

  const { events, sourcesUsed, sourcesFailed, sourcesNotModified, pendingCursors } =
    await ingestAll({ bypassCursorSources });
  const incoming = selectIncoming(events, await storyFingerprints());
  if (incoming.length > 0) {
    const added = await mergeStoriesIntoArchive(await synthesizeIncoming(incoming));
    console.log(
      `[ingest] ${incoming.length} new/changed, ${added} archive inserts, ${sourcesNotModified.length} feeds unchanged`,
    );
  } else {
    console.log(`[ingest] no new stories; ${sourcesNotModified.length} feeds unchanged`);
  }

  // Commit HTTP 304 validators ONLY after stories have persisted to the archive.
  try {
    await setSourceCursorsBatch(pendingCursors);
  } catch {
    // cursor persistence is an optimization, never fatal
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
