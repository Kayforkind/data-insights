import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyCategories, primaryCategory, topNews, NEWS_CATEGORIES } from "./categories";
import { SOURCE_ASSESSMENTS } from "./sourceAssessments";
import { SOURCES } from "./types";
import type { SourceId } from "./types";

test("specific sections win over broad ones", () => {
  assert.equal(primaryCategory(classifyCategories("Nintendo Switch 2 review: handheld gaming gets serious")), "Gaming");
  assert.equal(primaryCategory(classifyCategories("New ransomware campaign targets hospitals worldwide")), "Cybersecurity");
  assert.equal(primaryCategory(classifyCategories("FDA approves CRISPR therapy for sickle cell disease")), "Biotech & Health");
  assert.equal(primaryCategory(classifyCategories("Solar and battery prices keep falling across the grid")), "Climate & Energy");
  assert.equal(primaryCategory(classifyCategories("NASA delays the Artemis moon rocket launch again")), "Space");
  assert.equal(primaryCategory(classifyCategories("Boston Dynamics humanoid robot learns backflips")), "Robotics & Makers");
  assert.equal(primaryCategory(classifyCategories("Bitcoin ETF inflows hit a record as stablecoins grow")), "Web3 & Crypto");
});

test("AI outranks geo and politics for AI stories", () => {
  const cats = classifyCategories("OpenAI releases a new model for US government agencies");
  assert.equal(cats[0], "AI");
});

test("politics lexicon classifies legislative coverage", () => {
  const cats = classifyCategories("Congress passes new legislation after the election");
  assert.equal(cats[0], "Politics");
});

test("state-level government lands in State Domestic before Politics", () => {
  const cats = classifyCategories("The governor signed a state law passed by the state legislature");
  assert.equal(cats[0], "State Domestic");
});

test("business and startup coverage classifies to Business & Finance", () => {
  assert.equal(primaryCategory(classifyCategories("A startup raises a Series A from investors")), "Business & Finance");
});

test("launch lexicon classifies to Startups & Products", () => {
  assert.equal(primaryCategory(classifyCategories("Show HN: I built a tool for tracking launches")), "Startups & Products");
});

test("zero-signal Product Hunt items default to Startups & Products", () => {
  assert.deepEqual(classifyCategories("Pluto", undefined, "producthunt"), ["Startups & Products"]);
});

test("zero-signal GitHub defaults to Software & Dev, HN does not", () => {
  assert.deepEqual(classifyCategories("some-repo", undefined, "github"), ["Software & Dev"]);
  // Hacker News is general interest with a technical readership, not a
  // developer feed — defaulting it to Developer Tools filed unrelated stories
  // on the wrong desk every hour.
  assert.deepEqual(classifyCategories("Xylophone quarterly results", undefined, "hackernews"), ["Other"]);
});

test("consumer product content is kept out of the founder desks", () => {
  // The audit's exact examples: a Galaxy phone with "Galaxy AI" in the AI rail,
  // a Windows tips post in Software & Dev.
  assert.deepEqual(
    classifyCategories("Samsung Galaxy S24 review: Galaxy AI grows up"),
    ["Consumer Tech"],
  );
  assert.deepEqual(
    classifyCategories("How to use the Windows Media Creation Tool"),
    ["Consumer Tech"],
  );
  // …while a specific desk the story genuinely belongs to survives the gate,
  // and a how-to that carries real news keeps its news desk.
  assert.equal(
    primaryCategory(classifyCategories("Nintendo Switch 2 review: handheld gaming gets serious")),
    "Gaming",
  );
  assert.equal(
    primaryCategory(classifyCategories("How to patch the OpenSSH RCE in your fleet")),
    "Cybersecurity",
  );
});

test("zero-signal Verge items default to Consumer Tech", () => {
  assert.deepEqual(classifyCategories("Xylophone quarterly results", undefined, "verge"), ["Consumer Tech"]);
});

test("zero-signal Reddit stays Other when the headline has no desk signal", () => {
  assert.deepEqual(classifyCategories("Xylophone quarterly results", undefined, "reddit"), ["Other"]);
});

test("HN builder and court headlines land on a real desk", () => {
  assert.equal(primaryCategory(classifyCategories("TurboKV: Insanely fast Rust key-value store", undefined, "hackernews")), "Software & Dev");
  assert.equal(primaryCategory(classifyCategories("GLM-5.3 is now open-weight", undefined, "hackernews")), "AI");
  assert.equal(primaryCategory(classifyCategories("Htmx 4.0", undefined, "hackernews")), "Software & Dev");
  assert.equal(primaryCategory(classifyCategories("9th Circuit sides with states in Kalshi gambling fight", undefined, "hackernews")), "US Domestic");
  assert.notEqual(primaryCategory(classifyCategories("Kalshi gambling fight heads to court", undefined, "hackernews")), "Gaming");
});

test("primaryCategory falls back to Other for missing categories", () => {
  assert.equal(primaryCategory(undefined), "Other");
  assert.equal(primaryCategory([]), "Other");
});

test("topNews ranks recency-decayed engagement deterministically", () => {
  const now = Date.now();
  const stories = [
    { id: "old-high", score: 500, publishedAt: now - 20 * 3_600_000 },
    { id: "new-mid", score: 120, publishedAt: now - 1 * 3_600_000 },
    { id: "ancient-huge", score: 2000, publishedAt: now - 48 * 3_600_000 },
  ];
  const ranked = topNews(stories, 3);
  assert.equal(ranked[0].id, "new-mid");
});

test("every configured category has a color", () => {
  for (const c of NEWS_CATEGORIES) {
    assert.ok(c.color.startsWith("#"), `${c.id} missing color`);
  }
});

test("every intake source has an assessment and a desk default", () => {
  for (const id of Object.keys(SOURCES) as SourceId[]) {
    assert.ok(
      SOURCE_ASSESSMENTS.some((s) => s.id === id),
      `missing assessment: ${id}`,
    );
    const desk = classifyCategories("Xylophone zzzz", undefined, id)[0];
    // Sources with no reliable desk signal are allowed to say so rather than
    // force a story onto a desk it does not belong to.
    if (id === "reddit" || id === "hackernews") assert.equal(desk, "Other");
    else assert.notEqual(desk, "Other", `${id} should not default to Other`);
  }
});
