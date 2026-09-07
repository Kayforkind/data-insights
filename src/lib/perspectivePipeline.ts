import type { ReportEvent } from "./types";
import { readPerspective, perspectiveIsFresh, type PerspectiveRecord } from "./perspectives";
import { discoverWitnesses } from "./perspectiveDiscover";
import { captureForStory } from "./perspectiveCapture";
import { synthesizePerspective } from "./perspectiveSynthesis";

/**
 * The daily perspectives pass (plan note 02 stage P4, quota-aware per note 07).
 *
 * Eligibility: top-N stories by impactScore (fallback: most recent) that lack
 * a fresh perspective record. Each eligible story: discover → capture →
 * synthesize. Every stage degrades independently and the run never throws —
 * the scheduler calls this fire-and-forget.
 */

export interface PipelineRun {
  considered: number;
  captured: number;
  synthesized: number;
  skipped: number;
  notes: string[];
}

const WINDOW_DAYS = 14;

function eligibleStories(stories: ReportEvent[], limit: number): ReportEvent[] {
  const cutoff = Date.now() - WINDOW_DAYS * 24 * 60 * 60 * 1000;
  const recent = stories.filter((s) => s.publishedAt >= cutoff);
  const scored = recent
    .map((s) => ({ s, impact: s.enrichment?.impactScore ?? 0 }))
    .sort((a, b) => b.impact - a.impact || b.s.publishedAt - a.s.publishedAt);
  // Always include zero-impact recent stories as tail so the room isn't empty
  // for long-tail desks, but only after the high-impact ones.
  return scored.map((x) => x.s).slice(0, limit);
}

export async function processStory(story: ReportEvent): Promise<{ captured: boolean; synthesized: boolean; notes: string[] }> {
  const notes: string[] = [];
  const existing = await readPerspective(story.id);
  if (existing && perspectiveIsFresh(existing)) {
    const needsSynthesis = existing.synthesis === "captured-only" && existing.comments.filter((c) => c.status === "approved").length >= 3;
    if (!needsSynthesis) return { captured: false, synthesized: false, notes: ["fresh record exists"] };
    const result = await synthesizePerspective(story.id);
    return { captured: false, synthesized: result.ok, notes: result.ok ? [] : [result.reason ?? "synthesis failed"] };
  }

  const discovery = await discoverWitnesses(story);
  notes.push(...discovery.notes);
  if (discovery.videos.length === 0) {
    return { captured: false, synthesized: false, notes };
  }

  const capture = await captureForStory({ storyId: story.id, videos: discovery.videos });
  notes.push(...capture.notes);
  if (!capture.record) {
    return { captured: false, synthesized: false, notes };
  }

  // Translation fill: one batched call for non-English sample quotes.
  try {
    const { translatePerspectiveSamples } = await import("./perspectiveTranslate");
    await translatePerspectiveSamples(story.id);
  } catch {
    notes.push("translation fill skipped");
  }

  const synthesis = await synthesizePerspective(story.id);
  return { captured: true, synthesized: synthesis.ok, notes };
}

/** Run the pass over the archive. Degrades per-stage; never throws. */
export async function runPerspectivesPass(limit = 5, stories?: ReportEvent[]): Promise<PipelineRun> {
  const run: PipelineRun = { considered: 0, captured: 0, synthesized: 0, skipped: 0, notes: [] };
  try {
    let pool = stories;
    if (!pool) {
      const { readArchiveStories } = await import("./storyArchive");
      pool = await readArchiveStories();
    }
    const eligible = eligibleStories(pool, limit);
    run.considered = eligible.length;

    for (const story of eligible) {
      try {
        const result = await processStory(story);
        if (result.captured) run.captured += 1;
        if (result.synthesized) run.synthesized += 1;
        if (!result.captured && !result.synthesized) run.skipped += 1;
        run.notes.push(`${story.id}: ${result.notes.length > 0 ? result.notes.join("; ") : "ok"}`);
      } catch (err) {
        run.skipped += 1;
        run.notes.push(`${story.id}: failed (${err instanceof Error ? err.message : "error"})`);
      }
    }
  } catch (err) {
    run.notes.push(`pass failed: ${err instanceof Error ? err.message : "error"}`);
  }
  return run;
}
