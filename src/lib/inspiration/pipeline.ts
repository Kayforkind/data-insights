import type { InspirationPerson } from "./types";
import { personSlug, todayIso } from "./types";
import {
  readPeople,
  readPerson,
  readSettings,
  writeSettings,
  patchPerson,
  upsertPerson,
} from "./store";
import { RESEARCH_SOURCES, researchPerson } from "./research";
import { synthesizeDossier } from "./synthesize";
import { evaluateForecastLedger } from "./forecastTracking";

/**
 * Pipeline orchestrator for Inspiration of the Day.
 *
 * Research is intentionally queue-safe: an admin click, a public page load,
 * and the scheduler can all ask for the same person without starting three
 * expensive multimedia studies. The scheduler owns the automatic cadence;
 * the admin panel is the control plane, not a requirement for daily operation.
 */

const REFRESH_AFTER_MS = 24 * 3_600_000;
const MAX_AUTOMATIC_RESEARCH_PER_TICK = 1;

type ResearchPromise = Promise<InspirationPerson | null>;

function researchJobs(): Map<string, ResearchPromise> {
  const g = globalThis as { __diInspirationResearch?: Map<string, ResearchPromise> };
  g.__diInspirationResearch ??= new Map();
  return g.__diInspirationResearch;
}

async function performResearch(personId: string): ResearchPromise {
  const person = await readPerson(personId);
  if (!person) return null;

  await patchPerson(personId, { status: "researching", lastError: undefined });

  try {
    const findings = await researchPerson(person.name);
    if (findings.length === 0) {
      await patchPerson(personId, {
        status: "failed",
        lastError: "No findings from any source",
        researchedAt: Date.now(),
        sourcesQueried: RESEARCH_SOURCES.map((source) => source.id),
      });
      return readPerson(personId);
    }

    const withFindings: InspirationPerson = {
      ...person,
      findings,
      researchedAt: Date.now(),
    };
    const dossier = await synthesizeDossier(withFindings);
    // The portrait: fire-and-forget so research never waits on image
    // generation; the API route generates on demand if it's missing.
    void (async () => {
      try {
        const { ensurePortrait } = await import("./portraits");
        await ensurePortrait(personId, person.name, dossier.tagline);
      } catch {
        // best-effort — the monogram fallback covers the gap
      }
    })();

    // The forecast ledger updates on every pass: new forecasts are
    // registered, reworded ones are matched, and fresh evidence is checked
    // against each forecast's watch signals (best-effort; never blocks the
    // dossier from persisting).
    try {
      await evaluateForecastLedger(withFindings, dossier);
    } catch (err) {
      console.error("[inspiration] forecast ledger evaluation failed:", err);
    }

    return patchPerson(personId, {
      status: "ready",
      findings,
      sourcesQueried: RESEARCH_SOURCES.map((source) => source.id),
      researchedAt: Date.now(),
      lastError: undefined,
      tagline: dossier?.tagline ?? person.tagline,
      dossier: dossier ?? undefined,
    });
  } catch (err) {
    await patchPerson(personId, {
      status: "failed",
      lastError: err instanceof Error ? err.message : String(err),
      researchedAt: Date.now(),
    });
    return readPerson(personId);
  }
}

/**
 * Research one person end-to-end. Identical concurrent requests share the
 * same Promise, which prevents duplicate source requests and LLM calls.
 */
export async function runResearch(personId: string): ResearchPromise {
  const jobs = researchJobs();
  const running = jobs.get(personId);
  if (running) return running;

  const work = performResearch(personId);
  jobs.set(personId, work);
  try {
    return await work;
  } finally {
    if (jobs.get(personId) === work) jobs.delete(personId);
  }
}

/** Queue research without making the caller wait for the web/LLM study. */
export function queuePersonResearch(personId: string): boolean {
  if (researchJobs().has(personId)) return false;
  void runResearch(personId).catch((err) => {
    console.error("[inspiration] background research failed:", err);
  });
  return true;
}

/** Add a person to the pipeline (admin action). */
export async function addPerson(
  name: string,
  opts: { note?: string; research?: boolean } = {},
): Promise<InspirationPerson> {
  const id = personSlug(name);
  if (!id) throw new Error("A person's name is required");
  const existing = await readPerson(id);
  if (existing) {
    await upsertPerson({
      ...existing,
      name,
      note: opts.note ?? existing.note,
      addedBy: "admin",
    });
    if (opts.research) queuePersonResearch(id);
    return (await readPerson(id)) ?? existing;
  }

  const person: InspirationPerson = {
    id,
    name,
    note: opts.note,
    addedBy: "admin",
    status: "queued",
    findings: [],
    sourcesQueried: [],
    featuredOn: null,
    addedAt: Date.now(),
    popularityScore: 0,
  };
  await upsertPerson(person);
  if (opts.research) queuePersonResearch(id);
  return (await readPerson(id)) ?? person;
}

/**
 * Auto mode candidate picker. It uses the archive's assessed entities and
 * requires the same person to appear in at least two independent sources.
 */
export async function pickNextByPopularity(): Promise<InspirationPerson | null> {
  const { readArchiveStories } = await import("../storyArchive");
  const stories = await readArchiveStories();
  const candidates = new Map<string, { name: string; sources: Set<string>; score: number }>();
  const dayAgo = Date.now() - 48 * 3_600_000;

  for (const story of stories) {
    if (story.publishedAt < dayAgo) continue;
    const names = new Set<string>();
    for (const entity of story.enrichment?.entities ?? []) {
      if (looksLikePerson(entity)) names.add(entity);
    }
    if (looksLikePerson(story.who)) names.add(story.who);
    for (const name of names) {
      const key = personSlug(name);
      if (!key || key.length < 4) continue;
      const entry = candidates.get(key) ?? { name, sources: new Set<string>(), score: 0 };
      entry.sources.add(story.source);
      entry.score += story.enrichment?.impactScore ?? 10;
      candidates.set(key, entry);
    }
  }

  const ranked = [...candidates.values()]
    .map((candidate) => ({
      ...candidate,
      popularity: candidate.sources.size * 40 + candidate.score,
    }))
    .filter((candidate) => candidate.sources.size >= 2)
    .sort((a, b) => b.popularity - a.popularity);

  const existing = await readPeople();
  const haveIds = new Set(existing.map((person) => person.id));
  const winner = ranked.find((candidate) => !haveIds.has(personSlug(candidate.name)));
  if (!winner) return null;

  const person: InspirationPerson = {
    id: personSlug(winner.name),
    name: winner.name,
    addedBy: "auto",
    status: "queued",
    findings: [],
    sourcesQueried: [],
    featuredOn: null,
    addedAt: Date.now(),
    popularityScore: winner.popularity,
  };
  await upsertPerson(person);
  return person;
}

/** Name connector particles allowed lowercase inside a person's name. */
const NAME_CONNECTORS = new Set([
  "van", "von", "de", "del", "della", "da", "di", "du", "la", "le",
  "bin", "al", "el", "ibn", "ben", "mac", "mc", "st", "san", "santa",
]);

/** Exported for the test suite and auto-mode guardrails. */
export function looksLikePerson(entity: string): boolean {
  if (!entity || entity.length < 5 || entity.length > 48) return false;
  if (/(inc|corp|llc|ltd|labs|ai|io|api|sdk|gpt|model|institute|university|department|agency|ministry|council|foundation|group|team|project|initiative|platform|system|network|media|news|times|post|journal|review|digest|report|company|startup|ventures|capital|partners|holdings)\b/i.test(entity)) return false;
  const words = entity.trim().split(/\s+/);
  if (words.length < 2 || words.length > 4) return false;
  return words.every((word) => /^[A-Z][a-z]+$/.test(word) || NAME_CONNECTORS.has(word.toLowerCase()));
}

/**
 * Daily scheduling. In editor mode, the oldest editor-approved ready person
 * wins. In auto mode, an archive-popularity candidate is created and queued.
 * The scheduler calls the automatic pass separately so long research never
 * blocks the rest of the five-minute health tick.
 */
export async function ensureTodayFeature(): Promise<InspirationPerson | null> {
  const settings = await readSettings();
  const today = todayIso();
  const people = await readPeople();
  const already = people.find((person) => person.featuredOn === today && person.status === "ready");
  if (already) return already;

  let candidate: InspirationPerson | null = null;
  if (settings.mode === "admin") {
    const adminPicks = people.filter((person) => person.addedBy === "admin");
    candidate =
      adminPicks.find((person) => person.status === "ready" && !person.featuredOn) ??
      adminPicks.find((person) => person.status === "queued" || person.status === "failed") ??
      null;
  } else {
    // A ready auto candidate that has never been featured is cheaper and more
    // deterministic than adding another person on every scheduler tick.
    candidate =
      people.find((person) => person.addedBy === "auto" && person.status === "ready" && !person.featuredOn) ??
      await pickNextByPopularity();
    await writeSettings({ ...settings, lastAutoScanAt: Date.now() });
  }

  if (!candidate) return null;
  if (candidate.status !== "ready") {
    // Scheduler/API callers may choose to await the first feature, but the
    // automatic background pass uses queuePersonResearch to avoid blocking.
    const researched = await runResearch(candidate.id);
    if (!researched || researched.status !== "ready") return null;
    candidate = researched;
  }

  const featured = await patchPerson(candidate.id, { featuredOn: today });
  await writeSettings({ ...(await readSettings()), lastFeaturedOn: today });
  return featured;
}

/**
 * Automatic maintenance pass called by the scheduler. It researches at most
 * one queued person per tick, refreshes today's dossier after 24 hours, and
 * makes the next ready person live. No admin visit is required.
 */
export async function runAutomaticInspiration(): Promise<{
  queued: string | null;
  refreshed: string | null;
  featured: string | null;
}> {
  const settings = await readSettings();
  const people = await readPeople();
  let queued: string | null = null;
  let refreshed: string | null = null;
  let featured: string | null = null;
  const now = Date.now();

  const today = people.find((person) => person.featuredOn === todayIso() && person.status === "ready");
  if (today && now - (today.researchedAt ?? 0) > REFRESH_AFTER_MS) {
    if (queuePersonResearch(today.id)) refreshed = today.name;
  }

  const preferred = settings.mode === "admin"
    ? people.filter((person) => person.addedBy === "admin")
    : people.filter((person) => person.addedBy === "auto");
  const pending = preferred
    .filter((person) => person.status === "queued" || person.status === "failed")
    .sort((a, b) => a.addedAt - b.addedAt)[0];

  if (pending && queuePersonResearch(pending.id)) queued = pending.name;

  if (!today && !pending) {
    // This is normally instantaneous when a ready person already exists. In
    // auto mode, if a new person is picked it is queued on the next branch.
    const ready = await ensureTodayFeature();
    if (ready) featured = ready.name;
  }

  // When a pending person is already ready by the time this pass begins, the
  // next pass features it; when it is still running, leave the prior feature
  // untouched rather than waiting inside the scheduler.
  return { queued, refreshed, featured };
}

/** Re-run research for a person (admin retry / refresh). */
export async function refreshPerson(personId: string): Promise<InspirationPerson | null> {
  return runResearch(personId);
}

/** Ensure a person has a ready dossier — used by public/admin detail views. */
export async function ensurePersonResearched(personId: string): Promise<InspirationPerson | null> {
  const person = await readPerson(personId);
  if (!person) return null;
  if (person.status === "ready" || person.status === "researching") return person;
  return runResearch(personId);
}
