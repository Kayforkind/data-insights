import { readDoc, writeDoc } from "./storage";

/**
 * Per-URL HTTP validators (ETag / Last-Modified) so ingest can send
 * If-None-Match / If-Modified-Since and skip unchanged feed bodies.
 */

const CURSORS_DOC = "source-cursors.json";

export type SourceCursor = {
  etag?: string;
  lastModified?: string;
  fetchedAt: number;
};

type Store = { urls: Record<string, SourceCursor> };

let queue: Promise<unknown> = Promise.resolve();
let memory: Store | null = null;

async function readStore(): Promise<Store> {
  if (memory) return memory;
  const parsed = await readDoc<Store>(CURSORS_DOC);
  if (parsed && typeof parsed === "object" && parsed.urls && typeof parsed.urls === "object") {
    memory = parsed;
    return parsed;
  }
  memory = { urls: {} };
  return memory;
}

async function writeStore(store: Store): Promise<void> {
  await writeDoc(CURSORS_DOC, store);
  memory = store;
}

export function conditionalRequestHeaders(
  cursor: Pick<SourceCursor, "etag" | "lastModified"> | undefined,
): Record<string, string> {
  const headers: Record<string, string> = {};
  if (cursor?.etag) headers["If-None-Match"] = cursor.etag;
  if (cursor?.lastModified) headers["If-Modified-Since"] = cursor.lastModified;
  return headers;
}

export function cursorFromHttpHeaders(
  getHeader: (name: string) => string | null,
): Pick<SourceCursor, "etag" | "lastModified"> | null {
  const etag = getHeader("etag") ?? undefined;
  const lastModified = getHeader("last-modified") ?? undefined;
  if (!etag && !lastModified) return null;
  return { etag, lastModified };
}

export async function getSourceCursor(url: string): Promise<SourceCursor | undefined> {
  const store = await readStore();
  return store.urls[url];
}

export async function setSourceCursor(
  url: string,
  cursor: Pick<SourceCursor, "etag" | "lastModified">,
): Promise<void> {
  if (!cursor.etag && !cursor.lastModified) return;
  const run = queue.then(async () => {
    const store = await readStore();
    store.urls[url] = {
      etag: cursor.etag,
      lastModified: cursor.lastModified,
      fetchedAt: Date.now(),
    };
    await writeStore(store);
  });
  queue = run.catch(() => undefined);
  return run;
}
