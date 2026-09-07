import { test } from "node:test";
import assert from "node:assert/strict";
import { searchStories, scoreStory, tokenize } from "./search";
import type { ReportEvent } from "./types";

const NOW = Date.parse("2026-08-28T12:00:00Z");

function story(overrides: Partial<ReportEvent>): ReportEvent {
  return {
    id: "s1",
    source: "verge",
    title: "Hospital ransomware attack disrupts care",
    url: "https://example.com/1",
    publishedAt: NOW - 3_600_000,
    who: "a",
    what: "b",
    when: "c",
    where: "d",
    why: "e",
    how: "f",
    summary: "A cyberattack forced hospitals offline.",
    contentBasis: "title-only",
    impacts: [],
    signals: [],
    ideasWorthExploring: [],
    whatToWatch: [],
    topics: [],
    categories: ["Cybersecurity"],
    ...overrides,
  } as ReportEvent;
}

test("tokenize drops stopwords and short tokens", () => {
  assert.deepEqual(tokenize("The rise of AI chips"), ["rise", "ai", "chips"]);
});

test("AND semantics: a story missing one token is not a hit", () => {
  const s = story({});
  assert.equal(scoreStory(s, ["ransomware"], NOW) !== null, true);
  assert.equal(scoreStory(s, ["ransomware", "quantum"], NOW), null);
});

test("title matches outrank summary matches", () => {
  const titleHit = story({ title: "Quantum computing breakthrough" });
  const summaryHit = story({ title: "Other news", summary: "quantum computing progress" });
  const a = scoreStory(titleHit, ["quantum"], NOW)!;
  const b = scoreStory(summaryHit, ["quantum"], NOW)!;
  assert.ok(a.score > b.score);
});

test("searchStories filters by category and sorts by score then recency", () => {
  const hits = [
    story({ id: "a", title: "Ransomware gangs evolve", publishedAt: NOW - 90 * 24 * 3_600_000 }),
    story({ id: "b", title: "Ransomware payments drop", categories: ["Gaming"], publishedAt: NOW }),
  ];
  const all = searchStories(hits, "ransomware");
  assert.equal(all.total, 2);
  assert.equal(all.hits[0].story.id, "b"); // recency tiebreak

  const filtered = searchStories(hits, "ransomware", { category: "Gaming" });
  assert.equal(filtered.total, 1);
  assert.equal(filtered.hits[0].story.id, "b");
});

test("matchedIn reports the strongest matching fields", () => {
  const hit = scoreStory(story({}), ["ransomware"], NOW)!;
  assert.ok(hit.matchedIn.includes("title"));
});
