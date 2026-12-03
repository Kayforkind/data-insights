import { readDoc, writeDoc } from "./storage";
import type { GeneratedIdea } from "./types";

/**
 * Persistent idea archive, one JSON document: { ideas: Record<id, GeneratedIdea> }.
 * Append-only like the story archive — ideas are upserted by their stable id
 * (inspiration story + title hash) and never deleted, so the /ideas surface
 * only ever grows as the assessment engine keeps working.
 */

const IDEAS_DOC = "ideas.json";

/** Hard safety valve so the file cannot grow forever. */
const MAX_IDEAS = 2_000;

type IdeaArchive = {
  ideas: Record<string, GeneratedIdea>;
  updatedAt: number;
};

let queue: Promise<unknown> = Promise.resolve();

async function readArchive(): Promise<IdeaArchive> {
  return (
    (await readDoc<IdeaArchive>(IDEAS_DOC)) ?? { ideas: {}, updatedAt: 0 }
  );
}

async function writeArchive(archive: IdeaArchive): Promise<void> {
  await writeDoc(IDEAS_DOC, archive);
}

/** Stable, filesystem-safe idea id: inspiration story + idea title. */
export function ideaIdFor(storyId: string, title: string): string {
  const key = `${storyId}::${title.toLowerCase().replace(/\s+/g, " ").trim()}`;
  let h = 5381;
  for (let i = 0; i < key.length; i++) {
    h = ((h << 5) + h + key.charCodeAt(i)) | 0;
  }
  return `idea-${Math.abs(h).toString(36).padStart(8, "0")}`;
}

/**
 * Upsert ideas (dedupe by id). Existing ideas are refreshed in place but new
 * inspiration is never dropped. Returns how many brand-new ideas were added.
 */
export async function upsertIdeas(ideas: GeneratedIdea[]): Promise<number> {
  const run = queue.then(async () => {
    const archive = await readArchive();
    let added = 0;
    for (const idea of ideas) {
      if (!idea?.id) continue;
      if (!archive.ideas[idea.id]) added += 1;
      archive.ideas[idea.id] = { ...archive.ideas[idea.id], ...idea };
    }
    // Safety cap: drop the very oldest ideas only.
    const all = Object.values(archive.ideas).sort((a, b) => b.generatedAt - a.generatedAt);
    if (all.length > MAX_IDEAS) {
      const keep = new Set(all.slice(0, MAX_IDEAS).map((i) => i.id));
      archive.ideas = Object.fromEntries(
        Object.entries(archive.ideas).filter(([id]) => keep.has(id)),
      );
    }
    archive.updatedAt = Date.now();
    await writeArchive(archive);
    return added;
  });
  queue = run.catch(() => undefined);
  return run;
}

/** All ideas, newest generation first. */
export async function readIdeas(): Promise<GeneratedIdea[]> {
  const archive = await readArchive();
  return Object.values(archive.ideas).sort((a, b) => b.generatedAt - a.generatedAt);
}

/**
 * One page of ideas, newest first.
 *
 * The board page server-rendered every idea it had, which on the live archive
 * was ~13.5 MB of HTML for a list nobody scrolls past the top of. Paging is
 * server-side so the payload is bounded by the page size, not the archive.
 */
export async function readIdeaPage(
  limit = 24,
  offset = 0,
): Promise<{ ideas: GeneratedIdea[]; total: number }> {
  const all = await readIdeas();
  const start = Math.max(0, Math.min(offset, all.length));
  return { ideas: all.slice(start, start + Math.max(0, limit)), total: all.length };
}

/** Ideas sparked by one specific story. */
export async function readIdeasForStory(storyId: string): Promise<GeneratedIdea[]> {
  const all = await readIdeas();
  return all.filter((i) => i.storyId === storyId);
}

/** Story ids that already have at least one idea (for the generation pass). */
export async function storyIdsWithIdeas(): Promise<Set<string>> {
  const all = await readIdeas();
  return new Set(all.map((i) => i.storyId));
}

export async function ideaCount(): Promise<number> {
  const archive = await readArchive();
  return Object.keys(archive.ideas).length;
}
