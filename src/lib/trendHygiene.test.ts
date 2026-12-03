import { test } from "node:test";
import assert from "node:assert/strict";
import { isOffTopicTrend, trendHygiene } from "./trendHygiene";

test("sport, celebrity, obituary and list pages do not trend for founders", () => {
  for (const title of [
    "Wimbledon 2026 men's final",
    "Premier League transfer window closes",
    "Carlos Alcaraz vs Jannik Sinner",
    "List of countries by GDP",
    "Category: 2026 television series debuts",
    "Timothee Chalamet net worth",
    "Episode 7 recap: the finale explained",
    "Amazon Prime Day: best deals on tablets",
  ]) {
    assert.equal(isOffTopicTrend(title), true, title);
  }
});

test("a trend that carries real news survives the filter", () => {
  for (const title of [
    "OpenAI explores an IPO as revenue triples",
    "FTC opens an antitrust inquiry into cloud egress fees",
    "Nvidia is now the most valuable company in the world",
    "Critical RCE in OpenSSH servers: patch now",
    "Anthropic raises $13B at a $183B valuation",
    "Linux 6.20 ships with a rewritten scheduler",
  ]) {
    const result = trendHygiene(title);
    assert.equal(result.offTopic, false, `${title} (${result.reason})`);
  }
});

test("the escape hatch is the news, not the vocabulary", () => {
  // Same sport word, different subject: a league signing a security contract
  // is a business story, so it stays.
  assert.equal(isOffTopicTrend("Wimbledon signs a $200M sponsorship deal with a payments company"), false);
  assert.equal(isOffTopicTrend("Wimbledon 2026 men's final"), true);
});

test("the reason names what the candidate was filtered for", () => {
  assert.equal(trendHygiene("Category: 2026 debuts").reason, "encyclopedia housekeeping");
  assert.equal(trendHygiene("Concert tour dates announced").reason, "entertainment");
  assert.equal(trendHygiene("gigabit fiber rollout").reason, null);
});
