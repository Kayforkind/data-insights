import { test } from "node:test";
import assert from "node:assert/strict";
import { relatedStories } from "./related";
import type { ReportEvent } from "./types";

function story(overrides: Partial<ReportEvent>): ReportEvent {
  return {
    id: "s",
    source: "verge",
    title: "Chip export rules tighten",
    url: "u",
    publishedAt: 1_000,
    who: "",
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
    categories: [],
    ...overrides,
  } as ReportEvent;
}

test("shared topics and categories score high; unrelated stories are excluded", () => {
  const base = story({ topics: ["Hardware & Chips"], categories: ["Business & Finance"] });
  const related = story({
    id: "r",
    topics: ["Hardware & Chips"],
    categories: ["Business & Finance"],
  });
  const unrelated = story({ id: "u", title: "Something else entirely" });

  const hits = relatedStories(base, [related, unrelated], 4);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].story.id, "r");
  assert.ok(hits[0].score >= 3);
});

test("a story never relates to itself", () => {
  const base = story({});
  assert.equal(relatedStories(base, [base], 4).length, 0);
});

test("syndicated copies via alsoOn get a boost", () => {
  const base = story({ source: "verge", topics: ["Artificial Intelligence"], alsoOn: ["engadget"] });
  const twin = story({ id: "t", source: "engadget", topics: ["Artificial Intelligence"] });
  const hits = relatedStories(base, [twin], 4);
  assert.equal(hits.length, 1);
  assert.ok(hits[0].reasons.includes("syndicated together"));
});

test("results are capped and ordered by score", () => {
  const base = story({ topics: ["Artificial Intelligence"], categories: ["AI"] });
  const pool = [1, 2, 3, 4, 5].map((n) =>
    story({ id: `p${n}`, topics: ["Artificial Intelligence"], categories: ["AI"], publishedAt: n * 1_000 }),
  );
  const hits = relatedStories(base, pool, 2);
  assert.equal(hits.length, 2);
  assert.ok(hits[0].score >= hits[1].score);
});
