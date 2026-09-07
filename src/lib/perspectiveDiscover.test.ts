import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildQueries,
  parseChannelFeed,
  relevanceGate,
  storyTokens,
  type WatchlistEntry,
} from "./perspectiveDiscover";
import type { ReportEvent } from "./types";

function story(overrides: Partial<ReportEvent> = {}): ReportEvent {
  return {
    id: "s1",
    source: "reuters",
    title: "Nvidia announces next-gen consumer GPU with local AI features",
    url: "https://example.com/nvidia",
    publishedAt: Date.now(),
    who: "Nvidia",
    what: "announced a GPU",
    when: "today",
    where: "global",
    why: "competition",
    how: "launch event",
    summary: "Nvidia announced its next-gen consumer GPU.",
    contentBasis: "title-only",
    impacts: [],
    signals: [],
    ideasWorthExploring: [],
    whatToWatch: [],
    topics: ["ai-ml", "consumer-tech"],
    enrichment: { entities: ["Nvidia", "GeForce"] } as ReportEvent["enrichment"],
    ...overrides,
  } as ReportEvent;
}

const ENTRY_XML = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns:yt="http://www.youtube.com/xml/schemas/2015">
  <entry>
    <yt:videoId>abc12345678</yt:videoId>
    <title>Nvidia GPU teardown: what is inside</title>
    <published>2026-09-01T10:00:00+00:00</published>
  </entry>
  <entry>
    <yt:videoId>def98765432</yt:videoId>
    <title>Completely unrelated cooking video</title>
    <published>2026-09-01T11:00:00+00:00</published>
  </entry>
</feed>`;

test("storyTokens merges entities and title tokens, drops stopwords", () => {
  const tokens = storyTokens(story());
  assert.ok(tokens.includes("nvidia"));
  assert.ok(tokens.includes("geforce"));
  assert.ok(!tokens.includes("the"));
  assert.ok(!tokens.includes("new"));
});

test("buildQueries produces English primary plus per-language variants", () => {
  const queries = buildQueries(story());
  assert.equal(queries[0].lang, "en");
  const langs = queries.map((q) => q.lang);
  assert.ok(langs.includes("hi"));
  assert.ok(langs.includes("ur"));
  assert.ok(queries.every((q) => q.query.toLowerCase().includes("nvidia")));
});

test("relevanceGate passes only with honest token matches and prints the reason", () => {
  const s = story();
  const passTitle = relevanceGate(s, { title: "Nvidia next-gen GPU full review", channel: "TechHits" });
  assert.equal(passTitle.passed, true);
  assert.match(passTitle.matchReason, /title/);

  const passDesc = relevanceGate(s, {
    title: "The biggest launch this month",
    channel: "Hardware Explained",
    description: "Deep dive into the new Nvidia GeForce architecture",
  });
  assert.equal(passDesc.passed, true);
  assert.match(passDesc.matchReason, /description/);

  const fail = relevanceGate(s, { title: "Biggest tech fails of the year", channel: "Random" });
  assert.equal(fail.passed, false);
});

test("parseChannelFeed extracts video entries with language tags", () => {
  const entry: WatchlistEntry = { channelId: "UC123", label: "TechChannel", language: "ur" };
  const rows = parseChannelFeed(ENTRY_XML, entry);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].videoId, "abc12345678");
  assert.equal(rows[0].language, "ur");
  assert.ok(rows[0].publishedAt > 0);
});
