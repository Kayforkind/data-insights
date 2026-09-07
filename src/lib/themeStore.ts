import { readDoc, writeDoc } from "./storage";
import type { CrossStoryTheme } from "./types";

/**
 * Persistent store for cross-story themes (multi-story theses synthesized
 * from clusters of related live stories). Upsert by stable key.
 */

const THEMES_DOC = "themes.json";

let queue: Promise<unknown> = Promise.resolve();

type ThemeArchive = { themes: Record<string, CrossStoryTheme>; updatedAt: number };

async function readAll(): Promise<ThemeArchive> {
  return (
    (await readDoc<ThemeArchive>(THEMES_DOC)) ?? { themes: {}, updatedAt: 0 }
  );
}

async function writeAll(archive: ThemeArchive): Promise<void> {
  await writeDoc(THEMES_DOC, archive);
}

export async function upsertThemes(ideas: CrossStoryTheme[]): Promise<number> {
  const run = queue.then(async () => {
    const archive = await readAll();
    let added = 0;
    for (const theme of ideas) {
      if (!theme.key) continue;
      const existing = archive.themes[theme.key];
      if (existing && existing.generatedAt >= theme.generatedAt) continue;
      archive.themes[theme.key] = theme;
      added += 1;
    }
    // Keep the newest 60 themes.
    const all = Object.values(archive.themes).sort((a, b) => b.generatedAt - a.generatedAt);
    if (all.length > 60) {
      const keep = new Set(all.slice(0, 60).map((t) => t.key));
      archive.themes = Object.fromEntries(
        Object.entries(archive.themes).filter(([k]) => keep.has(k)),
      );
    }
    archive.updatedAt = Date.now();
    await writeAll(archive);
    return added;
  });
  queue = run.catch(() => undefined);
  return run;
}

export async function readThemes(): Promise<CrossStoryTheme[]> {
  const archive = await readAll();
  return Object.values(archive.themes).sort((a, b) => b.generatedAt - a.generatedAt);
}
