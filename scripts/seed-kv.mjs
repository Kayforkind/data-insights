#!/usr/bin/env node
/**
 * Seed the Cloudflare KV store from the local .data-insights/ directory.
 *
 * The KV doc store (src/lib/storage.ts) uses the document filename as the KV
 * key ("stories.json" etc.), so seeding is a straight file→key upload of every
 * top-level JSON store. Daily/weekly reports ride along — the history rooms
 * need them.
 *
 * Usage:
 *   node scripts/seed-kv.mjs [--dry]
 *
 * Env:
 *   CLOUDFLARE_API_TOKEN   token with Workers KV Storage:Edit
 *   CLOUDFLARE_ACCOUNT_ID  the account that owns the namespace
 *   KV_NAMESPACE_ID        defaults to the STORE_KV id in wrangler.jsonc
 */
import fs from "node:fs/promises";
import path from "node:path";

const dry = process.argv.includes("--dry");
const root = path.resolve(process.cwd(), ".data-insights");

const token = process.env.CLOUDFLARE_API_TOKEN;
const account = process.env.CLOUDFLARE_ACCOUNT_ID;

// Namespace id from wrangler.jsonc (STORE_KV binding).
let namespaceId = process.env.KV_NAMESPACE_ID;
if (!namespaceId) {
  const wrangler = await fs.readFile(path.resolve("wrangler.jsonc"), "utf8");
  const m = wrangler.match(/"binding":\s*"STORE_KV"[\s\S]*?"id":\s*"([^"]+)"/);
  namespaceId = m?.[1];
}
if (!token || !account || !namespaceId) {
  console.error("Missing CLOUDFLARE_API_TOKEN / CLOUDFLARE_ACCOUNT_ID / KV namespace id.");
  process.exit(1);
}

const api = `https://api.cloudflare.com/client/v4/accounts/${account}/storage/kv/namespaces/${namespaceId}`;
const headers = { Authorization: `Bearer ${token}` };

async function put(key, body) {
  const res = await fetch(`${api}/values/${encodeURIComponent(key)}`, {
    method: "PUT",
    headers,
    body,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.success === false) {
    throw new Error(`${key}: ${json.errors?.[0]?.message ?? res.status}`);
  }
}

const entries = await fs.readdir(root, { withFileTypes: true });
const files = entries
  .filter((e) => e.isFile() && e.name.endsWith(".json"))
  .map((e) => e.name)
  .sort();

if (files.length === 0) {
  console.log("No JSON stores found in .data-insights/ — nothing to seed.");
  process.exit(0);
}

let ok = 0;
const failures = [];
for (const name of files) {
  const stat = await fs.stat(path.join(root, name));
  if (dry) {
    console.log(`[dry] ${name} (${(stat.size / 1024).toFixed(0)} KB)`);
    ok++;
    continue;
  }
  try {
    const body = await fs.readFile(path.join(root, name), "utf8");
    if (stat.size > 25 * 1024 * 1024) {
      failures.push(`${name}: ${(stat.size / 1048576).toFixed(1)} MB exceeds the 25 MiB KV value cap`);
      continue;
    }
    await put(name, body);
    ok++;
    console.log(`✓ ${name} (${(stat.size / 1024).toFixed(0)} KB)`);
  } catch (err) {
    failures.push(`${name}: ${err.message}`);
  }
}

console.log(`\nSeeded ${ok}/${files.length} documents${dry ? " (dry run)" : ""}.`);
if (failures.length) {
  console.error("Failures:\n" + failures.map((f) => `  - ${f}`).join("\n"));
  process.exit(1);
}

if (!dry) {
  // Verify: read one known doc back and list a few keys.
  const listRes = await fetch(`${api}/keys?limit=10`, { headers });
  const listJson = await listRes.json().catch(() => ({}));
  const names = (listJson.result ?? []).map((k) => k.name);
  console.log(`\nVerify — first keys in KV: ${names.slice(0, 6).join(", ")}`);
}
