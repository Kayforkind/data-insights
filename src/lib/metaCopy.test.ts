import { test } from "node:test";
import assert from "node:assert/strict";
import { storyMetaDescription, storyMetaTitle } from "./metaCopy";

test("storyMetaTitle differentiates raw headlines with analytical framing across modes", () => {
  const raw = "OpenAI launches next-generation enterprise reasoning API - TechCrunch";
  const base = storyMetaTitle(raw);
  assert.notEqual(base, `${raw} — Navigators Insights`);
  assert.ok(!base.includes("TechCrunch"), "trailing publisher suffix should be stripped");
  assert.match(base, /Signals|Trends|Insights/i);

  const assessed = storyMetaTitle(raw, { desk: "AI", hasAssessment: true });
  assert.match(assessed, /90-Day Impact & Market Analysis/);

  const withIdeas = storyMetaTitle(raw, { desk: "AI", hasAssessment: true, hasIdeas: true });
  assert.match(withIdeas, /Signals, Risk & Startup Insights/);

  const deskOnly = storyMetaTitle(raw, { desk: "Cybersecurity", hasAssessment: false });
  assert.match(deskOnly, /Cybersecurity Signals & Insights/);
});

test("storyMetaDescription prioritizes independent analysis and uses analytical fallback copy", () => {
  const withAnalysis = storyMetaDescription({
    title: "CISA adds VPN zero-day to KEV",
    sourceLabel: "CISA Advisories",
    publishedAt: Date.parse("2026-12-03T12:00:00Z"),
    excerpt: "Short teaser that should lose to real assessment.",
    assessmentSummary:
      "CISA mandated 21-day remediation for an actively exploited enterprise VPN flaw affecting Fortune 500 networks.",
    hasAssessment: true,
  });
  assert.match(withAnalysis, /CISA mandated 21-day remediation/);

  const fallback = storyMetaDescription({
    title: "Sparse item",
    sourceLabel: "Hacker News",
    publishedAt: Date.parse("2026-12-03T12:00:00Z"),
    hasAssessment: false,
  });
  assert.match(fallback, /90-day impact analysis, market trends, and builder insights/i);
});
