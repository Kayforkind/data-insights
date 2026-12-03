import { test } from "node:test";
import assert from "node:assert/strict";
import { distillStoryBrief, textOverlapRatio } from "./storyBrief";
import type { ReportEvent } from "./types";

function baseStory(overrides: Partial<ReportEvent> = {}): ReportEvent {
  return {
    id: "st-1",
    source: "hackernews",
    title: "Critical CVE-2026-4410 RCE exploit patched in open-source auth gateway",
    url: "https://example.com/advisory",
    publishedAt: Date.now() - 3600_000,
    score: 215,
    who: "Industry participant",
    what: "Critical CVE-2026-4410 RCE exploit patched in open-source auth gateway",
    when: "today",
    where: "Global",
    why: "cybersecurity signal(s) detected from Hacker News.",
    how: "Outbound link only.",
    summary: "Filed from Hacker News · Cybersecurity",
    excerpt: "Maintainers released v4.2.1 fixing a remote code execution flaw affecting token validation across self-hosted clusters.",
    contentBasis: "rss-excerpt",
    impacts: ["Information Security"],
    signals: ["cve", "exploit"],
    ideasWorthExploring: ["If Critical CVE-2026-4410 becomes a commodity, what proprietary data..."],
    whatToWatch: ["Monitor qubit-count milestones"],
    topics: ["Cybersecurity", "Open Source"],
    categories: ["Cybersecurity", "Software & Dev"],
    ...overrides,
  };
}

test("distillStoryBrief surfaces AI fields and suppresses duplicate publisher excerpt", () => {
  const story = baseStory({
    enrichment: {
      summary: "Maintainers released v4.2.1 fixing a remote code execution flaw affecting token validation across self-hosted clusters.",
      keyPoints: [
        "CVE-2026-4410 allows unauthenticated RCE on versions <= 4.2.0.",
        "Hotfix v4.2.1 rotates default signing keys automatically.",
      ],
      significance: "Teams self-hosting the auth gateway face immediate exposure and must upgrade before proof-of-concept exploits spread.",
      builderMove: "Upgrade to v4.2.1 and rotate active session secrets today.",
      entities: ["AuthGateway"],
      sentiment: "negative",
      impactScore: 88,
      confidence: "high",
      whatToWatch: ["CISA KEV listing within 72 hours", "Cloud managed-service backfill advisories"],
      model: "groq/llama-3.3-70b-versatile",
      assessmentVersion: 4,
      generatedAt: Date.now(),
    },
  });

  const brief = distillStoryBrief(story);
  assert.equal(brief.hasAI, true);
  assert.equal(brief.impactScore, 88);
  assert.equal(brief.publisherExcerpt, null, "identical excerpt must not duplicate AI summary");
  assert.equal(brief.builderMove, "Upgrade to v4.2.1 and rotate active session secrets today.");
  assert.equal(brief.keyFacts.length, 2);
  assert.deepEqual(brief.entities, ["AuthGateway"]);
});

test("distillStoryBrief keeps publisher excerpt when AI summary adds distinct synthesis", () => {
  const story = baseStory({
    excerpt: "Original vendor advisory notes that clusters running default proxy headers were unaffected.",
    enrichment: {
      summary: "Security researchers disclosed CVE-2026-4410 affecting millions of enterprise auth deployments worldwide, forcing emergency patching across Fortune 500 networks.",
      keyPoints: ["Zero-day exploited in targeted campaigns.", "Emergency v4.2.1 patch shipped."],
      significance: "Security leads must audit identity edge proxies immediately.",
      entities: ["VendorCo"],
      sentiment: "negative",
      impactScore: 91,
      confidence: "high",
      whatToWatch: ["Follow-up telemetry from SOC vendors"],
      model: "groq/openai/gpt-oss-120b",
      assessmentVersion: 4,
      generatedAt: Date.now(),
    },
  });

  const brief = distillStoryBrief(story);
  assert.ok(brief.publisherExcerpt, "distinct publisher excerpt should be preserved");
  assert.ok(textOverlapRatio(brief.storySummary, brief.publisherExcerpt!) < 0.65);
});

test("distillStoryBrief never leaks classifier boilerplate on un-assessed stories and adapts insights by domain", () => {
  const secBrief = distillStoryBrief(baseStory());
  assert.equal(secBrief.hasAI, false);
  assert.ok(!/signal\(s\) detected/i.test(secBrief.whyItMatters));
  assert.ok(!/becomes a commodity/i.test(secBrief.builderMove));
  assert.match(secBrief.whyItMatters, /vulnerabilit|attack surface|operational risk/i);
  assert.ok(secBrief.keyFacts.some((f) => f.includes("CVE-2026-4410")));
  assert.deepEqual(secBrief.entities, [], "Industry participant placeholder must be excluded");

  const aiBrief = distillStoryBrief(
    baseStory({
      title: "Open-weights 32B reasoning LLM cuts inference latency by 45%",
      excerpt: "The Apache-2.0 model matches frontier benchmarks on single-GPU servers.",
      topics: ["Artificial Intelligence", "Open Source"],
      categories: ["AI"],
    }),
  );
  assert.match(aiBrief.whyItMatters, /quality-per-dollar|open-weights/i);
  assert.notEqual(aiBrief.whyItMatters, secBrief.whyItMatters);
  assert.notEqual(aiBrief.builderMove, secBrief.builderMove);
});
