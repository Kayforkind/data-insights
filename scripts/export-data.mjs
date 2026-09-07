#!/usr/bin/env node
/**
 * npm run export — back up every data store into a timestamped snapshot.
 *
 * Copies .data-insights (stories, ideas, themes, reactions, raw ingestion
 * runs, saved reports) into backups/export-<timestamp>/ and writes a
 * manifest.json with record counts, so a snapshot can be restored or audited
 * without inspecting files by hand. Never deletes anything.
 */

import fs from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const srcDir = path.join(root, ".data-insights");
const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const destDir = path.join(root, "backups", `export-${stamp}`);

async function exists(p) {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

async function copyRecursive(src, dest, manifest, prefix = "") {
  const entries = await fs.readdir(src, { withFileTypes: true });
  await fs.mkdir(dest, { recursive: true });
  for (const entry of entries) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      await copyRecursive(s, d, manifest, rel);
    } else {
      await fs.copyFile(s, d);
      // Count records in JSON stores (best effort).
      let count = null;
      try {
        const parsed = JSON.parse(await fs.readFile(s, "utf8"));
        if (Array.isArray(parsed)) count = parsed.length;
        else if (parsed && typeof parsed === "object") {
          count =
            parsed.stories?.length ??
            Object.keys(parsed.stories ?? parsed.themes ?? parsed).length ??
            null;
        }
      } catch {
        // not JSON or unusual shape — leave count null
      }
      manifest.files.push({ path: rel, bytes: (await fs.stat(s)).size, records: count });
    }
  }
}

if (!(await exists(srcDir))) {
  console.error(`No data directory found at ${srcDir} — nothing to export.`);
  process.exit(1);
}

const manifest = { exportedAt: new Date().toISOString(), source: ".data-insights", files: [] };
await copyRecursive(srcDir, destDir, manifest);

const counts = Object.fromEntries(
  manifest.files
    .filter((f) => f.path.endsWith(".json"))
    .map((f) => [f.path.replace(/\.json$/, "").split("/").pop(), f.records])
    .filter(([, n]) => Number.isFinite(n)),
);
const summary = { ...manifest, recordCounts: counts };
await fs.writeFile(path.join(destDir, "manifest.json"), JSON.stringify(summary, null, 2), "utf8");

console.log(`Exported ${manifest.files.length} files → ${path.relative(root, destDir)}`);
for (const [name, n] of Object.entries(counts)) console.log(`  ${name}: ${n}`);
