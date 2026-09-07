#!/usr/bin/env node
/**
 * npm run avatars — generate editorial portrait images for every contributor.
 *
 * Uses Pollinations.ai (free, no key) with a consistent painted-editorial
 * style, deterministic seeds (contributor.avatarSeed) and per-persona visual
 * descriptions. Outputs public/avatars/{id}.jpg (512×512), which the site
 * serves with the local SVG art as an automatic fallback.
 *
 * To use Grok Imagine / Google Flow instead: generate images yourself and
 * save them as public/avatars/{id}.jpg with the same filenames — the site
 * picks them up with zero code changes.
 */

import fs from "node:fs/promises";
import path from "node:path";

const OUT_DIR = path.join(process.cwd(), "public", "avatars");
const SIZE = 512;
const CONCURRENCY = 1; // Pollinations rate-limits parallel bursts — go slow
const RETRIES = 3;
const START_DELAY_MS = 2_500;

const COLOR_NAMES = {
  "#c99b45": "warm amber", "#8b5cf6": "soft violet", "#6366f1": "indigo",
  "#f97316": "burnt orange", "#3b82f6": "deep blue", "#ef4444": "crimson",
  "#eab308": "ochre yellow", "#d69e2e": "gold", "#22c55e": "green",
  "#f43f5e": "rose", "#e11d48": "dark red", "#14b8a6": "teal",
  "#4ade80": "mint", "#60a5fa": "sky blue", "#ec4899": "pink",
  "#22d3ee": "cyan", "#94a3b8": "slate gray",
};

/** Per-persona visual description (tasteful, varied, never a real person). */
const LOOKS = {
  "mara-signal": "a focused female editor with shoulder-length dark hair and thin round glasses",
  "niko-vector": "a male AI analyst with short black hair and light stubble",
  "ada-commit": "a female software engineer with a ponytail and rectangular glasses",
  "jo-kinetic": "a maker with short curly hair and a confident grin",
  "rex-respawn": "a male gaming editor with messy hair with a blue streak",
  "sable-zero": "a female security lead with a shaved-side haircut",
  "mina-block": "a female protocol researcher with braided hair",
  "leo-runway": "a male finance editor with neatly slicked hair",
  "pippa-launch": "a female product scout with a bouncy chin-length bob",
  "yuki-interface": "a female design critic with a sleek bob and bangs",
  "august-civic": "a male policy editor with gray-flecked hair",
  "ruth-federal": "a female correspondent with natural curly hair",
  "cal-county": "a male local reporter wearing a baseball cap",
  "noor-border": "a female global editor wearing a headscarf",
  "dr-elm": "a female science editor with round glasses",
  "sol-greene": "a male climate scout with a neat beard",
  "orion-vale": "a female space engineer with space buns",
  "theo-lab": "a male research editor with tousled hair",
  "ivy-misc": "a female editor with a pixie cut",
};

/** Contributor metadata mirrored from src/lib/contributors.ts. */
const PEOPLE = [
  { id: "mara-signal", accent: "#c99b45", seed: 11 },
  { id: "niko-vector", accent: "#8b5cf6", seed: 23 },
  { id: "ada-commit", accent: "#6366f1", seed: 31 },
  { id: "jo-kinetic", accent: "#f97316", seed: 47 },
  { id: "rex-respawn", accent: "#3b82f6", seed: 59 },
  { id: "sable-zero", accent: "#ef4444", seed: 67 },
  { id: "mina-block", accent: "#eab308", seed: 73 },
  { id: "leo-runway", accent: "#d69e2e", seed: 83 },
  { id: "pippa-launch", accent: "#22c55e", seed: 97 },
  { id: "yuki-interface", accent: "#f43f5e", seed: 101 },
  { id: "august-civic", accent: "#e11d48", seed: 109 },
  { id: "ruth-federal", accent: "#14b8a6", seed: 127 },
  { id: "cal-county", accent: "#4ade80", seed: 131 },
  { id: "noor-border", accent: "#60a5fa", seed: 149 },
  { id: "dr-elm", accent: "#ec4899", seed: 157 },
  { id: "sol-greene", accent: "#14b8a6", seed: 163 },
  { id: "orion-vale", accent: "#22d3ee", seed: 179 },
  { id: "theo-lab", accent: "#94a3b8", seed: 191 },
  { id: "ivy-misc", accent: "#94a3b8", seed: 211 },
];

function promptFor(person) {
  const look = LOOKS[person.id] ?? "an editorial professional";
  const bg = COLOR_NAMES[person.accent.toLowerCase()] ?? "neutral gray";
  return [
    `editorial painted portrait of ${look}, head and shoulders,`,
    `soft studio lighting, flat ${bg} background, subtle confident expression,`,
    "high detail, painterly brushwork, no text, no watermark, no logo",
  ].join(" ");
}

async function generateOne(person) {
  const url =
    `https://image.pollinations.ai/prompt/${encodeURIComponent(promptFor(person))}` +
    `?width=${SIZE}&height=${SIZE}&seed=${person.seed}&nologo=true&model=flux`;
  for (let attempt = 0; attempt <= RETRIES; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(120_000) });
      if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 5_000) throw new Error("tiny/empty image");
      await fs.writeFile(path.join(OUT_DIR, `${person.id}.jpg`), buf);
      return { id: person.id, bytes: buf.length, attempt: attempt + 1 };
    } catch (err) {
      if (attempt === RETRIES) return { id: person.id, error: String(err.message ?? err) };
      // 429 (rate limit) needs a long, growing pause; other errors a short one.
      const is429 = String(err?.message ?? "").includes("429");
      await new Promise((r) => setTimeout(r, is429 ? 15_000 * (attempt + 1) : 4_000 * (attempt + 1)));
    }
  }
  return { id: person.id, error: "unreachable" };
}

async function run() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  const results = [];
  let cursor = 0;
  async function worker() {
    while (cursor < PEOPLE.length) {
      const person = PEOPLE[cursor++];
      // Skip already-generated images so reruns only fetch the missing ones.
      try {
        const existing = await fs.stat(path.join(OUT_DIR, `${person.id}.jpg`));
        if (existing.size >= 5_000) {
          results.push({ id: person.id, bytes: existing.size, attempt: 0, cached: true });
          console.log(`  ✓ ${person.id}: cached (${(existing.size / 1024).toFixed(0)} KB)`);
          continue;
        }
      } catch {
        // missing — generate
      }
      results.push(await generateOne(person));
      const r = results[results.length - 1];
      console.log(
        r.error
          ? `  ✖ ${r.id}: ${r.error}`
          : `  ✓ ${r.id}: ${(r.bytes / 1024).toFixed(0)} KB (attempt ${r.attempt})`,
      );
      await new Promise((r) => setTimeout(r, START_DELAY_MS));
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  const ok = results.filter((r) => !r.error);
  const bad = results.filter((r) => r.error);
  console.log(`\nDone: ${ok.length}/${PEOPLE.length} generated → ${path.relative(process.cwd(), OUT_DIR)}`);
  if (bad.length) console.log(`Failed: ${bad.map((b) => b.id).join(", ")} — rerun to retry.`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});