import { readArchiveStories, readArchiveStoriesRaw, updateStoryEnrichment } from "@/lib/storyArchive";
import { analyzeStory, ASSESSMENT_VERSION, CHAIN_VERSION, isRealAssessment } from "@/lib/enrich";
import { readPeople } from "@/lib/inspiration/store";
import { ensurePortrait } from "@/lib/inspiration/portraits";

/**
 * The backfill engine (operator action, admin-triggered).
 *
 * Rewrites the whole back catalog in the current house voice instead of
 * waiting days for the scheduled version-bump convergence:
 * - assessments: every story whose enrichment predates ASSESSMENT_VERSION;
 * - dossiers:    re-synthesized for every ready person (research data is
 *                reused — only the writing pass re-runs);
 * - portraits:   painted for any leader missing one.
 *
 * Runs as a background job with progress counters, so the admin POST
 * returns immediately and the panel polls status. One job at a time.
 */

export interface BackfillProgress {
  running: boolean;
  phase: "idle" | "assessments" | "dossiers" | "portraits" | "images" | "done";
  assessmentsTotal: number;
  assessmentsDone: number;
  dossiersTotal: number;
  dossiersDone: number;
  portraitsDone: number;
  imagesTotal: number;
  imagesDone: number;
  failures: number;
  startedAt?: number;
  finishedAt?: number;
  error?: string;
}

const g = globalThis as { __diBackfill?: BackfillProgress & { stop?: boolean } };

function state(): NonNullable<typeof g.__diBackfill> {
  g.__diBackfill ??= {
    running: false,
    phase: "idle",
    assessmentsTotal: 0,
    assessmentsDone: 0,
    dossiersTotal: 0,
    dossiersDone: 0,
    portraitsDone: 0,
    imagesTotal: 0,
    imagesDone: 0,
    failures: 0,
  };
  return g.__diBackfill;
}

export function backfillStatus(): BackfillProgress {
  const s = state();
  return {
    running: s.running,
    phase: s.phase,
    assessmentsTotal: s.assessmentsTotal,
    assessmentsDone: s.assessmentsDone,
    dossiersTotal: s.dossiersTotal,
    dossiersDone: s.dossiersDone,
    portraitsDone: s.portraitsDone,
    imagesTotal: s.imagesTotal,
    imagesDone: s.imagesDone,
    failures: s.failures,
    startedAt: s.startedAt,
    finishedAt: s.finishedAt,
    error: s.error,
  };
}

export function stopBackfill(): void {
  state().stop = true;
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

/**
 * Start the full rewrite. Returns false when a job is already running.
 * Assessment cadence: ~50ms gap between stories so the provider pool
 * breathes; dossier synthesis is one call per person.
 */
export function startBackfill(
  options: { dossiers?: boolean; portraits?: boolean; images?: boolean } = {},
): boolean {
  const s = state();
  if (s.running) return false;

  s.running = true;
  s.stop = false;
  s.phase = "assessments";
  s.failures = 0;
  s.startedAt = Date.now();
  s.finishedAt = undefined;
  s.error = undefined;

  const wantDossiers = options.dossiers ?? true;
  const wantPortraits = options.portraits ?? true;
  const wantImages = options.images ?? true;

  void (async () => {
    try {
      // ---- Phase 1: assessments -------------------------------------
      const stories = (await readArchiveStories()).filter(
        (story) =>
          !story.enrichment ||
          (story.enrichment.assessmentVersion ?? 1) < ASSESSMENT_VERSION ||
          // A stub written by an older chain is unfinished business, not a
          // result: without this, a repair leaves the visible board saying
          // "From the publisher" for six more hours.
          (!isRealAssessment(story.enrichment) &&
            (story.enrichment.chainVersion ?? 1) < CHAIN_VERSION),
      );
      s.assessmentsTotal = stories.length;
      s.assessmentsDone = 0;
      for (const story of stories) {
        if (s.stop) break;
        try {
          const enrichment = await analyzeStory(story);
          await updateStoryEnrichment(story.id, enrichment);
        } catch {
          s.failures += 1;
        }
        s.assessmentsDone += 1;
        if (s.assessmentsDone % 10 === 0) await sleep(400); // pool breather
      }

      // ---- Phase 2: dossiers (house voice) --------------------------
      if (wantDossiers && !s.stop) {
        s.phase = "dossiers";
        const people = (await readPeople()).filter((p) => p.status === "ready");
        s.dossiersTotal = people.length;
        s.dossiersDone = 0;
        const { synthesizeDossier } = await import("@/lib/inspiration/synthesize");
        const { patchPerson } = await import("@/lib/inspiration/store");
        for (const person of people) {
          if (s.stop) break;
          try {
            const dossier = await synthesizeDossier(person);
            await patchPerson(person.id, { dossier });
          } catch {
            s.failures += 1;
          }
          s.dossiersDone += 1;
        }
      }

      // ---- Phase 3: portraits ---------------------------------------
      if (wantPortraits && !s.stop) {
        s.phase = "portraits";
        const people = await readPeople();
        for (const person of people) {
          if (s.stop) break;
          try {
            if (await ensurePortrait(person.id, person.name, person.dossier?.tagline ?? person.tagline)) {
              s.portraitsDone += 1;
            }
          } catch {
            s.failures += 1;
          }
        }
      }

      // ---- Phase 4: story images (brief + paint the imageless) -------
      if (wantImages && !s.stop) {
        s.phase = "images";
        const { runStoryImagePass } = await import("@/lib/storyImages");
        const { storyArtWorklist } = await import("@/lib/storyImageQuality");
        // Illustrate until no story still needs a picture (or the job is
        // stopped). The queue is read from the RAW archive so briefed-but-
        // unpainted stories are included — otherwise a pass with nothing left
        // to brief would break out and leave them on plates forever.
        for (;;) {
          if (s.stop) break;
          const { items } = storyArtWorklist(await readArchiveStoriesRaw());
          s.imagesTotal = s.imagesDone + items.length;
          if (items.length === 0) break;
          const result = await runStoryImagePass(4);
          if (result.briefed === 0 && result.painted === 0 && result.found === 0) break; // stalled
          s.imagesDone += result.painted + result.found;
        }
      }

      s.phase = s.stop ? "idle" : "done";
    } catch (err) {
      s.error = err instanceof Error ? err.message : String(err);
      s.phase = "idle";
    } finally {
      s.running = false;
      s.finishedAt = Date.now();
    }
  })();

  return true;
}
