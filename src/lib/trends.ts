import type { NewsCategory, ReportEvent } from "./types";
import { TOPICS } from "./types";
import { NEWS_CATEGORIES } from "./categories";

/**
 * Trend detection: which topics and sections are accelerating right now?
 *
 * Momentum = (stories in the last 24h) / (average daily count over the
 * previous 6 days). A momentum of 3.0 means the topic is running 3× its
 * baseline volume today. Pure and testable; no LLM involved.
 */

const RECENT_WINDOW_MS = 24 * 3_600_000;
const BASELINE_WINDOW_MS = 6 * 24 * 3_600_000;
const BASELINE_DAYS = 6;

export interface TrendEntry {
  topic: string;
  kind: "topic" | "category";
  /** Stories in the last 24h. */
  recent: number;
  /** Average daily count over the previous 6 days. */
  baseline: number;
  /** recent / max(baseline, 0.5) — 1.0 means "exactly at baseline". */
  momentum: number;
  /** Newest stories driving the trend (up to 3). */
  topStories: { id: string; title: string; publishedAt: number }[];
  color?: string;
}

function entryFor(
  key: string,
  kind: TrendEntry["kind"],
  matching: ReportEvent[],
  now: number,
  minRecent: number,
): TrendEntry | null {
  const recent = matching.filter((s) => now - s.publishedAt < RECENT_WINDOW_MS);
  if (recent.length < minRecent) return null;
  const baselineCount = matching.filter(
    (s) =>
      now - s.publishedAt >= RECENT_WINDOW_MS &&
      now - s.publishedAt < RECENT_WINDOW_MS + BASELINE_WINDOW_MS,
  ).length;
  const baseline = baselineCount / BASELINE_DAYS;
  const momentum = recent.length / Math.max(0.5, baseline);
  const topStories = [...recent]
    .sort((a, b) => b.publishedAt - a.publishedAt)
    .slice(0, 3)
    .map((s) => ({ id: s.id, title: s.title, publishedAt: s.publishedAt }));
  return {
    topic: key,
    kind,
    recent: recent.length,
    baseline: Math.round(baseline * 100) / 100,
    momentum: Math.round(momentum * 100) / 100,
    topStories,
  };
}

export function computeTrends(
  stories: ReportEvent[],
  now = Date.now(),
): { topics: TrendEntry[]; categories: TrendEntry[] } {
  const topics: TrendEntry[] = [];
  for (const topic of TOPICS) {
    const entry = entryFor(topic, "topic", stories.filter((s) => s.topics.includes(topic)), now, 2);
    if (entry) topics.push(entry);
  }
  const categories: TrendEntry[] = [];
  for (const { id } of NEWS_CATEGORIES) {
    if (id === "Top News") continue; // computed view, not an assignment
    const entry = entryFor(
      id,
      "category",
      stories.filter((s) => (s.categories ?? []).includes(id as NewsCategory)),
      now,
      1,
    );
    if (entry) categories.push(entry);
  }
  const byMomentum = (a: TrendEntry, b: TrendEntry) =>
    b.momentum - a.momentum || b.recent - a.recent;
  topics.sort(byMomentum);
  categories.sort(byMomentum);
  return { topics: topics.slice(0, 12), categories: categories.slice(0, 8) };
}
