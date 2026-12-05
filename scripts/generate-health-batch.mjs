#!/usr/bin/env node
/**
 * Continuous 30-at-a-Time Health & Mind Atlas Batch Generator CLI.
 *
 * Usage:
 *   npm run health:batch -- --batch 2 --count 30 --dry-run
 *   npm run health:batch -- --batch 2 --count 30 --trigger-remote --token "$ADMIN_TOKEN"
 *
 * Reads the 800+ topic blueprint (`src/lib/health/topicBlueprint800.ts`) and shipped
 * flagship batches, prints the exact next 30 unshipped topics (with slug, sub-topic,
 * PubMed query, Wikimedia query, and hero filename), and optionally triggers the
 * sharded `/api/health-atlas/scan` endpoint in waves.
 */
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
function getArg(flag, fallback) {
  const idx = args.indexOf(flag);
  if (idx >= 0 && idx + 1 < args.length) return args[idx + 1];
  return fallback;
}
const hasFlag = (flag) => args.includes(flag);

const batchNum = Math.max(2, Number.parseInt(getArg("--batch", "2"), 10) || 2);
const count = Math.max(1, Math.min(30, Number.parseInt(getArg("--count", "30"), 10) || 30));
const dryRun = hasFlag("--dry-run") || !hasFlag("--trigger-remote");
const remoteBase = getArg("--url", "https://insights.navigatorslab.com").replace(/\/$/, "");
const adminToken = getArg("--token", process.env.ADMIN_TOKEN || "");

const root = process.cwd();
const batchesDir = path.join(root, "src", "lib", "health", "batches");
const shippedSlugs = new Set();

// Collect shipped slugs from static TS catalogs + JSON batches
for (const file of ["bodyEntriesA.ts", "bodyEntriesB.ts", "mindEntries.ts"]) {
  const full = path.join(root, "src", "lib", "health", "catalog", file);
  if (!fs.existsSync(full)) continue;
  const text = fs.readFileSync(full, "utf8");
  for (const m of text.matchAll(/slug:\s*"([a-z0-9-]+)"/g)) {
    shippedSlugs.add(m[1]);
  }
}
if (fs.existsSync(batchesDir)) {
  for (const f of fs.readdirSync(batchesDir)) {
    if (!f.endsWith(".json")) continue;
    const arr = JSON.parse(fs.readFileSync(path.join(batchesDir, f), "utf8"));
    if (Array.isArray(arr)) {
      for (const item of arr) {
        if (item?.slug) shippedSlugs.add(item.slug);
      }
    }
  }
}

// Parse all 800+ blueprint slugs from the 3 blueprint modules
const blueprintFiles = [
  "topicBlueprintBodyA.ts",
  "topicBlueprintBodyB.ts",
  "topicBlueprintMind.ts",
];
const allTopics = [];
const seenBlueprint = new Set();
for (const f of blueprintFiles) {
  const full = path.join(root, "src", "lib", "health", f);
  if (!fs.existsSync(full)) continue;
  const text = fs.readFileSync(full, "utf8");
  let currentSubTopic = "general";
  for (const line of text.split(/\r?\n/)) {
    const subMatch = line.match(/expandSeeds\("([a-z0-9-]+)"/);
    if (subMatch) currentSubTopic = subMatch[1];
    const seedMatch = line.match(/^\s*\["([a-z0-9-]+)",\s*"([^"]+)",\s*"([^"]+)"/);
    if (seedMatch) {
      const [, slug, title, wikimediaQuery] = seedMatch;
      if (!seenBlueprint.has(slug)) {
        seenBlueprint.add(slug);
        allTopics.push({ slug, title, wikimediaQuery, subTopic: currentSubTopic });
      }
    }
  }
}

function roundRobinBySubTopic(topics) {
  const buckets = new Map();
  const order = [];
  for (const t of topics) {
    const key = t.subTopic || "general";
    if (!buckets.has(key)) {
      buckets.set(key, []);
      order.push(key);
    }
    buckets.get(key).push(t);
  }
  const interleaved = [];
  let round = 0;
  while (true) {
    let added = false;
    for (const key of order) {
      const list = buckets.get(key);
      if (round < list.length) {
        interleaved.push(list[round]);
        added = true;
      }
    }
    if (!added) break;
    round += 1;
  }
  return interleaved;
}

const remaining = roundRobinBySubTopic(allTopics.filter((t) => !shippedSlugs.has(t.slug)));
const nextBatch = remaining.slice(0, count);

console.log(`Health & Mind Atlas 800+ Continuous Batch Planner`);
console.log(`- Blueprint catalog:  ${allTopics.length} unique topics`);
console.log(`- Shipped statically: ${shippedSlugs.size} dossiers`);
console.log(`- Remaining queue:    ${remaining.length} topics`);
console.log(`- Planned Batch #${String(batchNum).padStart(2, "0")}: ${nextBatch.length} topics\n`);

for (let i = 0; i < nextBatch.length; i++) {
  const t = nextBatch[i];
  console.log(
    `${String(i + 1).padStart(2, "0")}. [${t.subTopic}] ${t.slug}\n    Title: ${t.title}\n    Hero:  /health-atlas/heroes/hero-${t.slug}.jpg`,
  );
}

if (dryRun) {
  const manifestPath = path.join(batchesDir, `batch-${String(batchNum).padStart(2, "0")}.plan.json`);
  console.log(`\nDry run complete. Next batch manifest target: ${manifestPath}`);
  console.log(`Run with --trigger-remote --token <ADMIN_TOKEN> to trigger live sharded synthesis.`);
  process.exit(0);
}

if (!adminToken) {
  console.error("ERROR: --trigger-remote requires --token <ADMIN_TOKEN> or ADMIN_TOKEN env var.");
  process.exit(1);
}

console.log(`\nTriggering remote sharded synthesis (${count} topics in waves of 5) at ${remoteBase}...`);
let built = 0;
while (built < count) {
  const waveSize = Math.min(5, count - built);
  const res = await fetch(`${remoteBase}/api/health-atlas/scan`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Admin-Token": adminToken,
    },
    body: JSON.stringify({ synthesizeNextTopic: true, batchSize: waveSize }),
  });
  const body = await res.json();
  if (!res.ok) {
    console.error("Remote scan failed:", res.status, body);
    process.exit(1);
  }
  const added = body.synthesizedSlugs?.length ?? (body.synthesizedSlug ? 1 : 0);
  built += Math.max(1, added);
  console.log(`Wave complete: +${added} dossiers ->`, body.synthesizedSlugs ?? [body.synthesizedSlug]);
  if (added === 0) break;
}
console.log("Done.");
