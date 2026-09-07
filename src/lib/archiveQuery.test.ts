import { test } from "node:test";
import assert from "node:assert/strict";
import {
  groupByPrimaryDesk,
  leadDesk,
  storiesFiledFrom,
  storiesOnTopic,
  uniqueByStoryId,
} from "./archiveQuery";
import type { ReportEvent } from "./types";

function story(overrides: Partial<ReportEvent>): ReportEvent {
  return {
    id: "s",
    source: "hackernews",
    title: "t",
    url: "u",
    publishedAt: 1,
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
    categories: ["AI"],
    ...overrides,
  };
}

test("uniqueByStoryId keeps the first copy of a repeated id", () => {
  const rows = uniqueByStoryId([
    story({ id: "a", publishedAt: 2 }),
    story({ id: "a", publishedAt: 9, title: "dup" }),
    story({ id: "b", publishedAt: 1 }),
  ]);
  assert.deepEqual(rows.map((s) => s.id), ["a", "b"]);
  assert.equal(rows[0].title, "t");
});

test("storiesFiledFrom uses the canonical source only — syndicated copies are not re-listed", () => {
  const hn = story({ id: "hn-1", source: "hackernews" });
  const verge = story({
    id: "verge-1",
    source: "verge",
    alsoOn: ["hackernews"],
    categories: ["Consumer Tech"],
  });
  const fromHn = storiesFiledFrom([hn, verge], "hackernews");
  assert.deepEqual(fromHn.map((s) => s.id), ["hn-1"]);
});

test("storiesOnTopic does not emit duplicate cards", () => {
  const a = story({ id: "a", topics: ["Artificial Intelligence"] });
  const copy = story({ id: "a", topics: ["Artificial Intelligence"], title: "again" });
  assert.equal(storiesOnTopic([a, copy], "Artificial Intelligence").length, 1);
});

test("groupByPrimaryDesk files each story onto one desk", () => {
  const groups = groupByPrimaryDesk([
    story({ id: "1", categories: ["AI", "Software & Dev"], publishedAt: 3 }),
    story({ id: "2", categories: ["Gaming"], publishedAt: 2 }),
    story({ id: "1", categories: ["AI"], publishedAt: 9 }),
  ]);
  assert.equal(groups.reduce((n, g) => n + g.stories.length, 0), 2);
  assert.equal(groups[0].desk, "AI");
  assert.equal(groups[0].stories.length, 1);
  assert.equal(groups[1].desk, "Gaming");
});

test("leadDesk skips Other even when it is the largest bucket", () => {
  const groups = groupByPrimaryDesk([
    story({ id: "a", categories: ["Other"], publishedAt: 3 }),
    story({ id: "b", categories: ["Other"], publishedAt: 2 }),
    story({ id: "c", categories: ["Software & Dev"], publishedAt: 1 }),
  ]);
  assert.equal(groups[0].desk, "Other");
  assert.equal(leadDesk(groups), "Software & Dev");
});
