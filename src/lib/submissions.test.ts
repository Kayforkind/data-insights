import { test } from "node:test";
import assert from "node:assert/strict";
import { ideasForContributor, storiesForContributor } from "./submissions";
import { contributorFor } from "./contributors";
import type { GeneratedIdea, NewsCategory, ReportEvent } from "./types";

function story(overrides: Partial<ReportEvent>): ReportEvent {
  return {
    id: "s1",
    source: "github",
    title: "A release",
    url: "https://example.com",
    publishedAt: 1_000,
    who: "who",
    what: "what",
    when: "when",
    where: "where",
    why: "why",
    how: "how",
    summary: "dek",
    contentBasis: "title-only",
    impacts: ["Technology"],
    signals: [],
    ideasWorthExploring: [],
    whatToWatch: [],
    topics: ["Open Source"],
    categories: ["Software & Dev"],
    ...overrides,
  };
}

test("storiesForContributor uses the desk's primary section", () => {
  const ada = contributorFor("Software & Dev");
  const niko = contributorFor("AI");
  const stories = [
    story({ id: "dev", categories: ["Software & Dev"], publishedAt: 2 }),
    story({ id: "ai", categories: ["AI"], publishedAt: 3 }),
    story({ id: "also-dev", categories: ["Software & Dev", "AI"], publishedAt: 1 }),
  ];
  assert.deepEqual(
    storiesForContributor(stories, ada).map((s) => s.id),
    ["dev", "also-dev"],
  );
  assert.deepEqual(
    storiesForContributor(stories, niko).map((s) => s.id),
    ["ai"],
  );
});

test("storiesForContributor Top News desk returns the ranked top set", () => {
  const mara = contributorFor("Top News");
  const now = Date.now();
  const stories = [
    story({ id: "hot", score: 400, publishedAt: now - 3_600_000, categories: ["Gaming"] }),
    story({ id: "old", score: 10, publishedAt: now - 40 * 3_600_000, categories: ["AI"] }),
  ];
  const ids = storiesForContributor(stories, mara).map((s) => s.id);
  assert.ok(ids.includes("hot"));
});

test("ideasForContributor follows desk stories and section tags", () => {
  const ada = contributorFor("Software & Dev");
  const stories = [story({ id: "dev", categories: ["Software & Dev"] })];
  const ideas = [
    {
      id: "i1",
      storyId: "dev",
      storyTitle: "A release",
      title: "From story",
      problem: "p",
      inspiration: "s",
      description: "d",
      categories: ["AI"] as NewsCategory[],
      topics: [],
      novelty: 50,
      feasibility: 50,
      marketSignal: 50,
      model: "deterministic",
      generatedAt: 2,
    },
    {
      id: "i2",
      storyId: "other",
      storyTitle: "Other",
      title: "Tagged desk",
      problem: "p",
      inspiration: "s",
      description: "d",
      categories: ["Software & Dev"] as NewsCategory[],
      topics: [],
      novelty: 50,
      feasibility: 50,
      marketSignal: 50,
      model: "deterministic",
      generatedAt: 1,
    },
  ] as GeneratedIdea[];
  assert.deepEqual(
    ideasForContributor(ideas, stories, ada).map((i) => i.id),
    ["i1", "i2"],
  );
});
