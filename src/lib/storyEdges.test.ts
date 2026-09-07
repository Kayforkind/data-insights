import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyEdge, edgesForStory, type StoryEdge } from "./storyEdges";
import type { ReportEvent } from "./types";

const DAY = 86_400_000;

function story(overrides: Partial<ReportEvent> & { id: string; title: string; publishedAt: number }): ReportEvent {
  return {
    source: "reuters",
    url: `https://example.com/${overrides.id}`,
    who: "x", what: "y", when: "now", where: "world", why: "z", how: "w",
    summary: "A test story.",
    contentBasis: "title-only",
    impacts: [],
    signals: [],
    ideasWorthExploring: [],
    whatToWatch: [],
    topics: ["Artificial Intelligence"],
    categories: ["Consumer Tech"],
    ...overrides,
  } as ReportEvent;
}

test("corroboration: different sources, same entities, close in time", () => {
  const a = story({ id: "a", title: "Nvidia unveils next-gen GPU", publishedAt: 10 * DAY, enrichment: { entities: ["Nvidia"], sentiment: "positive" } as ReportEvent["enrichment"] });
  const b = story({ id: "b", title: "Nvidia next-gen GPU launch details", publishedAt: 11 * DAY, source: "verge" as ReportEvent["source"], enrichment: { entities: ["Nvidia"], sentiment: "positive" } as ReportEvent["enrichment"] });
  const edge = classifyEdge(a, b);
  assert.ok(edge);
  assert.equal(edge!.type, "corroboration");
  assert.match(edge!.reason, /independent sources/);
});

test("corroboration short-circuit: alsoOn syndication is consumed directly with higher confidence", () => {
  const a = story({ id: "a", title: "Chip export rules tighten", publishedAt: 10 * DAY, alsoOn: ["engadget"] as ReportEvent["alsoOn"], enrichment: { entities: ["chips"] } as ReportEvent["enrichment"] });
  const b = story({ id: "b", title: "A wholly different headline about semiconductors", publishedAt: 12 * DAY, source: "engadget" as ReportEvent["source"], enrichment: { entities: ["semiconductors"] } as ReportEvent["enrichment"] });
  const edge = classifyEdge(a, b);
  assert.ok(edge);
  assert.equal(edge!.type, "corroboration");
  assert.equal(edge!.confidence, 0.9);
  assert.match(edge!.reason, /syndicated/);
  // The short-circuit fires even when the entity heuristic would not.
  assert.ok(!/independent sources/.test(edge!.reason));
});

test("corroboration short-circuit via shared alsoOn entry on both stories", () => {
  const a = story({ id: "a", title: "Fusion pilot plant permits filed", publishedAt: 10 * DAY, source: "reuters" as ReportEvent["source"], alsoOn: ["verge"] as ReportEvent["alsoOn"] });
  const b = story({ id: "b", title: "Regulators weigh fusion pilot applications", publishedAt: 11 * DAY, source: "engadget" as ReportEvent["source"], alsoOn: ["verge"] as ReportEvent["alsoOn"] });
  const edge = classifyEdge(a, b);
  assert.ok(edge);
  assert.equal(edge!.type, "corroboration");
  assert.equal(edge!.confidence, 0.9);
});

test("continuation: same thread, later development tone", () => {
  const a = story({ id: "a", title: "Chip export curbs announced", publishedAt: 1 * DAY, enrichment: { entities: ["Commerce Dept", "chips"] } as ReportEvent["enrichment"] });
  const b = story({ id: "b", title: "Update: chip export curbs get second round of licensing rules", publishedAt: 5 * DAY, enrichment: { entities: ["Commerce Dept", "chips"] } as ReportEvent["enrichment"] });
  const edge = classifyEdge(a, b);
  assert.ok(edge);
  assert.equal(edge!.type, "continuation");
});

test("contradiction: same entities, opposite sentiment", () => {
  const a = story({ id: "a", title: "Battery startup claims 900-mile range", publishedAt: 2 * DAY, enrichment: { entities: ["VoltCore"], sentiment: "positive" } as ReportEvent["enrichment"] });
  const b = story({ id: "b", title: "Battery startup VoltCore range claims fall apart in testing", publishedAt: 4 * DAY, enrichment: { entities: ["VoltCore"], sentiment: "negative" } as ReportEvent["enrichment"] });
  const edge = classifyEdge(a, b);
  assert.ok(edge);
  assert.equal(edge!.type, "contradiction");
  assert.match(edge!.reason, /positive vs negative/);
});

test("context: older story linked by entities becomes background", () => {
  const a = story({ id: "old", title: "Foundry capacity deals signed last year", publishedAt: 1 * DAY, enrichment: { entities: ["TSMC", "Nvidia"] } as ReportEvent["enrichment"] });
  const b = story({ id: "new", title: "Nvidia GPU supply hinges on TSMC expansion", publishedAt: 60 * DAY, enrichment: { entities: ["TSMC", "Nvidia"] } as ReportEvent["enrichment"] });
  const edge = classifyEdge(a, b);
  assert.ok(edge);
  assert.equal(edge!.type, "context");
});

test("supply-chain: shared entity across categories", () => {
  const a = story({ id: "gpu", title: "Nvidia launches flagship GPU", publishedAt: 10 * DAY, categories: ["Consumer Tech"], enrichment: { entities: ["Nvidia"] } as ReportEvent["enrichment"] });
  const b = story({ id: "energy", title: "Grid operators brace for Nvidia-scale datacenter demand", publishedAt: 20 * DAY, categories: ["Climate & Energy"], enrichment: { entities: ["Nvidia"] } as ReportEvent["enrichment"] });
  const edge = classifyEdge(a, b);
  assert.ok(edge);
  assert.equal(edge!.type, "supply-chain");
});

test("theme-sibling fallback on shared topics only", () => {
  const a = story({ id: "a", title: "Model releases accelerate", publishedAt: 3 * DAY, topics: ["Artificial Intelligence", "Startups & Funding"] as ReportEvent["topics"] });
  const b = story({ id: "b", title: "Funding rounds shift to inference startups", publishedAt: 6 * DAY, topics: ["Artificial Intelligence", "Startups & Funding"] as ReportEvent["topics"], source: "verge" as ReportEvent["source"] });
  const edge = classifyEdge(a, b);
  assert.ok(edge);
  assert.equal(edge!.type, "theme-sibling");
});

test("no edge when nothing overlaps honestly", () => {
  const a = story({ id: "a", title: "New cafe opens downtown", publishedAt: 1 * DAY, topics: ["Consumer Tech"] as unknown as ReportEvent["topics"] });
  const b = story({ id: "b", title: "Deep sea mining permits challenged", publishedAt: 30 * DAY, topics: ["Climate Tech"] as unknown as ReportEvent["topics"] });
  assert.equal(classifyEdge(a, b), null);
});

test("edgesForStory caps, dedupes, and always points from the queried story", () => {
  const hub = story({ id: "hub", title: "Nvidia GPU launch verdict", publishedAt: 12 * DAY, enrichment: { entities: ["Nvidia", "TSMC"] } as ReportEvent["enrichment"] });
  const others = [
    story({ id: "a", title: "Nvidia unveils GPU", publishedAt: 10 * DAY, enrichment: { entities: ["Nvidia", "TSMC"] } as ReportEvent["enrichment"] }),
    story({ id: "b", title: "TSMC capacity expansion update", publishedAt: 14 * DAY, enrichment: { entities: ["Nvidia", "TSMC"] } as ReportEvent["enrichment"] }),
    story({ id: "noise", title: "Totally different story about farming", publishedAt: 11 * DAY, topics: ["EdTech"] as unknown as ReportEvent["topics"], enrichment: { entities: ["Tractors Inc"] } as ReportEvent["enrichment"] }),
  ];
  const edges: StoryEdge[] = edgesForStory(hub, others);
  assert.ok(edges.length >= 1 && edges.length <= 8);
  assert.ok(edges.every((e) => e.from === "hub"));
  assert.ok(edges.every((e) => e.reason.length > 0));
  assert.ok(!edges.some((e) => e.to === "hub"));
});
