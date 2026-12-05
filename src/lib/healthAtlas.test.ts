import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  FLAGSHIP_HEALTH_ENTRIES,
  UPCOMING_HEALTH_TOPICS,
  computeTruthScorecard,
  findHealthEntryBySlug,
  searchHealthDictionary,
} from "./health/catalog/registry";
import { HEALTH_SECTIONS, HEALTH_WINGS } from "./health/taxonomy";
import { isWorkersRuntime } from "./scheduler";

function assertValidPublicJpeg(publicRelativeUrl: string, label: string) {
  assert.ok(
    publicRelativeUrl.startsWith("/health-atlas/") || publicRelativeUrl.startsWith("/about/"),
    `${label} must live under /health-atlas/ or /about/`,
  );
  const diskPath = path.join(process.cwd(), "public", publicRelativeUrl.replace(/^\//, ""));
  assert.ok(fs.existsSync(diskPath), `${label} missing on disk at ${diskPath}`);
  const buf = fs.readFileSync(diskPath);
  assert.ok(buf.length > 20_000, `${label} unexpectedly small (${buf.length} bytes)`);
  assert.equal(buf[0], 0xff, `${label} missing JPEG SOI byte 0`);
  assert.equal(buf[1], 0xd8, `${label} missing JPEG SOI byte 1`);
  assert.equal(buf[buf.length - 2], 0xff, `${label} missing JPEG EOI byte -2`);
  assert.equal(buf[buf.length - 1], 0xd9, `${label} missing JPEG EOI byte -1`);
}

test("Health & Mind Atlas ships 9 complete flagship dossiers across all 8 sections and 2 wings", () => {
  assert.equal(HEALTH_WINGS.length, 2);
  assert.equal(HEALTH_SECTIONS.length, 8);
  assert.equal(FLAGSHIP_HEALTH_ENTRIES.length, 9);
  assert.ok(UPCOMING_HEALTH_TOPICS.length >= 35, "Expected deep queued expansion roadmap");
  assertValidPublicJpeg("/health-atlas/hub-body-mind-map.jpg", "Hub Concept B anatomical plate");
  assertValidPublicJpeg("/about/about-observatory-hero.jpg", "About page observatory hero");
  assertValidPublicJpeg("/about/about-synthesis-craft.jpg", "About page synthesis craft");

  const coveredSections = new Set(FLAGSHIP_HEALTH_ENTRIES.map((e) => e.sectionId));
  for (const sec of HEALTH_SECTIONS) {
    assert.ok(coveredSections.has(sec.id), `Missing flagship entry for section ${sec.id}`);
  }

  for (const entry of FLAGSHIP_HEALTH_ENTRIES) {
    assert.ok(entry.slug.length > 5);
    assert.ok(entry.consumerHeadline && entry.consumerHeadline.length >= 20, `${entry.slug} needs Concept 5 headline`);
    assert.ok(entry.heroScaleBadge && entry.heroScaleBadge.length >= 5, `${entry.slug} needs Concept 5 hero badge`);
    assert.ok(entry.heroImageUrl, `${entry.slug} needs bespoke Nano Banana heroImageUrl`);
    assert.ok(entry.heroImageAlt && entry.heroImageAlt.length >= 20, `${entry.slug} needs heroImageAlt`);
    assertValidPublicJpeg(entry.heroImageUrl, `${entry.slug} bespoke hero`);
    assert.ok(entry.actionStripTitle && entry.actionStripTitle.length >= 8, `${entry.slug} needs Concept 5 actionStripTitle`);
    assert.equal(entry.shortSteps?.length, 4, `${entry.slug} needs 4 Concept 5 shortSteps`);
    const sc = computeTruthScorecard(entry.viralAudit.claims);
    assert.equal(
      sc.supported + sc.overhyped + sc.mythsAndUnproven,
      entry.viralAudit.claims.length,
      `${entry.slug} truth scorecard must sum to total audited claims`,
    );
    assert.ok(entry.ourUnderstanding.length >= 3, `${entry.slug} needs >=3 synthesis paragraphs`);
    assert.ok(
      !/shorts audited|vlogs audited/i.test(entry.trendingBadge),
      `${entry.slug} trendingBadge must stay reader-focused without pipeline counts`,
    );
    for (const para of entry.ourUnderstanding) {
      assert.ok(
        !/Navigators Insights|audited YouTube/i.test(para),
        `${entry.slug} body copy must avoid self-referential pipeline phrasing`,
      );
    }
    assert.ok(entry.visualGallery.length >= 3, `${entry.slug} needs >=3 verified images`);
    for (const img of entry.visualGallery) {
      assert.ok(img.url.startsWith("https://"), `${entry.slug} visual url must be https`);
      assert.ok(!img.url.includes("utm_source"), `${entry.slug} visual url must not contain utm params`);
    }
    assert.ok(entry.viralAudit.claims.length >= 4, `${entry.slug} needs >=4 audited viral claims`);
    assert.ok(entry.viralAudit.sampledVideos.length >= 3, `${entry.slug} needs >=3 real sampled videos`);
    assert.equal(entry.likelihoodMatrix.bands.length, 3);
    assert.equal(entry.likelihoodMatrix.bands[0].tier, "more-likely");
    assert.equal(entry.likelihoodMatrix.bands[1].tier, "contextual");
    assert.equal(entry.likelihoodMatrix.bands[2].tier, "less-likely-urgent");
    assert.ok(entry.protocols.preventionAndRemediation.length >= 4);
    assert.ok(entry.protocols.whatToAvoid.length >= 3);
    assert.ok(entry.protocols.consultDoctorWhen.length >= 4);
    assert.ok(entry.references.length >= 4);
    for (const ref of entry.references) {
      assert.ok(ref.url.startsWith("https://"), `${entry.slug} reference must be https`);
    }
  }
});

test("searchHealthDictionary ranks Lone Star Tick, Cortisol Face, Confidence, Leadership & Burnout accurately", () => {
  const tickHits = searchHealthDictionary(FLAGSHIP_HEALTH_ENTRIES, "tick with white star on back hives after beef");
  assert.equal(tickHits[0]?.entry.slug, "lone-star-tick-alpha-gal-heartland-guide");

  const puffHits = searchHealthDictionary(FLAGSHIP_HEALTH_ENTRIES, "puffy morning face cortisol");
  assert.equal(puffHits[0]?.entry.slug, "cortisol-face-puffiness-stress-biomarkers");

  const confHits = searchHealthDictionary(FLAGSHIP_HEALTH_ENTRIES, "nervous in executive meetings public speaking");
  assert.equal(confHits[0]?.entry.slug, "high-stakes-confidence-executive-presence");

  const leadHits = searchHealthDictionary(FLAGSHIP_HEALTH_ENTRIES, "leadership role psychological safety scarf");
  assert.equal(leadHits[0]?.entry.slug, "leadership-under-pressure-scarf-decisions");

  const burnHits = searchHealthDictionary(FLAGSHIP_HEALTH_ENTRIES, "burnout exhausted after sleep allostatic");
  assert.equal(burnHits[0]?.entry.slug, "burnout-allostatic-load-nervous-system-recovery");

  const mindOnly = searchHealthDictionary(FLAGSHIP_HEALTH_ENTRIES, "", { wing: "mind" });
  assert.equal(mindOnly.length, 4);
  assert.ok(mindOnly.every((h) => h.entry.wing === "mind"));
});

test("findHealthEntryBySlug resolves flagship entries case-insensitively", () => {
  const entry = findHealthEntryBySlug("LONE-STAR-TICK-ALPHA-GAL-HEARTLAND-GUIDE");
  assert.ok(entry);
  assert.equal(entry.sectionId, "infectious-vectors");
});

test("isWorkersRuntime reports false in standard Node test runtime", () => {
  assert.equal(isWorkersRuntime(), false);
});
