import type { NewsCategory } from "./types";

/**
 * Local (per-browser) preferences. Everything here is optional personalization
 * stored in localStorage — the full archive stays available to everyone, and
 * no server state is involved.
 */

const FOLLOW_KEY = "di-followed-categories";
const SAVED_SEARCH_KEY = "di-saved-searches";
export const THEME_KEY = "di-theme";

export type ThemeName = "light" | "dark";

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // private mode — personalization silently off
  }
}

/* ---------------- Followed categories ---------------- */

export function readFollowedCategories(): NewsCategory[] {
  return readJson<NewsCategory[]>(FOLLOW_KEY, []);
}

export function isFollowing(category: NewsCategory): boolean {
  return readFollowedCategories().includes(category);
}

export function toggleFollowedCategory(category: NewsCategory): boolean {
  const current = readFollowedCategories();
  const next = current.includes(category)
    ? current.filter((c) => c !== category)
    : [...current, category];
  writeJson(FOLLOW_KEY, next);
  return next.includes(category);
}

/* ---------------- Saved searches ---------------- */

export interface SavedSearch {
  query: string;
  savedAt: number;
}

export function readSavedSearches(): SavedSearch[] {
  return readJson<SavedSearch[]>(SAVED_SEARCH_KEY, []);
}

export function saveSearch(query: string): void {
  const q = query.trim();
  if (!q) return;
  const current = readSavedSearches().filter((s) => s.query !== q);
  writeJson(SAVED_SEARCH_KEY, [{ query: q, savedAt: Date.now() }, ...current].slice(0, 12));
}

export function deleteSavedSearch(query: string): void {
  writeJson(
    SAVED_SEARCH_KEY,
    readSavedSearches().filter((s) => s.query !== query),
  );
}

/* ---------------- Color theme ---------------- */

export function readTheme(): ThemeName {
  // Dark is the default — the institute at night. Light mode is the
  // deliberate choice to visit by day.
  try {
    return localStorage.getItem(THEME_KEY) === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

export function writeTheme(theme: ThemeName): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // private mode — theme still applies for this session
  }
}

/* ---------------- Story board layout ---------------- */

export const STORY_LAYOUT_KEY = "di-story-layout";

export type StoryLayoutId = "edition" | "gallery" | "digest";

export const STORY_LAYOUTS: { id: StoryLayoutId; label: string; hint: string }[] = [
  { id: "edition", label: "Edition", hint: "Lead photo plus a stack of headlines" },
  { id: "gallery", label: "Gallery", hint: "Photo-first mosaic" },
  { id: "digest", label: "Digest", hint: "Compact reading list" },
];

export function parseStoryLayout(raw: string | null | undefined): StoryLayoutId {
  if (raw === "gallery" || raw === "digest" || raw === "edition") return raw;
  return "edition";
}

export function layoutFromSearchParam(value: string | string[] | undefined): StoryLayoutId {
  const raw = Array.isArray(value) ? value[0] : value;
  return parseStoryLayout(raw);
}

export function readStoryLayout(): StoryLayoutId {
  try {
    return parseStoryLayout(localStorage.getItem(STORY_LAYOUT_KEY));
  } catch {
    return "edition";
  }
}

export function writeStoryLayout(layout: StoryLayoutId): void {
  try {
    localStorage.setItem(STORY_LAYOUT_KEY, layout);
  } catch {
    // private mode
  }
}
