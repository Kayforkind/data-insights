import fs from "node:fs/promises";
import path from "node:path";
import type { InspirationPerson, InspirationSettings } from "./types";
import { todayIso } from "./types";
import { normalizeDossier } from "./synthesize";

/**
 * Persistent store for the Inspiration of the Day feature, following the
 * project's JSON-file archive pattern (storyArchive / ideaStore / themeStore):
 * one file, atomic writes, append-only people, upsert by stable slug id.
 */

const DATA_DIR = path.join(process.cwd(), ".data-insights");
const FILE = path.join(DATA_DIR, "inspiration.json");

type InspirationArchive = {
  people: Record<string, InspirationPerson>;
  settings: InspirationSettings;
  updatedAt: number;
};

let queue: Promise<unknown> = Promise.resolve();

const DEFAULT_SETTINGS: InspirationSettings = { mode: "admin" };

function emptyArchive(): InspirationArchive {
  return { people: {}, settings: { ...DEFAULT_SETTINGS }, updatedAt: 0 };
}

async function readAll(): Promise<InspirationArchive> {
  try {
    const raw = await fs.readFile(FILE, "utf8");
    const parsed = JSON.parse(raw) as InspirationArchive;
    if (parsed && typeof parsed === "object" && parsed.people && parsed.settings) {
      // Read-time migration keeps dossiers written by the first version of
      // the feature renderable after the multimedia schema expands. It is
      // intentionally non-destructive; the next research run persists the
      // richer shape.
      const people = Object.fromEntries(
        Object.entries(parsed.people).map(([id, person]) => [
          id,
          person.dossier ? { ...person, dossier: normalizeDossier(person.dossier, person) } : person,
        ]),
      );
      return { ...parsed, people };
    }
  } catch {
    // first run
  }
  return emptyArchive();
}

async function writeAll(archive: InspirationArchive): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${FILE}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(archive, null, 2), "utf8");
  await fs.rename(tmp, FILE);
}

/** Add a person (or refresh an existing entry's editable fields). */
export async function upsertPerson(person: InspirationPerson): Promise<void> {
  const run = queue.then(async () => {
    const archive = await readAll();
    const existing = archive.people[person.id];
    archive.people[person.id] = existing
      ? {
          ...existing,
          name: person.name,
          tagline: person.tagline ?? existing.tagline,
          note: person.note ?? existing.note,
          addedBy: person.addedBy,
        }
      : person;
    archive.updatedAt = Date.now();
    await writeAll(archive);
  });
  queue = run.catch(() => undefined);
  return run;
}

export async function readPeople(): Promise<InspirationPerson[]> {
  const archive = await readAll();
  return Object.values(archive.people).sort((a, b) => b.addedAt - a.addedAt);
}

export async function readPerson(id: string): Promise<InspirationPerson | null> {
  const archive = await readAll();
  return archive.people[id] ?? null;
}

/** Remove a person from the pipeline (admin action). */
export async function deletePerson(id: string): Promise<boolean> {
  const run = queue.then(async () => {
    const archive = await readAll();
    if (!archive.people[id]) return false;
    delete archive.people[id];
    archive.updatedAt = Date.now();
    await writeAll(archive);
    return true;
  });
  queue = run.catch(() => undefined);
  return run;
}

/** Patch a person's mutable state (status, findings, dossier, scheduling). */
export async function patchPerson(
  id: string,
  patch: Partial<InspirationPerson>,
): Promise<InspirationPerson | null> {
  const run = queue.then(async () => {
    const archive = await readAll();
    const existing = archive.people[id];
    if (!existing) return null;
    const next: InspirationPerson = { ...existing, ...patch };
    archive.people[id] = next;
    archive.updatedAt = Date.now();
    await writeAll(archive);
    return next;
  });
  queue = run.catch(() => undefined);
  return run;
}

export async function readSettings(): Promise<InspirationSettings> {
  const archive = await readAll();
  return { ...DEFAULT_SETTINGS, ...archive.settings };
}

export async function writeSettings(settings: InspirationSettings): Promise<void> {
  const run = queue.then(async () => {
    const archive = await readAll();
    archive.settings = settings;
    archive.updatedAt = Date.now();
    await writeAll(archive);
  });
  queue = run.catch(() => undefined);
  return run;
}

/** The person featured today (featuredOn === today), if any. */
export async function readTodayPerson(): Promise<InspirationPerson | null> {
  const today = todayIso();
  const people = await readPeople();
  return people.find((p) => p.featuredOn === today && p.status === "ready") ?? null;
}

/** The most recent ready person (fallback when nothing is scheduled today). */
export async function readLatestReady(): Promise<InspirationPerson | null> {
  const people = (await readPeople()).filter((p) => p.status === "ready");
  return people.sort((a, b) => (b.researchedAt ?? 0) - (a.researchedAt ?? 0))[0] ?? null;
}

/** How many people are in the pipeline (for stats). */
export async function personCount(): Promise<number> {
  const archive = await readAll();
  return Object.keys(archive.people).length;
}
