import fs from "node:fs/promises";
import path from "node:path";

/**
 * Daily store backups. The whole product lives in `.data-insights/*.json`;
 * this snapshots every store document into `.data-insights/backups/` with a
 * YYYY-MM-DD stamp and prunes old snapshots beyond the retention window.
 *
 * Design notes:
 * - Same atomic-write convention as the stores themselves (tmp + rename).
 * - Pure helpers (snapshotName, prunePlan) are exported for tests; the IO
 *   wrapper is thin.
 * - Idempotent per day: re-running overwrites today's snapshot in place.
 */

export const RETAIN_SNAPSHOTS = 14;

export function snapshotName(date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Which snapshot files to delete, oldest first, to keep the newest `retain`. */
export function prunePlan(files: string[], retain = RETAIN_SNAPSHOTS): string[] {
  const sorted = [...files].sort(); // YYYY-MM-DD names sort chronologically
  return sorted.slice(0, Math.max(0, sorted.length - retain));
}

/** Copy a file atomically (write tmp, then rename over the destination). */
async function atomicCopy(src: string, dest: string): Promise<void> {
  const tmp = `${dest}.tmp`;
  await fs.copyFile(src, tmp);
  await fs.rename(tmp, dest);
}

export async function backupStores(options?: { now?: Date; dataDir?: string }): Promise<{
  dir: string;
  stamp: string;
  copied: string[];
  pruned: string[];
  skipped: string[];
}> {
  const dataDir = options?.dataDir ?? path.join(process.cwd(), ".data-insights");
  const backupDir = path.join(dataDir, "backups");
  const stamp = snapshotName(options?.now);
  const dayDir = path.join(backupDir, stamp);

  await fs.mkdir(dayDir, { recursive: true });

  const entries = await fs.readdir(dataDir, { withFileTypes: true });
  const copied: string[] = [];
  const skipped: string[] = [];

  for (const entry of entries) {
    // Top-level JSON store documents only — never the image caches, portraits,
    // raw captures, or the backups folder itself.
    if (!entry.isFile() || !entry.name.endsWith(".json")) continue;
    try {
      await atomicCopy(path.join(dataDir, entry.name), path.join(dayDir, entry.name));
      copied.push(entry.name);
    } catch {
      skipped.push(entry.name);
    }
  }

  // Prune old day directories beyond retention.
  const days = (await fs.readdir(backupDir, { withFileTypes: true }))
    .filter((d) => d.isDirectory() && /^\d{4}-\d{2}-\d{2}$/.test(d.name))
    .map((d) => d.name);
  const pruned: string[] = [];
  for (const old of prunePlan(days)) {
    if (old === stamp) continue; // never prune today
    await fs.rm(path.join(backupDir, old), { recursive: true, force: true });
    pruned.push(old);
  }

  return { dir: dayDir, stamp, copied, pruned, skipped };
}

/** Run only if today's snapshot does not exist yet (scheduler-friendly). */
export async function backupStoresDaily(options?: {
  now?: Date;
  dataDir?: string;
}): Promise<{ ran: boolean; result?: Awaited<ReturnType<typeof backupStores>> }> {
  const dataDir = options?.dataDir ?? path.join(process.cwd(), ".data-insights");
  const stamp = snapshotName(options?.now);
  try {
    await fs.access(path.join(dataDir, "backups", stamp));
    return { ran: false }; // today already backed up
  } catch {
    return { ran: true, result: await backupStores(options) };
  }
}
