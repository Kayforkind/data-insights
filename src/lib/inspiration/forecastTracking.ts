import fs from "node:fs/promises";
import path from "node:path";
import type { InspirationPerson, LearningForecast, PersonFinding } from "./types";

/**
 * Forecast tracking — the ledger that keeps learning forecasts honest over
 * time. Each forecast the engine generates is registered once and then
 * evaluated on every research pass against the fresh evidence.
 *
 * Honesty rules encoded here:
 * - A "signal-hit" means watch-signal words appeared in new evidence; it is
 *   evidence of the signal, never proof the forecast came true.
 * - A quiet evaluation (no matches) records nothing rather than inventing a
 *   negative verdict.
 * - Only the admin can move a forecast to "supported" or "contradicted" —
 *   the engine never claims a forecast was confirmed by its own matching.
 * - When a forecast disappears from the latest dossier (reworded or dropped),
 *   older records are matched by title overlap before anything is retired.
 */

const DATA_DIR = path.join(process.cwd(), ".data-insights");
const FILE = path.join(DATA_DIR, "forecast-tracking.json");

/** How stale an evaluation must be before a fresh pass may add another. */
const EVALUATION_COOLDOWN_MS = 72 * 3_600_000;
/** Maximum evaluations kept per forecast (the newest win). */
const MAX_EVALUATIONS = 12;
/** Title word overlap treated as "same forecast, reworded by the engine". */
const REWORDING_OVERLAP = 0.5;

export type ForecastTrackStatus =
  | "open" // tracking started; no signal evidence recorded yet
  | "signal-hit" // watch-signal words matched fresh evidence
  | "supported" // admin confirmed against real-world outcome
  | "weakened" // admin noted the pattern is reversing
  | "contradicted" // admin marked the forecast as not happening
  | "retired"; // no longer part of the leader's latest dossier

export interface ForecastEvaluation {
  at: number;
  status: ForecastTrackStatus;
  /** Signal words that matched, exactly as matched. */
  matchedSignals: string[];
  /** Evidence links that produced the match. */
  evidence: { title: string; url: string }[];
  note: string;
  by: "engine" | "admin";
}

export interface ForecastTrackRecord {
  /** Leader id this forecast belongs to. */
  leaderId: string;
  /** Stable key (hash of the normalized title it was first registered under). */
  key: string;
  /** Latest display title (updated when the engine rewords a forecast). */
  title: string;
  horizon: string;
  confidence: number;
  firstTrackedAt: number;
  lastEvaluatedAt: number;
  status: ForecastTrackStatus;
  evaluations: ForecastEvaluation[];
}

type TrackingArchive = {
  forecasts: Record<string, ForecastTrackRecord>; // key = `${leaderId}::${key}`
  updatedAt: number;
};

let queue: Promise<unknown> = Promise.resolve();

async function readArchive(): Promise<TrackingArchive> {
  try {
    const raw = await fs.readFile(FILE, "utf8");
    const parsed = JSON.parse(raw) as TrackingArchive;
    if (parsed && typeof parsed === "object" && parsed.forecasts) return parsed;
  } catch {
    // first run
  }
  return { forecasts: {}, updatedAt: 0 };
}

async function writeArchive(archive: TrackingArchive): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${FILE}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(archive, null, 2), "utf8");
  await fs.rename(tmp, FILE);
}

/** Stable, filesystem-safe key from a forecast title. */
export function forecastKeyFor(title: string): string {
  const norm = title.toLowerCase().replace(/\s+/g, " ").trim();
  let h = 5381;
  for (let i = 0; i < norm.length; i++) {
    h = ((h << 5) + h + norm.charCodeAt(i)) | 0;
  }
  return `fc-${Math.abs(h).toString(36).padStart(8, "0")}`;
}

function fullKey(leaderId: string, key: string): string {
  return `${leaderId}::${key}`;
}

function words(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

const STOPWORDS = new Set([
  "the", "and", "that", "this", "with", "from", "into", "over", "under",
  "when", "will", "what", "which", "about", "than", "they", "have", "been",
  "were", "their", "them", "then", "there", "here", "more", "most", "some",
  "such", "only", "also", "just", "very", "much", "many", "each", "both",
  "become", "becomes", "make", "makes", "made", "move", "moves",
]);

function significantWords(text: string): string[] {
  return words(text).filter((word) => word.length >= 4 && !STOPWORDS.has(word));
}

/** Title similarity between two forecast titles (word overlap, 0–1). */
export function titleOverlap(a: string, b: string): number {
  const setA = new Set(significantWords(a));
  const setB = new Set(significantWords(b));
  if (setA.size === 0 || setB.size === 0) return 0;
  let shared = 0;
  for (const word of setA) if (setB.has(word)) shared++;
  return shared / Math.min(setA.size, setB.size);
}

/**
 * Find an existing tracked record that represents the same forecast even if
 * the engine reworded its title between research passes.
 *
 * The comparison strips the derived "Watch:" prefix first: every fallback
 * forecast carries it, so leaving it in would make any two titles of one
 * leader share a free word. A merge also needs at least two shared words
 * beyond overlap — "openai" alone is not evidence two forecasts are the same
 * forecast.
 */
function comparableTitle(title: string): string {
  return title.replace(/^watch\s*:\s*/i, "");
}

function sharedSignificantWords(a: string, b: string): number {
  const setA = new Set(significantWords(a));
  const setB = new Set(significantWords(b));
  let shared = 0;
  for (const word of setA) if (setB.has(word)) shared++;
  return shared;
}

/**
 * Rewording predicate: two titles represent the same forecast when the
 * overlap is high AND at least two distinctive words are shared (after the
 * derived "Watch:" prefix is stripped). Overlap alone is not enough — two
 * distinct forecasts of one leader routinely share a company name, and a
 * merge here would overwrite one tracked forecast with another.
 */
export function sameRewordedForecast(a: string, b: string): boolean {
  const comparableA = comparableTitle(a);
  const comparableB = comparableTitle(b);
  return (
    titleOverlap(comparableA, comparableB) >= REWORDING_OVERLAP &&
    sharedSignificantWords(comparableA, comparableB) >= 2
  );
}

function findTrackedMatch(
  archive: TrackingArchive,
  leaderId: string,
  title: string,
): { full: string; record: ForecastTrackRecord } | null {
  const directKey = forecastKeyFor(title);
  const direct = archive.forecasts[fullKey(leaderId, directKey)];
  if (direct) return { full: fullKey(leaderId, directKey), record: direct };
  for (const [key, record] of Object.entries(archive.forecasts)) {
    if (!key.startsWith(`${leaderId}::`)) continue;
    if (record.status === "retired") continue;
    if (sameRewordedForecast(record.title, title)) {
      return { full: key, record };
    }
  }
  return null;
}

function normalizedSignal(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

/**
 * Match a forecast's watch signals against recent findings. Returns the
 * matched signals and the evidence that produced each match.
 *
 * Matching rule (deliberately conservative): a signal matches a finding when
 * at least two of its significant words appear in the finding text, or one
 * distinctive word of length >= 7 does. Everything matched is recorded
 * verbatim so the reader can judge the quality of the match.
 */
export function matchForecastSignals(
  forecast: LearningForecast,
  findings: PersonFinding[],
): { matchedSignals: string[]; evidence: { title: string; url: string }[] } {
  const matchedSignals: string[] = [];
  const evidence: { title: string; url: string }[] = [];
  const seenEvidence = new Set<string>();

  for (const signal of forecast.signals) {
    const sigWords = significantWords(signal);
    if (sigWords.length === 0) continue;
    for (const finding of findings) {
      const hay = normalizedSignal(`${finding.title} ${finding.snippet ?? ""}`);
      const strong = sigWords.filter((word) => word.length >= 7 && hay.includes(word));
      const weak = sigWords.filter((word) => hay.includes(word));
      const hit = strong.length >= 1 || weak.length >= 2;
      if (hit) {
        if (!matchedSignals.includes(signal)) matchedSignals.push(signal);
        if (!seenEvidence.has(finding.url)) {
          seenEvidence.add(finding.url);
          evidence.push({ title: finding.title.slice(0, 140), url: finding.url });
        }
        break; // one finding per signal keeps evidence compact
      }
    }
  }
  return { matchedSignals, evidence };
}

/**
 * Evaluate every forecast of a leader against fresh evidence, register new
 * forecasts, update reworded ones, and retire stale records. Called from the
 * research pipeline after each successful dossier synthesis.
 */
export async function evaluateForecastLedger(
  person: InspirationPerson,
  dossier: { learningForecasts: LearningForecast[] } | null,
): Promise<void> {
  if (!dossier) return;
  const now = Date.now();
  const cutoff = now - 30 * 86_400_000;
  const recentFindings = person.findings.filter((f) => f.publishedAt > cutoff && f.publishedAt <= now);

  const run = queue.then(async () => {
    const archive = await readArchive();
    const present = new Set<string>();

    for (const forecast of dossier.learningForecasts) {
      const match = findTrackedMatch(archive, person.id, forecast.title);
      let full: string;
      let record: ForecastTrackRecord;

      if (match) {
        full = match.full;
        record = match.record;
        // Engine reworded the title — carry the newest wording forward.
        record.title = forecast.title;
        record.horizon = forecast.horizon;
        record.confidence = forecast.confidence;
        present.add(full);
      } else {
        const key = forecastKeyFor(forecast.title);
        full = fullKey(person.id, key);
        if (archive.forecasts[full]) {
          record = archive.forecasts[full];
        } else {
          record = {
            leaderId: person.id,
            key,
            title: forecast.title,
            horizon: forecast.horizon,
            confidence: forecast.confidence,
            firstTrackedAt: now,
            lastEvaluatedAt: now,
            status: "open",
            evaluations: [],
          };
          record.evaluations.push({
            at: now,
            status: "open",
            matchedSignals: [],
            evidence: [],
            note: "Registered for tracking — the ledger watches this forecast from today.",
            by: "engine",
          });
        }
        archive.forecasts[full] = record;
        present.add(full);
      }

      // Only evaluate when the cooldown has passed, so repeated passes do not
      // flood the history with identical no-match entries.
      const last = record.evaluations[record.evaluations.length - 1];
      const cooled = !last || now - last.at >= EVALUATION_COOLDOWN_MS;
      if (cooled && record.status !== "retired" && record.status !== "supported" && record.status !== "contradicted") {
        const { matchedSignals, evidence } = matchForecastSignals(forecast, recentFindings);
        if (matchedSignals.length > 0) {
          record.status = "signal-hit";
          record.evaluations.push({
            at: now,
            status: "signal-hit",
            matchedSignals,
            evidence: evidence.slice(0, 3),
            note: `Watch signals appeared in fresh evidence: ${matchedSignals.join(", ")}. A signal match is evidence of the signal — not proof the forecast came true.`,
            by: "engine",
          });
          record.lastEvaluatedAt = now;
        }
        // No match → record nothing. Silence is the honest no-result.
      }

      record.evaluations = record.evaluations.slice(-MAX_EVALUATIONS);
      archive.forecasts[full] = record;
    }

    // Retire tracked forecasts that are no longer in the latest dossier.
    // Records with real history (signal evidence or an admin verdict) get a
    // one-week grace period in case a pass merely reworded them; records with
    // nothing but their registration entry are displaced junk and retire
    // immediately rather than cluttering the board for a week.
    const staleCutoff = now - 7 * 86_400_000;
    for (const [full, record] of Object.entries(archive.forecasts)) {
      if (!full.startsWith(`${person.id}::`)) continue;
      if (present.has(full)) continue;
      if (record.status === "retired") continue;
      const hasHistory = record.evaluations.some((entry) => entry.matchedSignals.length > 0 || entry.by === "admin");
      const stale = now - Math.max(record.lastEvaluatedAt, record.firstTrackedAt) >= staleCutoff;
      if (!stale && hasHistory) continue;
      record.status = "retired";
      record.evaluations.push({
        at: now,
        status: "retired",
        matchedSignals: [],
        evidence: [],
        note: "No longer part of the leader's latest dossier — retired from the live board; history is kept.",
        by: "engine",
      });
      record.lastEvaluatedAt = now;
      archive.forecasts[full] = record;
    }

    archive.updatedAt = now;
    await writeArchive(archive);
  });
  queue = run.catch(() => undefined);
  return run;
}

/** All tracking records for one leader, newest evaluation first. */
export async function readForecastTrackingForLeader(leaderId: string): Promise<ForecastTrackRecord[]> {
  const archive = await readArchive();
  return Object.values(archive.forecasts)
    .filter((record) => record.leaderId === leaderId)
    .sort((a, b) => b.lastEvaluatedAt - a.lastEvaluatedAt);
}

/** All tracking records across leaders. */
export async function readAllForecastTracking(): Promise<ForecastTrackRecord[]> {
  const archive = await readArchive();
  return Object.values(archive.forecasts).sort((a, b) => b.lastEvaluatedAt - a.lastEvaluatedAt);
}

/** Find the tracked record matching a forecast title, if any. */
export function matchTrackedForecast(
  records: ForecastTrackRecord[],
  title: string,
): ForecastTrackRecord | null {
  const directKey = forecastKeyFor(title);
  const direct = records.find((record) => record.key === directKey);
  if (direct) return direct;
  for (const record of records) {
    if (record.status === "retired") continue;
    if (titleOverlap(record.title, title) >= REWORDING_OVERLAP) return record;
  }
  return null;
}

/**
 * Admin status override — the only path to "supported" or "contradicted".
 * The engine never sets these; a human judged the real-world outcome.
 */
export async function setForecastStatus(
  leaderId: string,
  forecastKey: string,
  status: "open" | "supported" | "weakened" | "contradicted",
  note: string,
): Promise<ForecastTrackRecord | null> {
  const run = queue.then(async () => {
    const archive = await readArchive();
    const record = archive.forecasts[fullKey(leaderId, forecastKey)];
    if (!record) return null;
    const now = Date.now();
    record.status = status;
    record.evaluations.push({
      at: now,
      status,
      matchedSignals: [],
      evidence: [],
      note: note.slice(0, 400) || `Admin set status to ${status}.`,
      by: "admin",
    });
    record.evaluations = record.evaluations.slice(-MAX_EVALUATIONS);
    record.lastEvaluatedAt = now;
    archive.updatedAt = now;
    await writeArchive(archive);
    return record;
  });
  queue = run.catch(() => undefined);
  return run;
}

export const STATUS_LABELS: Record<ForecastTrackStatus, string> = {
  open: "tracking",
  "signal-hit": "signal hit",
  supported: "supported",
  weakened: "weakening",
  contradicted: "contradicted",
  retired: "retired",
};

export const STATUS_ORDER: ForecastTrackStatus[] = [
  "contradicted", "supported", "weakened", "signal-hit", "open", "retired",
];
