import { test } from "node:test";
import assert from "node:assert/strict";
import { computeTrends } from "./trends";
import type { ReportEvent } from "./types";

const NOW = Date.parse("2026-08-28T12:00:00Z");
const H = 3_600_000;

function story(overrides: Partial<ReportEvent>): ReportEvent {
  return {
    id: "s",
    source: "verge",
    title: "t",
    url: "u",
    publishedAt: NOW - H,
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

test("momentum 3x for a topic running 3 stories today vs 1/day baseline", () => {
  const stories = [
    story({ id: "1", topics: ["Space Tech"] }),
    story({ id: "2", topics: ["Space Tech"], publishedAt: NOW - 2 * H }),
    story({ id: "3", topics: ["Space Tech"], publishedAt: NOW - 5 * H }),
    // baseline: one story per day over the previous 6 days
    ...[1, 2, 3, 4, 5, 6].map((d) =>
      story({ id: `b${d}`, topics: ["Space Tech"], publishedAt: NOW - d * 24 * H }),
    ),
  ];
  const { topics } = computeTrends(stories, NOW);
  const space = topics.find((t) => t.topic === "Space Tech")!;
  assert.equal(space.recent, 3);
  assert.equal(space.baseline, 1);
  assert.equal(space.momentum, 3);
});

test("topics with no recent stories are excluded", () => {
  const { topics } = computeTrends(
    [story({ topics: ["Artificial Intelligence"], publishedAt: NOW - 48 * H })],
    NOW,
  );
  assert.equal(topics.length, 0);
});

test("categories include entries with just one recent story", () => {
  const { categories } = computeTrends([story({ categories: ["Gaming"] })], NOW);
  const gaming = categories.find((c) => c.topic === "Gaming");
  assert.ok(gaming);
  assert.equal(gaming!.recent, 1);
});

test("trend entries carry their top stories", () => {
  const { topics } = computeTrends(
    [story({ id: "hot", topics: ["Robotics"] }), story({ id: "hot2", topics: ["Robotics"] })],
    NOW,
  );
  const robotics = topics.find((t) => t.topic === "Robotics")!;
  assert.deepEqual(robotics.topStories.map((s) => s.id), ["hot", "hot2"]);
});
