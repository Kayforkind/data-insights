import { moderateText } from "./moderation";
import { readDoc, writeDoc } from "./storage";

/**
 * The Perspectives store (plan note 02 — vault: NavigatorsInsights).
 *
 * One JSON file in .data-insights/, same conventions as every other store in
 * this project: atomic writes (tmp + rename), append-only per-story records,
 * upsert by stable id. A "perspective" record is the synthesized result of
 * capturing video commentary + comment sections for a story: witness videos,
 * filtered comments clustered by stance, cross-language tensions, and the
 * honesty labels the UI must print.
 *
 * Rights discipline: comment text is capped (MAX_COMMENT_CHARS), video cards
 * carry metadata + links only, and every sample quote points back at its
 * source comment id so the story page can link out.
 */

export type CaptureMethod = "youtube-api" | "yt-dlp" | "reddit-json" | "manual";
export type StudyState = "metadata-only" | "excerpted" | "studied";
export type CommentStance =
  | "supportive"
  | "skeptical"
  | "critical"
  | "regional-lens"
  | "correction"
  | "humor"
  | "off-topic";

export interface WitnessVideo {
  videoId: string;
  title: string;
  channel: string;
  url: string;
  publishedAt: number;
  views?: number;
  language?: string;
  /** Why this video entered the record — printed on the card. */
  matchReason: string;
  studyState: StudyState;
  /** How many comments were fetched and how many survived filtering. */
  commentsFetched: number;
  commentsKept: number;
}

export interface CapturedComment {
  id: string;
  videoId: string;
  author: string;
  /** Capped original text, language-tagged. */
  text: string;
  language: string;
  translated?: string;
  likes?: number;
  publishedAt: number;
  url: string;
  /** Comment status inherited from moderation; pending hides the quote. */
  status: "approved" | "pending" | "removed";
  /** Stance assigned during capture (keyword heuristics) or synthesis (LLM). */
  stanceOf?: CommentStance;
}

export interface StanceCluster {
  stance: CommentStance;
  /** 0..1 share of kept comments in this cluster. */
  share: number;
  languages: string[];
  /** Two-sentence summary in our voice. */
  summary: string;
  /** Sample comment ids quoted on the story page (each ≤60 words shown). */
  sampleCommentIds: string[];
}

export interface PerspectiveRecord {
  storyId: string;
  /** Schema version — bump to re-run synthesis. */
  version: number;
  createdAt: number;
  updatedAt: number;
  /** Window the capture ran over (epoch ms). */
  windowStart: number;
  windowEnd: number;
  captureMethod: CaptureMethod;
  videos: WitnessVideo[];
  comments: CapturedComment[];
  clusters: StanceCluster[];
  /** One line per cross-language tension, e.g. "Urdu commentary frames X…". */
  tensions: string[];
  /** How far synthesis got, honestly. */
  synthesis: "clustered" | "captured-only" | "none";
  /** Sentiment mix across kept comments (0..1 each, sums to ~1). */
  sentimentMix: { positive: number; negative: number; mixed: number };
  /** Reserved for future LLM pass; capture-only runs leave it absent. */
  model?: string;
}

const PERSPECTIVES_DOC = "perspectives.json";
export const PERSPECTIVES_VERSION = 1;
const MAX_COMMENT_CHARS = 500;
const MAX_RECORDS = 2_000;

let queue: Promise<unknown> = Promise.resolve();

/** Serialize store mutations like every other store in the project. */
function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

async function readAll(): Promise<Record<string, PerspectiveRecord>> {
  return (await readDoc<Record<string, PerspectiveRecord>>(PERSPECTIVES_DOC)) ?? {};
}

async function writeAll(store: Record<string, PerspectiveRecord>): Promise<void> {
  await writeDoc(PERSPECTIVES_DOC, store);
}

export function capCommentText(text: string): string {
  return text.replace(/\s+/g, " ").trim().slice(0, MAX_COMMENT_CHARS);
}

/** Deterministic language guess; LLM refinement can overwrite later. */
export function guessLanguage(text: string): string {
  const t = text.toLowerCase();
  if (/[\u0600-\u06FF]/.test(text)) {
    // Arabic script: distinguish Urdu from Arabic by common Urdu markers.
    return /(?:ہے|ہیں|کے|کی|کو|نے|اور|یہ)/.test(t) ? "ur" : "ar";
  }
  if (/[\u0900-\u097F]/.test(text)) return "hi";
  if (/[\u4E00-\u9FFF]/.test(text)) return "zh";
  if (/[\u0400-\u04FF]/.test(text)) return "ru";
  if (/\b(?:el|la|los|las|para|porque|muy)\b/.test(t)) return "es";
  if (/\b(?:le|les|des|une|pour|parce)\b/.test(t)) return "fr";
  if (/\b(?:der|die|das|und|nicht|ist)\b/.test(t)) return "de";
  if (/\b(?:the|and|is|this|that)\b/.test(t)) return "en";
  return "un";
}

/** Summarize raw captured comments into a record the UI can render. */
export function summarizeCapture(input: {
  storyId: string;
  captureMethod: CaptureMethod;
  videos: WitnessVideo[];
  comments: CapturedComment[];
  windowStart: number;
  windowEnd: number;
  prior?: PerspectiveRecord;
}): PerspectiveRecord {
  const comments = input.comments.map((c) => ({
    ...c,
    text: capCommentText(c.text),
    language: c.language && c.language !== "un" ? c.language : guessLanguage(c.text),
  }));
  const kept = comments.filter((c) => c.status === "approved");
  const total = kept.length;
  const byStance = new Map<CommentStance, CapturedComment[]>();
  for (const c of kept) {
    const list = byStance.get(c.stanceOf ?? "off-topic") ?? [];
    list.push(c);
    byStance.set(c.stanceOf ?? "off-topic", list);
  }
  // Lens shares are relative to clustered comments only, so the stance cards
  // on the story page sum to ~100%; off-topic noise is held but not counted.
  const entries = [...byStance.entries()];
  const clusteredTotal = entries
    .filter(([stance]) => stance !== "off-topic")
    .reduce((sum, [, list]) => sum + list.length, 0);
  const denom = clusteredTotal > 0 ? clusteredTotal : total;
  const clusters: StanceCluster[] = entries
    .filter(([stance]) => stance !== "off-topic" || clusteredTotal === 0)
    .map(([stance, list]) => ({
      stance,
      share: denom > 0 ? list.length / denom : 0,
      languages: [...new Set(list.map((c) => c.language))],
      summary: "", // filled by the synthesis pass; capture-only runs leave it honest
      sampleCommentIds: list
        .slice()
        .sort((a, b) => (b.likes ?? 0) - (a.likes ?? 0))
        .slice(0, 3)
        .map((c) => c.id),
    }))
    .sort((a, b) => b.share - a.share);

  const positive = kept.filter((c) => (c.stanceOf ?? "") === "supportive").length;
  const negative = kept.filter((c) =>
    ["critical", "skeptical"].includes(c.stanceOf ?? ""),
  ).length;

  return {
    storyId: input.storyId,
    version: PERSPECTIVES_VERSION,
    createdAt: input.prior?.createdAt ?? Date.now(),
    updatedAt: Date.now(),
    windowStart: input.windowStart,
    windowEnd: input.windowEnd,
    captureMethod: input.captureMethod,
    videos: input.videos,
    comments,
    clusters: input.prior?.clusters?.length ? input.prior.clusters : clusters,
    tensions: input.prior?.tensions ?? [],
    synthesis: input.prior?.clusters?.length ? input.prior.synthesis : total > 0 ? "captured-only" : "none",
    sentimentMix: {
      positive: total > 0 ? positive / total : 0,
      negative: total > 0 ? negative / total : 0,
      mixed: total > 0 ? 1 - (positive + negative) / total : 0,
    },
    model: input.prior?.model,
  };
}

export async function readPerspective(storyId: string): Promise<PerspectiveRecord | null> {
  if (!/^[a-z0-9-]+$/i.test(storyId)) return null;
  const store = await readAll();
  return store[storyId] ?? null;
}

/** Many story ids in one read (weekly elevation, admin views). */
export async function readPerspectivesFor(storyIds: string[]): Promise<(PerspectiveRecord | null)[]> {
  const store = await readAll();
  return storyIds.map((id) => (/^[a-z0-9-]+$/i.test(id) ? store[id] ?? null : null));
}

export async function savePerspective(record: PerspectiveRecord): Promise<void> {
  await enqueue(async () => {
    const store = await readAll();
    // Cap the store: drop the oldest records beyond the cap.
    const entries = Object.entries(store);
    if (entries.length >= MAX_RECORDS && !store[record.storyId]) {
      entries.sort((a, b) => (a[1].updatedAt ?? 0) - (b[1].updatedAt ?? 0));
      for (const [id] of entries.slice(0, entries.length - MAX_RECORDS + 1)) delete store[id];
    }
    store[record.storyId] = record;
    await writeAll(store);
  });
}

/**
 * Ingest a capture run: builds/updates the record from raw captured pieces.
 * Moderation runs here — deterministic rules at minimum — before any text is
 * persisted, so the store never holds unmoderated visitor-visible text.
 */
export async function ingestCapture(input: {
  storyId: string;
  captureMethod: CaptureMethod;
  videos: WitnessVideo[];
  comments: { id: string; videoId: string; author: string; text: string; language?: string; likes?: number; publishedAt: number; url: string; stanceOf?: CommentStance }[];
  windowStart: number;
  windowEnd: number;
}): Promise<PerspectiveRecord> {
  const prior = await readPerspective(input.storyId) ?? undefined;
  const comments: CapturedComment[] = input.comments.map((c) => {
    const verdict = moderateText(c.text);
    return {
      ...c,
      text: capCommentText(c.text),
      language: c.language ?? guessLanguage(c.text),
      status: verdict.status,
    };
  });
  const record = summarizeCapture({ ...input, comments, prior });
  await savePerspective(record);
  return record;
}

export function visibleComments(record: PerspectiveRecord): CapturedComment[] {
  return record.comments.filter((c) => c.status === "approved" || c.status === "pending");
}

export function perspectiveIsFresh(record: PerspectiveRecord, now = Date.now()): boolean {
  const THREE_DAYS = 3 * 24 * 60 * 60 * 1000;
  return now - record.updatedAt < THREE_DAYS;
}
