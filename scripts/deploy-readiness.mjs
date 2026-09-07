#!/usr/bin/env node
/**
 * Deploy-readiness check (docs/CLOUDFLARE-DEPLOYMENT.md, pre-flight).
 *
 * Validates everything the Cloudflare move needs BEFORE you run the build:
 *   1. Admin token present and long enough (the admin gate arms with it).
 *   2. FreeLLMAPI reachable (local router, or the tunnel on cloud indicators).
 *   3. Data documents parse and are within size expectations (KV value cap).
 *   4. KV binding wiring present in the storage adapter (static check).
 *   5. Required store documents exist locally.
 *
 * Usage: node scripts/deploy-readiness.mjs [--json]
 * Exit code 0 = ready; 1 = blockers found. Run from the project root.
 */

import fs from "node:fs/promises";
import path from "node:path";

const json = process.argv.includes("--json");
const root = process.cwd();
const results = [];
let blockers = 0;

function check(name, ok, detail, blocking = true) {
  if (!ok && blocking) blockers += 1;
  results.push({ name, ok, detail, blocking });
  if (!json) {
    const mark = ok ? "✔" : blocking ? "✖" : "⚠";
    console.log(`${mark} ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

// 1. Environment secrets ----------------------------------------------------
const envPath = path.join(root, ".env.local");
let env = {};
try {
  for (const line of (await fs.readFile(envPath, "utf8")).split("\n")) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) env[m[1]] = m[2].trim();
  }
} catch {
  check("env file", false, ".env.local missing (create it from docs/PERSPECTIVES-SETUP.md)");
}

const adminToken = process.env.ADMIN_TOKEN || env.ADMIN_TOKEN;
check(
  "ADMIN_TOKEN",
  !!adminToken && adminToken.length >= 24,
  adminToken
    ? adminToken.length >= 24
      ? `present (${adminToken.length} chars)`
      : "too short — regenerate with crypto.randomBytes(24).toString('hex')"
    : "missing — the admin gate stays open without it",
);

const freellmKey = process.env.FREELLMAPI_API_KEY || env.FREELLMAPI_API_KEY;
check("FREELLMAPI_API_KEY", !!freellmKey, freellmKey ? "present" : "missing — provider chain will still try the keyless local router", false);

// 2. FreeLLMAPI reachability -------------------------------------------------
const cloudIndicated =
  !!(process.env.CLOUDFLARE || process.env.CF_PAGES) ||
  env.FREELLMAPI_CLOUD === "1";
const gatewayUrl =
  (process.env.FREELLMAPI_BASE_URL || env.FREELLMAPI_BASE_URL)?.replace(/\/+$/, "") ??
  (cloudIndicated ? "https://freellmapi.trueleast.com/v1" : "http://127.0.0.1:3001/v1");
try {
  const res = await fetch(`${gatewayUrl}/models`, {
    headers: freellmKey ? { Authorization: `Bearer ${freellmKey}` } : {},
    signal: AbortSignal.timeout(8_000),
  });
  check("FreeLLMAPI gateway", res.ok, `${gatewayUrl} → HTTP ${res.status}`);
} catch (err) {
  check("FreeLLMAPI gateway", false, `${gatewayUrl} unreachable (${err.cause?.code ?? err.message})`);
}

// 3. Data documents parse + KV size cap --------------------------------------
// Workers KV value cap is 25 MiB; warn well before it.
const KV_WARN = 20 * 1024 * 1024;
const KV_CAP = 25 * 1024 * 1024;
const DATA = path.join(root, ".data-insights");
const required = ["stories.json", "ideas.json", "inspiration.json"];
const optional = ["perspectives.json", "storyEdges.json", "youtubeQuota.json"];
for (const name of [...required, ...optional]) {
  try {
    const raw = await fs.readFile(path.join(DATA, name));
    const ok = !!JSON.parse(raw.toString());
    const mb = (raw.byteLength / 1024 / 1024).toFixed(1);
    if (raw.byteLength > KV_CAP) {
      check(`data: ${name}`, false, `${mb} MB exceeds the 25 MiB KV value cap — split or shard before deploy`);
    } else if (raw.byteLength > KV_WARN) {
      check(`data: ${name}`, ok, `${mb} MB — approaching the 25 MiB KV cap`, false);
    } else {
      check(`data: ${name}`, ok, `${mb} MB`);
    }
  } catch (err) {
    check(`data: ${name}`, false, err.code === "ENOENT" ? "missing" : "unparseable JSON");
  }
}

// 4. Storage adapter KV wiring (static check) --------------------------------
const storageSrc = await fs.readFile(path.join(root, "src/lib/storage.ts"), "utf8");
check(
  "KV wiring",
  storageSrc.includes("STORE_KV") && storageSrc.includes("getCloudflareContext"),
  "storage.ts resolves the STORE_KV binding on Cloudflare",
);
const openNextDep = await fs
  .readFile(path.join(root, "package.json"), "utf8")
  .then((t) => t.includes("@opennextjs/cloudflare"))
  .catch(() => false);
check("OpenNext dependency", openNextDep, openNextDep ? "@opennextjs/cloudflare installed" : "add @opennextjs/cloudflare + wrangler for the Workers build", false);

// 5. Portraits + img cache sanity --------------------------------------------
try {
  const portraits = (await fs.readdir(path.join(DATA, "portraits"))).filter((f) => f.endsWith(".jpg"));
  check("portraits", portraits.length > 0, `${portraits.length} painted`, false);
} catch {
  check("portraits", false, "none painted yet — run the admin backfill", false);
}

if (json) {
  console.log(JSON.stringify({ ready: blockers === 0, blockers, results }, null, 2));
} else {
  console.log(
    blockers === 0
      ? "\nReady for the Cloudflare move. See docs/CLOUDFLARE-DEPLOYMENT.md for the build steps."
      : `\n${blockers} blocker(s) — fix before deploying.`,
  );
}
process.exitCode = blockers === 0 ? 0 : 1;
