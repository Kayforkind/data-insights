import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CATEGORY_CONCEPTS,
  candidateRelevant,
  storyVisualConcept,
  titleKeywordPhrase,
  visualSearchPlan,
} from "./storyImageConcepts";
import type { NewsCategory, ReportEvent } from "./types";

function story(overrides: Partial<ReportEvent> = {}): ReportEvent {
  return {
    id: "test-1",
    source: "hackernews",
    title: "A routine product announcement",
    url: "https://example.com/story",
    publishedAt: Date.now(),
    who: "Industry participant",
    what: "",
    when: "",
    where: "",
    why: "",
    how: "",
    summary: "",
    contentBasis: "title-only",
    impacts: [],
    signals: [],
    ideasWorthExploring: [],
    whatToWatch: [],
    topics: [],
    categories: ["Other"],
    ...overrides,
  };
}

test("storyVisualConcept: a pharma trial is a biotech concept, not a generic one", () => {
  const s = story({
    title: "Krazati withdrawal completed; Wegovy trial meets endpoint for obesity",
    categories: ["Biotech & Health"],
  });
  assert.equal(storyVisualConcept(s).id, "biotech");
});

test("storyVisualConcept: chip vocabulary wins over the code vocabulary it shares a desk with", () => {
  const s = story({
    title: "Copperhead – Hardware as Fast as Software runs on a new silicon die",
    categories: ["Software & Dev"],
  });
  assert.equal(storyVisualConcept(s).id, "hardware");
});

test("storyVisualConcept: an unmatched story inherits its desk's concept", () => {
  const s = story({
    title: "Paramount Caught Using an 'Astroturf' Group to Drum Up Support",
    categories: ["Consumer Tech"],
  });
  assert.equal(storyVisualConcept(s).id, "consumer");
});

test("storyVisualConcept: every desk has a concept, and Other falls back to the catch-all", () => {
  for (const [desk, concept] of Object.entries(CATEGORY_CONCEPTS)) {
    assert.ok(concept.phrases.length > 0, `${desk} has no picture ideas`);
  }
  const s = story({ title: "A story with no desk at all", categories: [] });
  assert.equal(storyVisualConcept(s).id, "generic");
});

test("storyVisualConcept: our own 'From Hacker News' blurb must not decide the concept", () => {
  // Regression: `summary` names the wire, and its word "hacker" once made every
  // Hacker News story a security story — printers illustrated with malware.
  const s = story({
    title: "Animation in Bevy: The Big Picture",
    source: "hackernews",
    categories: ["Software & Dev"],
    summary: "Our take: Developer Tools — technology. From Hacker News. Headline only; not an article body.",
  });
  assert.equal(storyVisualConcept(s).id, "software");
});

test("visualSearchPlan: concept ideas lead, the headline is the last shot, no duplicates", () => {
  const s = story({
    title: "Moonwalk raises $70M to test siRNA treatment for obesity",
    categories: ["Biotech & Health"],
  });
  const plan = visualSearchPlan(s);
  assert.equal(plan.concept, "biotech");
  assert.equal(plan.phrases[0], "Pharmaceutical industry");
  assert.equal(new Set(plan.phrases).size, plan.phrases.length, "phrases must be unique");
  assert.ok(plan.allow.includes("pharma"));
  // The generated phrase list is capped, so a pass never fans out unboundedly.
  assert.ok(plan.phrases.length <= 6);
});

test("titleKeywordPhrase: stopwords and short words are stripped", () => {
  const phrase = titleKeywordPhrase({ title: "Why the new AI model is a big deal for us" });
  assert.ok(!/\b(why|the|new|for|us)\b/i.test(phrase));
  assert.ok(phrase.includes("model"));
  assert.equal(titleKeywordPhrase({ title: "Go" }), "");
});

test("candidateRelevant: rejects pop-culture namesakes that a broad search surfaces", () => {
  // Searching "laboratory" genuinely returns both of these.
  assert.equal(
    candidateRelevant(
      { title: "Dexter's Laboratory", description: "American animated television series" },
      ["labor", "pharma", "medic"],
    ),
    false,
  );
  assert.equal(
    candidateRelevant(
      { title: "HAL Laboratory", description: "Japanese video game developer" },
      ["labor", "software"],
    ),
    false,
  );
});

test("candidateRelevant: keeps real subjects, and accepts anything when no allow list is set", () => {
  assert.equal(
    candidateRelevant(
      { title: "Laboratory glassware", description: "Equipment usually made of glass used in scientific work" },
      ["labor", "pharma", "medic"],
    ),
    true,
  );
  // Off-topic for this concept: no allow token appears in title or description.
  assert.equal(candidateRelevant({ title: "Teva Pharmaceuticals", description: "" }, ["energy", "solar"]), false);
  // The catch-all desk takes what it can get, but still refuses pop culture.
  assert.equal(candidateRelevant({ title: "Data center", description: "Facility used to house computer systems" }, []), true);
  assert.equal(candidateRelevant({ title: "Chrome", description: "1992 American rock band" }, []), false);
});

test("CATEGORY_CONCEPTS: newsroom desks map to concepts with plausible ideas", () => {
  const covered: NewsCategory[] = [
    "AI", "Software & Dev", "Robotics & Makers", "Gaming", "Cybersecurity",
    "Web3 & Crypto", "Business & Finance", "Startups & Products", "Consumer Tech",
    "Politics", "US Domestic", "State Domestic", "International",
    "Biotech & Health", "Climate & Energy", "Space", "Research", "Other", "Top News",
  ];
  for (const desk of covered) {
    assert.ok(CATEGORY_CONCEPTS[desk], `${desk} has no concept`);
  }
});
