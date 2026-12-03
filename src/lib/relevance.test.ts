import { test } from "node:test";
import assert from "node:assert/strict";
import {
  consumerFluffReasons,
  founderFeed,
  founderRelevance,
  isConsumerFluff,
  rankByRelevance,
  sourceTier,
} from "./relevance";
import type { RelevanceInput } from "./relevance";

const NOW = Date.UTC(2026, 8, 15, 7, 0, 0);
const hoursAgo = (h: number) => NOW - h * 3_600_000;

const story = (over: Partial<RelevanceInput>): RelevanceInput => ({
  title: "",
  source: "techcrunch",
  publishedAt: hoursAgo(2),
  contentBasis: "rss-excerpt",
  ...over,
});

test("sourceTier: primary and consumer sources are separated", () => {
  assert.equal(sourceTier("techcrunch"), 0);
  assert.equal(sourceTier("hackernews"), 0);
  assert.equal(sourceTier("verge"), 1);
  assert.equal(sourceTier("engadget"), 2);
});

test("the audit's front page: a funding round outranks a consumer how-to", () => {
  // Both real shapes from the live audit: OpenAI M&A sitting beside Engadget
  // device advice, with the how-to winning on recency alone.
  const acquisition = story({
    title: "OpenAI acquires io in a $6.4B all-stock deal",
    source: "techcrunch",
    publishedAt: hoursAgo(9),
    score: 240,
  });
  const howTo = story({
    title: "How to force quit apps on your Mac",
    source: "engadget",
    publishedAt: hoursAgo(1),
    score: 40,
  });

  const a = founderRelevance(acquisition, NOW);
  const b = founderRelevance(howTo, NOW);
  assert.ok(a.score > b.score, `${a.score} should beat ${b.score}`);
  assert.ok(
    a.reasons.some((r) => r.includes("capital")),
    "the score must name the reason it went up",
  );
  assert.ok(
    b.reasons.some((r) => r.includes("consumer product content")),
    "and the reason it went down",
  );
});

test("capital vocabulary is never mistaken for retail deal posts", () => {
  // Regression: the first draft matched the word "deal", so this headline was
  // demoted as a shopping post — the exact story the scorer exists to promote.
  for (const title of [
    "OpenAI acquires io in a $6.4B all-stock deal",
    "Anthropic signs a multi-year compute deal with Google",
    "Nvidia closes its largest acquisition deal to date",
  ]) {
    assert.deepEqual(consumerFluffReasons(title), [], title);
    assert.equal(isConsumerFluff(title), false, title);
    assert.equal(
      founderRelevance(story({ title }), NOW).suppressed,
      false,
      title,
    );
  }
});

test("a decisive founder signal survives retail framing from a tier C source", () => {
  // "Review" makes it fluff by shape, but a funding round is still a funding
  // round — suppression must not be able to hide money moving.
  const framed = story({
    title: "Review: inside the $40M round that rewired a security startup",
    source: "engadget",
  });
  const result = founderRelevance(framed, NOW);
  assert.equal(result.suppressed, false);
});

test("consumer fluff is recognised, including the audit's examples", () => {
  for (const title of [
    "How to force quit apps on your Mac",
    "Here's how to use the Windows Media Creation Tool",
    "The best 5 laptops for students",
    "Black Friday deals: 40% off earbuds",
    "Apple Music lossless: is it worth the upgrade?",
    "iPhone 17 review: hands-on with the new camera",
  ]) {
    assert.equal(isConsumerFluff(title), true, title);
  }
  // Real founder news must survive the same filter untouched.
  for (const title of [
    "Anthropic raises $13B at a $183B valuation",
    "EU fines Meta over DMA compliance",
    "Critical RCE in OpenSSH: patch now",
    "Rust 2.0 ships a new borrow checker",
    "FTC opens antitrust inquiry into cloud egress fees",
    "Fusion startup hits 300-second plasma hold",
  ]) {
    assert.equal(isConsumerFluff(title), false, title);
    assert.deepEqual(consumerFluffReasons(title), [], title);
  }
});

test("engagement cannot buy relevance, and recency cannot either", () => {
  // A brand-new 900-point deal post still loses to yesterday's policy story:
  // the whole point is that neither points nor minutes are the argument.
  const freshNoise = story({
    title: "Prime Day deals: the best 12 discounts on smartwatches",
    source: "engadget",
    publishedAt: hoursAgo(0.2),
    score: 900,
  });
  const policy = story({
    title: "EU opens infringement proceedings against three cloud providers",
    source: "verge",
    publishedAt: hoursAgo(20),
    score: 40,
  });
  assert.ok(founderRelevance(freshNoise, NOW).score < founderRelevance(policy, NOW).score);
});

test("corroboration and basis move the score for the stated reasons", () => {
  const alone = founderRelevance(story({ title: "Framework ships a new mainboard" }), NOW);
  const everywhere = founderRelevance(
    story({ title: "Framework ships a new mainboard", alsoOn: ["verge", "hackernews"] }),
    NOW,
  );
  assert.ok(everywhere.score > alone.score);
  assert.ok(everywhere.reasons.some((r) => r.includes("corroborated by 2")));

  const headlineOnly = founderRelevance(
    story({ title: "Framework ships a new mainboard", contentBasis: "title-only" }),
    NOW,
  );
  assert.equal(
    headlineOnly.score,
    alone.score - 4,
    "a headline-only story sits just below an assessable one",
  );
});

test("founderFeed removes fluff, honours the floor, and keeps a stable order", () => {
  const items = [
    story({ title: "How to fix slow Wi-Fi at home", source: "engadget", publishedAt: hoursAgo(0.5) }),
    story({ title: "Sequoia leads a $40M series A in a data-infra startup", publishedAt: hoursAgo(3) }),
    story({ title: "Nvidia's new inference chip cuts serving cost 4x", publishedAt: hoursAgo(5) }),
    story({ title: "Deals: save $80 on a smart thermostat", source: "engadget", publishedAt: hoursAgo(1) }),
  ];
  const feed = founderFeed(items, { now: NOW });
  assert.equal(feed.length, 2, "both consumer posts are gone");
  assert.deepEqual(
    [...feed.map((entry) => entry.item.title)].sort(),
    [
      "Nvidia's new inference chip cuts serving cost 4x",
      "Sequoia leads a $40M series A in a data-infra startup",
    ].sort(),
  );
  // The two survivors are ordered by their score, whatever that score is —
  // the contract is the ordering, not a hand-tuned leaderboard.
  assert.ok(feed[0].relevance.score >= feed[1].relevance.score);

  // Ties keep their incoming order rather than shuffling per render.
  const ties = rankByRelevance(
    [
      story({ title: "First", source: "github", publishedAt: hoursAgo(48) }),
      story({ title: "Second", source: "github", publishedAt: hoursAgo(48) }),
    ],
    NOW,
  );
  assert.deepEqual(
    ties.map((t) => t.item.title),
    ["First", "Second"],
  );
});

test("a fluff story from a tier A source is demoted, not deleted", () => {
  // Tier C consumer posts leave the founder home entirely; the same story from
  // a primary source keeps its place lower down, because the news might be real
  // even when the framing is retail.
  const hnHowTo = story({ title: "How to force quit apps on macOS", source: "hackernews" });
  const result = founderRelevance(hnHowTo, NOW);
  assert.equal(result.suppressed, false);
  assert.ok(result.score < founderRelevance(story({ title: "Postgres 19 ships async I/O" }), NOW).score);
});
