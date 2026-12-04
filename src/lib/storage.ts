import fs from "node:fs/promises";
import path from "node:path";
import type { DailyReport } from "./types";
import type { WeeklyReport } from "./weekly";

/**
 * The storage adapter (docs/CLOUDFLARE-DEPLOYMENT.md §3 — the key pre-deploy
 * refactor).
 *
 * Every JSON store in this project persists one named document. Today that is
 * fs + tmp/rename on `.data-insights/`. On Cloudflare Workers there is no
 * disk, so the same documents move behind KV (or D1 later for append-heavy
 * collections) with zero caller changes: stores swap their private
 * `readAll/writeAll` internals for `readDoc/writeDoc` and keep their public
 * async signatures untouched.
 *
 * Selection: cloud runtimes (CF_PAGES / CLOUDFLARE env, set by OpenNext) try
 * the KV binding first and fall back to files when no binding is reachable
 * (e.g. `next dev` on a machine that also has the env vars set). Local runs
 * always use files, so on-disk data and behavior are unchanged.
 */

const DATA_DIR = path.join(process.cwd(), ".data-insights");

export interface DocStore {
  /** Raw document body or null when absent. */
  read(name: string): Promise<string | null>;
  /** Persist a raw document body (atomic per document). */
  write(name: string, body: string): Promise<void>;
  /** Remove a document completely (avoiding empty tombstone keys in KV). */
  delete?(name: string): Promise<void>;
  /** Names starting with the prefix, sorted (daily/weekly report lists). */
  list(prefix: string): Promise<string[]>;
  /**
   * Cheap change token for a document (file mtime), or null when absent.
   * When present, `readDoc` keeps a validated parse cache — the multi-MB
   * story/idea/perspective archives were being re-parsed on every request,
   * which was the site's largest latency cost. Stores without stat (KV,
   * memory) use a short-TTL isolate parse cache when `ttlCacheMs` is set.
   */
  stat?(name: string): Promise<string | null>;
  /** Optional short-TTL in-isolate parse cache window (ms) for KV stores. */
  ttlCacheMs?: number;
}

// ---------------------------------------------------------------------------
// File implementation — today's behavior, verbatim semantics
// ---------------------------------------------------------------------------

export function fileDocStore(dir: string = DATA_DIR): DocStore {
  const filePath = (name: string) => path.join(dir, name);
  return {
    async read(name) {
      try {
        return await fs.readFile(filePath(name), "utf8");
      } catch {
        return null; // first run or unreadable — callers keep their fallbacks
      }
    },
    async write(name, body) {
      const file = filePath(name);
      await fs.mkdir(path.dirname(file), { recursive: true });
      const tmp = `${file}.tmp`;
      await fs.writeFile(tmp, body, "utf8");
      await fs.rename(tmp, file);
    },
    async delete(name) {
      try {
        await fs.unlink(filePath(name));
      } catch {
        // already gone
      }
    },
    async list(prefix) {
      try {
        const files = await fs.readdir(dir);
        return files.filter((f) => f.startsWith(prefix) && f.endsWith(".json")).sort().reverse();
      } catch {
        return [];
      }
    },
    async stat(name) {
      try {
        const s = await fs.stat(filePath(name));
        // mtime alone proved insufficient across processes (two writers inside
        // the same mtime tick): size tightens the change token.
        return `${s.mtimeMs}:${s.size}`;
      } catch {
        return null;
      }
    },
  };
}

// ---------------------------------------------------------------------------
// KV implementation — same operations via a Workers KV binding
// ---------------------------------------------------------------------------

export interface KVNamespaceLike {
  get(key: string, type?: "text"): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
  delete?(key: string): Promise<void>;
  list(options?: { prefix?: string; cursor?: string }): Promise<{
    keys: { name: string }[];
    list_complete?: boolean;
    cursor?: string;
  }>;
}

/** In-memory KV for tests and local dry runs of the cloud path. */
export function memoryKvDocStore(seed?: Record<string, string>): DocStore {
  const map = new Map<string, string>(Object.entries(seed ?? {}));
  return {
    async read(name) {
      return map.get(name) ?? null;
    },
    async write(name, body) {
      map.set(name, body);
    },
    async delete(name) {
      map.delete(name);
    },
    async list(prefix) {
      return [...map.keys()].filter((k) => k.startsWith(prefix)).sort().reverse();
    },
  };
}

function cloudRuntimeDetected(): boolean {
  return (
    process.env.CF_PAGES !== undefined ||
    process.env.CLOUDFLARE !== undefined ||
    process.env.NEXT_CF_WORKER === "1"
  );
}

/**
 * Read the STORE_KV binding straight off the OpenNext worker context —
 * synchronous, import-free, and the reliable signal on Workers: OpenNext
 * v1.20 does not set the CF_PAGES/CLOUDFLARE env markers the naive check
 * looks for, which left the first deploy resolving a *file* store on the
 * edge (every write then died with EPERM on mkdir).
 *
 * The context is registered on globalThis under a registered symbol by the
 * worker entrypoint, so the same probe is harmless anywhere else (returns
 * null in Node/next dev and we keep files).
 */
function kvBindingFromGlobalScope(): KVNamespaceLike | null {
  try {
    const ctx = (
      globalThis as Record<symbol, { env?: Record<string, unknown> } | undefined>
    )[Symbol.for("__cloudflare-context__")];
    const binding = ctx?.env?.STORE_KV;
    return binding && typeof (binding as KVNamespaceLike).get === "function"
      ? (binding as KVNamespaceLike)
      : null;
  } catch {
    return null;
  }
}

/**
 * Resolve the KV binding when running on Cloudflare. The OpenNext helper is
 * loaded through a runtime `import()` against an untyped specifier so the
 * module never hard-depends on the package being installed locally; any
 * failure falls back to files (honest degradation, no throw).
 */
async function kvBindingFromOpenNext(): Promise<KVNamespaceLike | null> {
  try {
    const specifier = "@opennextjs/cloudflare";
    const mod = (await import(/* webpackIgnore: true */ specifier)) as {
      getCloudflareContext?: () => { env?: Record<string, unknown> };
    };
    const binding = mod.getCloudflareContext?.().env?.STORE_KV;
    return binding && typeof (binding as KVNamespaceLike).get === "function"
      ? (binding as KVNamespaceLike)
      : null;
  } catch {
    return null;
  }
}

let resolved: DocStore | null = null;

/**
 * Test seam: swap the process-wide store (memory store for tests, file store
 * to restore). Affects only this process; production code never calls it.
 */
export function setDocStore(store: DocStore): void {
  resolved = store;
}

/**
 * The process-wide document store. Files locally; KV on Cloudflare when the
 * binding exists, files otherwise (dev parity matters more than purity, and
 * every caller's data shape is identical either way).
 */
export function docStore(): DocStore {
  if (resolved) return resolved;
  // Synchronous KV resolution first — on the Worker the binding is available
  // from the global context immediately, so even the very first request in an
  // isolate reads and writes KV (no file-store race, no EPERM crashes).
  const kvSync = kvBindingFromGlobalScope();
  if (kvSync) {
    resolved = kvDocStore(kvSync);
    return resolved;
  }
  // Synchronous default: files. Cloud selection upgrades this on first use.
  resolved = fileDocStore();
  if (cloudRuntimeDetected()) {
    void (async () => {
      const kv = await kvBindingFromOpenNext();
      if (kv) resolved = kvDocStore(kv);
    })();
  }
  return resolved;
}

export function kvDocStore(kv: KVNamespaceLike): DocStore {
  return {
    ttlCacheMs: 20_000,
    async read(name) {
      try {
        return await kv.get(name, "text");
      } catch {
        return null;
      }
    },
    async write(name, body) {
      await kv.put(name, body);
    },
    async delete(name) {
      if (typeof kv.delete === "function") {
        await kv.delete(name);
      } else {
        await kv.put(name, "");
      }
    },
    async list(prefix) {
      try {
        const collected: string[] = [];
        let cursor: string | undefined;
        // Walk up to 5 cursor pages so >1,000 keys never silently truncate.
        for (let page = 0; page < 5; page++) {
          const res = await kv.list(cursor ? { prefix: `${prefix}`, cursor } : { prefix: `${prefix}` });
          for (const k of res.keys) {
            if (k.name.startsWith(prefix) && k.name.endsWith(".json")) {
              collected.push(k.name);
            }
          }
          if (res.list_complete !== false || !res.cursor) break;
          cursor = res.cursor;
        }
        return collected.sort().reverse();
      } catch {
        return [];
      }
    },
  };
}

/** Parse cache: per store instance → doc name → { token, at, value }. */
const docParseCache = new WeakMap<DocStore, Map<string, { token: string; at: number; value: unknown }>>();

/** Read + parse a JSON document, or null when absent/corrupt.
 *  Backed by a change-token-validated parse cache when the store supports
 *  stat (files) or a short-TTL isolate cache on KV — a 6MB archive parse per
 *  request was the site's biggest latency cost. `fresh: true` bypasses the
 *  cache for multi-writer hot ledgers (quota books, locks) where cross-process
 *  read-your-writes matters. */
export async function readDoc<T>(
  name: string,
  opts: { fresh?: boolean } = {},
): Promise<T | null> {
  const store = docStore();
  if (store.stat && !opts.fresh) {
    const token = await store.stat(name);
    if (token === null) return null;
    let cache = docParseCache.get(store);
    if (!cache) {
      cache = new Map();
      docParseCache.set(store, cache);
    }
    const hit = cache.get(name);
    if (hit && hit.token === token) return hit.value as T;
    const raw = await store.read(name);
    if (raw === null) return null;
    let value: T;
    try {
      value = JSON.parse(raw) as T;
    } catch {
      return null;
    }
    cache.set(name, { token, at: Date.now(), value });
    return value;
  }
  if (store.ttlCacheMs && !opts.fresh) {
    let cache = docParseCache.get(store);
    if (!cache) {
      cache = new Map();
      docParseCache.set(store, cache);
    }
    const hit = cache.get(name);
    if (hit && Date.now() - hit.at < store.ttlCacheMs) {
      return hit.value as T;
    }
    const raw = await store.read(name);
    if (raw === null) return null;
    let value: T;
    try {
      value = JSON.parse(raw) as T;
    } catch {
      return null;
    }
    cache.set(name, { token: "ttl", at: Date.now(), value });
    return value;
  }
  const raw = await store.read(name);
  if (raw === null) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

/** Serialize + persist a JSON document atomically (cache warmed in place). */
export async function writeDoc(
  name: string,
  value: unknown,
  opts?: { compact?: boolean },
): Promise<void> {
  const store = docStore();
  const serialized = opts?.compact
    ? JSON.stringify(value)
    : JSON.stringify(value, null, 2);
  await store.write(name, serialized);
  if (store.stat) {
    const token = await store.stat(name);
    const cache = docParseCache.get(store);
    if (token !== null && cache) cache.set(name, { token, at: Date.now(), value });
  } else if (store.ttlCacheMs) {
    let cache = docParseCache.get(store);
    if (!cache) {
      cache = new Map();
      docParseCache.set(store, cache);
    }
    cache.set(name, { token: "ttl", at: Date.now(), value });
  }
}

/** Delete a document if supported and invalidate any cached parse entry. */
export async function deleteDoc(name: string): Promise<void> {
  const store = docStore();
  if (store.delete) await store.delete(name);
  else await store.write(name, "");
  docParseCache.get(store)?.delete(name);
}

/** Read + parse + write back one document without ever touching the parse
 *  cache — the safe read-modify-write helper for multi-process hot ledgers. */
export async function updateDoc<T>(
  name: string,
  fallback: T,
  mutate: (value: T) => T | void | Promise<T | void>,
): Promise<T> {
  const store = docStore();
  const current =
    (await (async () => {
      const raw = await store.read(name);
      if (raw === null) return fallback;
      try {
        return JSON.parse(raw) as T;
      } catch {
        return fallback;
      }
    })()) ?? fallback;
  const mutated = await mutate(current);
  const next = (mutated ?? current) as T;
  await store.write(name, JSON.stringify(next, null, 2));
  docParseCache.get(store)?.delete(name);
  return next;
}

// ---------------------------------------------------------------------------
// Daily / weekly reports — migrated onto the adapter
// ---------------------------------------------------------------------------

export async function saveDailyReport(report: DailyReport): Promise<void> {
  await writeDoc(`daily-${report.date}.json`, report);
}

export async function saveWeeklyReport(report: WeeklyReport): Promise<void> {
  await writeDoc(`weekly-${report.weekStart}-${report.weekEnd}.json`, report);
}

export async function listDailyReports(): Promise<string[]> {
  return docStore().list("daily-");
}

export async function readDailyReport(date: string): Promise<DailyReport | null> {
  return readDoc<DailyReport>(`daily-${date}.json`);
}
