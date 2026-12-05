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
import {
  HEALTH_SECTIONS,
  HEALTH_SUBTOPICS,
  HEALTH_WINGS,
} from "./health/taxonomy";
import {
  MASTER_HEALTH_TOPIC_BLUEPRINTS,
  getMasterBlueprintCountsBySubTopic,
} from "./health/topicBlueprint800";
import {
  addHealthComment,
  readHealthComments,
  visibleHealthComments,
} from "./health/comments";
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

test("Health & Mind Atlas ships 339 complete flagship dossiers (9 original + Batches #1–#11) across all 8 sections and 16 sub-topics", () => {
  assert.equal(HEALTH_WINGS.length, 2);
  assert.equal(HEALTH_SECTIONS.length, 8);
  assert.equal(HEALTH_SUBTOPICS.length, 16);
  assert.equal(FLAGSHIP_HEALTH_ENTRIES.length, 339);
  assertValidPublicJpeg("/health-atlas/hub-body-mind-map.jpg", "Hub Concept B anatomical plate");
  assertValidPublicJpeg("/about/about-observatory-hero.jpg", "About page observatory hero");
  assertValidPublicJpeg("/about/about-synthesis-craft.jpg", "About page synthesis craft");

  const seenSlugs = new Set<string>();
  const coveredSections = new Set(FLAGSHIP_HEALTH_ENTRIES.map((e) => e.sectionId));
  for (const sec of HEALTH_SECTIONS) {
    assert.ok(coveredSections.has(sec.id), `Missing flagship entry for section ${sec.id}`);
  }

  for (const entry of FLAGSHIP_HEALTH_ENTRIES) {
    assert.ok(entry.slug.length > 5);
    assert.ok(!seenSlugs.has(entry.slug), `Duplicate flagship slug ${entry.slug}`);
    seenSlugs.add(entry.slug);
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
    assert.ok(sc.supported >= 1, `${entry.slug} needs >=1 Supported claim for balanced guidance`);
    assert.ok(
      sc.overhyped + sc.mythsAndUnproven >= 2,
      `${entry.slug} needs >=2 Myth/Overhyped critiques`,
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

test("Master 800+ Health & Mind Topic Blueprint contains >= 800 unique slugs covering all 16 sub-topics", () => {
  assert.ok(
    MASTER_HEALTH_TOPIC_BLUEPRINTS.length >= 800,
    `Expected >= 800 unique blueprint topics, got ${MASTER_HEALTH_TOPIC_BLUEPRINTS.length}`,
  );
  assert.ok(
    UPCOMING_HEALTH_TOPICS.length >= 490,
    `Expected >= 490 remaining queued topics after Batch #11, got ${UPCOMING_HEALTH_TOPICS.length}`,
  );

  // Verify round-robin interleaving across all 16 sub-topics for balanced future batches
  const firstSliceSubTopics = new Set(UPCOMING_HEALTH_TOPICS.slice(0, 16).map((t) => t.subTopic));
  assert.equal(
    firstSliceSubTopics.size,
    16,
    `Expected upcoming queue to cover all 16 sub-topics in first 16 entries, got ${firstSliceSubTopics.size}`,
  );

  const uniqueSlugs = new Set(MASTER_HEALTH_TOPIC_BLUEPRINTS.map((t) => t.slug));
  assert.equal(uniqueSlugs.size, MASTER_HEALTH_TOPIC_BLUEPRINTS.length, "All blueprint slugs must be unique");

  const counts = getMasterBlueprintCountsBySubTopic();
  for (const st of HEALTH_SUBTOPICS) {
    assert.ok(
      (counts[st.id] ?? 0) >= 40,
      `Sub-topic ${st.id} expected >= 40 blueprint topics, got ${counts[st.id] ?? 0}`,
    );
  }
});

test("searchHealthDictionary ranks original, Batch #1, Batch #2, and Batch #3 entries and filters by subTopic cleanly", () => {
  const tickHits = searchHealthDictionary(FLAGSHIP_HEALTH_ENTRIES, "tick with white star on back hives after beef");
  assert.equal(tickHits[0]?.entry.slug, "lone-star-tick-alpha-gal-heartland-guide");

  const hairHits = searchHealthDictionary(FLAGSHIP_HEALTH_ENTRIES, "rosemary oil vs minoxidil hair loss");
  assert.equal(hairHits[0]?.entry.slug, "rosemary-oil-vs-minoxidil-hair-regrowth-guide");

  const teethHits = searchHealthDictionary(FLAGSHIP_HEALTH_ENTRIES, "hydroxyapatite vs fluoride toothpaste");
  assert.equal(teethHits[0]?.entry.slug, "hydroxyapatite-vs-fluoride-toothpaste-remineralization");

  const imposterHits = searchHealthDictionary(FLAGSHIP_HEALTH_ENTRIES, "imposter syndrome promotion feel like fraud");
  assert.equal(imposterHits[0]?.entry.slug, "imposter-syndrome-new-role-promotion-evidence-guide");

  const apobHits = searchHealthDictionary(FLAGSHIP_HEALTH_ENTRIES, "apob vs ldl cholesterol heart attack risk");
  assert.equal(apobHits[0]?.entry.slug, "apob-vs-ldl-cholesterol-heart-risk-explained");

  const pfasHits = searchHealthDictionary(FLAGSHIP_HEALTH_ENTRIES, "pfas forever chemicals reverse osmosis water filter nonstick");
  assert.equal(pfasHits[0]?.entry.slug, "pfas-forever-chemicals-water-filters-nonstick");

  const salaryHits = searchHealthDictionary(FLAGSHIP_HEALTH_ENTRIES, "salary negotiation anchoring counteroffer");
  assert.equal(salaryHits[0]?.entry.slug, "salary-negotiation-anchoring-evidence-guide");

  const finasterideHits = searchHealthDictionary(FLAGSHIP_HEALTH_ENTRIES, "topical finasteride vs oral dht side effects");
  assert.equal(finasterideHits[0]?.entry.slug, "finasteride-topical-vs-oral-side-effects-evidence");

  const kiwiHits = searchHealthDictionary(FLAGSHIP_HEALTH_ENTRIES, "2 green kiwis constipation psyllium senna tea");
  assert.equal(kiwiHits[0]?.entry.slug, "ibs-constipation-kiwi-psyllium-vs-senna-laxatives");

  const habitHits = searchHealthDictionary(FLAGSHIP_HEALTH_ENTRIES, "21 days habit myth 66 days lally ucl study");
  assert.equal(habitHits[0]?.entry.slug, "habit-formation-66-days-not-21-lally-study");

  const saunaHits = searchHealthDictionary(FLAGSHIP_HEALTH_ENTRIES, "sauna longevity heat shock cardiovascular");
  assert.equal(saunaHits[0]?.entry.slug, "sauna-longevity-heat-shock-cardiovascular-audit");

  const shinglesHits = searchHealthDictionary(FLAGSHIP_HEALTH_ENTRIES, "shingles early tingling rash 72 hour antiviral");
  assert.equal(shinglesHits[0]?.entry.slug, "shingles-early-tingling-rash-72-hour-antiviral");

  const radonHits = searchHealthDictionary(FLAGSHIP_HEALTH_ENTRIES, "radon gas basement lung cancer testing");
  assert.equal(radonHits[0]?.entry.slug, "radon-gas-basement-lung-cancer-testing-guide");

  const melasmaHits = searchHealthDictionary(FLAGSHIP_HEALTH_ENTRIES, "melasma heat visible light tinted iron oxide spf");
  assert.equal(melasmaHits[0]?.entry.slug, "melasma-heat-visible-light-tinted-iron-oxide-spf");

  const netiHits = searchHealthDictionary(FLAGSHIP_HEALTH_ENTRIES, "sinus pressure neti pot distilled water safety");
  assert.equal(netiHits[0]?.entry.slug, "sinus-pressure-neti-pot-distilled-water-safety");

  const hibiscusHits = searchHealthDictionary(FLAGSHIP_HEALTH_ENTRIES, "hibiscus tea systolic blood pressure clinical trials");
  assert.equal(hibiscusHits[0]?.entry.slug, "hibiscus-tea-systolic-blood-pressure-trials");

  const shilajitHits = searchHealthDictionary(FLAGSHIP_HEALTH_ENTRIES, "shilajit resin testosterone heavy metals lead");
  assert.equal(shilajitHits[0]?.entry.slug, "shilajit-resin-testosterone-heavy-metals-audit");

  const lpaHits = searchHealthDictionary(FLAGSHIP_HEALTH_ENTRIES, "high lipoprotein a genetic cholesterol action plan");
  assert.equal(lpaHits[0]?.entry.slug, "high-lpa-genetic-cholesterol-action-plan");

  const hairSubOnly = searchHealthDictionary(FLAGSHIP_HEALTH_ENTRIES, "", { subTopic: "hair-scalp" });
  assert.equal(hairSubOnly.length, 22);

  const teethSubOnly = searchHealthDictionary(FLAGSHIP_HEALTH_ENTRIES, "", { subTopic: "teeth-oral" });
  assert.equal(teethSubOnly.length, 23);

  const mindOnly = searchHealthDictionary(FLAGSHIP_HEALTH_ENTRIES, "", { wing: "mind" });
  assert.equal(mindOnly.length, 85);
  assert.ok(mindOnly.every((h) => h.entry.wing === "mind"));
});

test("Health Atlas per-slug comments store persists and filters comments cleanly", async () => {
  const testSlug = `test-health-guide-${Date.now()}`;
  const added = await addHealthComment({
    slug: testSlug,
    author: "Test Reader",
    perspectiveTag: "What Worked for Me",
    text: "Spitting without rinsing after 10% hydroxyapatite paste eased my sensitivity in two weeks.",
    status: "approved",
  });
  assert.equal(added.slug, testSlug);
  assert.equal(added.perspectiveTag, "What Worked for Me");

  const loaded = await readHealthComments(testSlug);
  const visible = visibleHealthComments(loaded);
  assert.equal(visible.length, 1);
  assert.equal(visible[0]?.author, "Test Reader");

  // Clean up scratch test JSON in data/store
  const storeFile = path.join(process.cwd(), "data", "store", `health-comments--${testSlug}.json`);
  if (fs.existsSync(storeFile)) fs.unlinkSync(storeFile);
});

test("findHealthEntryBySlug resolves original & Batch #1 entries case-insensitively", () => {
  const entry = findHealthEntryBySlug("LONE-STAR-TICK-ALPHA-GAL-HEARTLAND-GUIDE");
  assert.ok(entry);
  assert.equal(entry.sectionId, "infectious-vectors");

  const b1 = findHealthEntryBySlug("HYDROXYAPATITE-VS-FLUORIDE-TOOTHPASTE-REMINERALIZATION");
  assert.ok(b1);
  assert.equal(b1.subTopic, "teeth-oral");
});

test("isWorkersRuntime reports false in standard Node test runtime", () => {
  assert.equal(isWorkersRuntime(), false);
});
