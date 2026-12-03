import { test } from "node:test";
import assert from "node:assert/strict";
import {
  imageQueries,
  isDisambiguation,
  openverseUsable,
  pickCandidate,
  preciseQueries,
  relevanceScore,
  type FoundImage,
} from "./storyImageResolve";
import { storyImageKey } from "./storyImageQuality";
import type { ReportEvent } from "./types";

function story(overrides: Partial<ReportEvent> = {}): ReportEvent {
  return {
    id: "test-1",
    source: "hackernews",
    title: "Anthropic releases new Claude model with extended thinking",
    url: "https://example.com/story",
    publishedAt: Date.now(),
    who: "Anthropic",
    what: "model release",
    when: "today",
    where: "San Francisco",
    why: "advances AI",
    how: "new model",
    summary: "A new Claude model shipped.",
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

test("imageQueries: entities lead, then a cleaned title query", () => {
  const s = story();
  s.enrichment = { entities: ["Anthropic", "Claude"] } as ReportEvent["enrichment"];
  const q = imageQueries(s);
  assert.equal(q[0], "Anthropic");
  assert.ok(q.length <= 3);
  // Stopwords and short words are stripped from the title query.
  const titleQ = q.at(-1)!;
  assert.ok(!/\b(the|new|with)\b/i.test(titleQ));
});

test("imageQueries: falls back to title alone when no enrichment", () => {
  const q = imageQueries(story());
  assert.ok(q.length >= 1);
  assert.ok(q[0].length >= 6);
});

test("imageQueries: skips generic 'who' placeholders", () => {
  const s = story({ who: "Industry participant" });
  const q = imageQueries(s);
  assert.ok(!q.includes("Industry participant"));
});

test("openverseUsable: only attributable CC licenses pass", () => {
  assert.equal(openverseUsable({ url: "https://x/img.jpg", license: "by-sa", width: 640 }), true);
  assert.equal(openverseUsable({ url: "https://x/img.jpg", license: "cc0" }), true);
  assert.equal(openverseUsable({ url: "https://x/img.jpg", license: "by-nc" }), false);
  assert.equal(openverseUsable({ url: "https://x/img.jpg", license: "by", width: 120 }), false);
  assert.equal(openverseUsable({ license: "by" }), false);
  assert.equal(openverseUsable({ url: "https://x/img.jpg" }), false);
});

test("openverseUsable: publisher chrome is refused however good its licence is", () => {
  assert.equal(openverseUsable({ url: "https://x/blog-logo.svg", license: "cc0", width: 640 }), false);
  assert.equal(openverseUsable({ url: "https://x/og-default.png", license: "by", width: 640 }), false);
  assert.equal(openverseUsable({ url: "https://x/silicon-valley.jpg", license: "by", width: 640 }), true);
});

test("preciseQueries: entity names only — the headline is the breadth tier's job", () => {
  const s = story({ who: "Industry participant" });
  s.enrichment = { entities: ["Pharvaris"] } as ReportEvent["enrichment"];
  assert.deepEqual(preciseQueries(s), ["Pharvaris"]);
  assert.ok(imageQueries(s).length > preciseQueries(s).length);
});

test("preciseQueries: a who that is just the headline's first word is an artifact, not an entity", () => {
  const junk = story({ who: "Why", title: "Why apps want your medical records" });
  junk.enrichment = { entities: ["Endpoints"] } as ReportEvent["enrichment"];
  assert.deepEqual(preciseQueries(junk), ["Endpoints"]);

  const real = story({ who: "Anthropic", title: "OpenAI fought dirty on a math problem" });
  assert.ok(preciseQueries(real).includes("Anthropic"));
});

test("isDisambiguation: a shared name is not a subject", () => {
  assert.equal(isDisambiguation({ title: "Bevy", description: "Topics referred to by the same term" }), true);
  assert.equal(isDisambiguation({ title: "Mercury (disambiguation)", description: "" }), true);
  assert.equal(isDisambiguation({ title: "Anthropic", description: "American artificial intelligence company" }), false);
});

const found = (url: string, viaTitle?: string, description?: string): FoundImage => ({
  imageUrl: url,
  credit: "Wikipedia · Test",
  via: "wikipedia",
  via_title: viaTitle,
  description,
});

test("pickCandidate: skips an image another card already shows", () => {
  const used = new Set([storyImageKey("https://a/one.jpg?w=1200")]);
  const chosen = pickCandidate([found("https://a/one.jpg"), found("https://a/two.jpg")], { usedKeys: used });
  // The resize query is ignored: `one.jpg` is the same picture either way.
  assert.equal(chosen?.imageUrl, "https://a/two.jpg");
});

test("pickCandidate: skips chrome, and skips off-topic hits when the concept declares an allow list", () => {
  const candidates = [
    found("https://a/site-logo.png"),
    found("https://a/x.jpg", "Dexter's Laboratory", "American animated television series"),
    found("https://a/lab.jpg", "Laboratory", "Workplace for scientific activity"),
  ];
  const chosen = pickCandidate(candidates, { allow: ["labor"] });
  // "Dexter's Laboratory" matches on title, but its description is a cartoon.
  assert.equal(chosen?.imageUrl, "https://a/lab.jpg");
});

test("pickCandidate: without a description a namesake still has to be unique and on-topic", () => {
  // No allow list (an entity-precise search) → the first clean hit wins.
  assert.equal(pickCandidate([found("https://a/x.jpg", "Pharvaris")], {})?.imageUrl, "https://a/x.jpg");
});

test("relevanceScore: a named match outranks a described one, and off-topic is rejected", () => {
  const strong = found("https://a/1.jpg", "Clinical trial", "Phase of clinical research in medicine");
  const weak = found("https://a/2.jpg", "IIT Kharagpur", "Public research university in India");
  const offTopic = found("https://a/3.jpg", "Paramount Network", "American television channel");
  assert.equal(relevanceScore(strong, ["clinic", "research"]), 2);
  assert.equal(relevanceScore(weak, ["clinic", "research"]), 1);
  assert.equal(relevanceScore(offTopic, ["clinic", "research"]), -1);
  // No allow list (an entity search) accepts anything that is not chrome.
  assert.equal(relevanceScore(offTopic, []), 0);
});

test("pickCandidate: a named match beats a merely described one, wherever it sits in the results", () => {
  const candidates = [
    found("https://a/weak.jpg", "IIT Kharagpur", "Public research university in India"),
    found("https://a/strong.jpg", "Clinical trial", "Phase of clinical research in medicine"),
  ];
  assert.equal(pickCandidate(candidates, { allow: ["clinic", "research"] })?.imageUrl, "https://a/strong.jpg");
});

test("pickCandidate: returns null when nothing survives, so the story gets art instead", () => {
  assert.equal(pickCandidate([], {}), null);
  assert.equal(pickCandidate([found("https://a/site-logo.svg")], {}), null);
  assert.equal(
    pickCandidate([found("https://a/only.jpg")], { usedKeys: new Set([storyImageKey("https://a/only.jpg")]) }),
    null,
  );
});
