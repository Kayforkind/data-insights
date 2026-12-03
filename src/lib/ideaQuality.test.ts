import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildDeterministicVentureIdea,
  ideaConvictionScore,
  isStubIdea,
  trimAtWordBoundary,
  upgradeIdeaQuality,
} from "./ideaQuality";
import type { GeneratedIdea, ReportEvent } from "./types";

test("trimAtWordBoundary avoids slicing mid-word", () => {
  const out = trimAtWordBoundary(
    "Cognition reaches $78B valuation just 3 months after hitting $48B",
    42,
  );
  assert.equal(out.endsWith("mo"), false);
  assert.ok(out.length <= 42);
  assert.equal(out, "Cognition reaches $78B valuation just 3");
});

test("upgradeIdeaQuality replaces robotic Productize stub and passive watch-signal MVP", () => {
  const stub: GeneratedIdea = {
    id: "idea-stub-1",
    storyId: "techcrunch-04kslgp",
    storyTitle: "Cognition reaches $78B valuation just 3 months after hitting $48B",
    storyUrl: "https://techcrunch.com/2026/12/03/cognition/",
    title: "Productize: Cognition reaches $78B valuation just 3 mo",
    problem:
      "AI-coding platform Devin now commands capital that rivals late-stage unicorns, forcing rivals to accelerate product-market fit.",
    inspiration: "Sparked by: $3B fresh capital at $78B valuation",
    description: "Cognition raised over $3 billion at a $78 billion valuation on Dec 3, 2026.",
    approach: "SEC filing of the $3 B round (expected within 30 days)",
    audience: "Cognition",
    validation: {
      hypothesis: 'People with this problem will engage with a focused tool built around "Cognition"',
      firstExperiment: "SEC filing of the $3 B round (expected within 30 days)",
      successMetric: "At least 10 interested sign-ups",
      weekOne: ["Write the one-screen problem description"],
      costEstimate: "A weekend, no budget",
    },
    categories: ["Business & Finance", "AI"],
    topics: ["Startups & Funding", "Artificial Intelligence"],
    novelty: 45,
    feasibility: 55,
    marketSignal: 85,
    model: "deterministic",
    generatedAt: 1_796_335_473_851,
  };

  assert.equal(isStubIdea(stub), true);
  const upgraded = upgradeIdeaQuality(stub);

  assert.equal(/^productize:/i.test(upgraded.title), false);
  assert.equal(upgraded.title.endsWith("mo"), false);
  assert.notEqual(upgraded.audience, "Cognition");
  assert.doesNotMatch(upgraded.approach ?? "", /SEC filing/i);
  assert.doesNotMatch(upgraded.validation?.firstExperiment ?? "", /SEC filing/i);
  assert.ok((upgraded.whyNow ?? "").length > 20);
  assert.ok(upgraded.format && upgraded.format.length > 3);
});

test("upgradeIdeaQuality preserves strong LLM venture briefs and ranks them ahead of deterministic fallbacks", () => {
  const now = 1_796_336_000_000;
  const llmIdea: GeneratedIdea = {
    id: "idea-llm-1",
    storyId: "techcrunch-04kslgp",
    storyTitle: "Cognition reaches $78B valuation just 3 months after hitting $48B",
    storyUrl: "https://techcrunch.com/2026/12/03/cognition/",
    title: "Devin Cost Auditor",
    problem:
      "Engineering teams adopting autonomous coding agents burn through thousands in retry loops with zero per-PR cost visibility.",
    inspiration: "Cognition jumped from $900M to $1.4B ARR in 90 days as enterprise teams scaled autonomous coding seats.",
    description:
      "A lightweight GitHub Action and API proxy that tracks token burn per merged PR, flags stuck agent loops, and benchmarks cheaper open-weight models.",
    approach: "Build a 1-command GitHub Action that summarizes weekly agent token cost per repo.",
    audience: "VP Engineering and platform leads managing 10+ coding-agent seats",
    whyNow: "Rapid enterprise coding-agent adoption makes FinOps visibility an urgent budget pain.",
    categories: ["AI", "Software & Dev"],
    topics: ["Artificial Intelligence", "Developer Tools"],
    novelty: 75,
    feasibility: 85,
    marketSignal: 85,
    model: "groq/qwen/qwen3.8-27b",
    generatedAt: now - 3_600_000,
  };

  const story: ReportEvent = {
    id: "verge-pqc",
    source: "verge",
    title: "NSA urges immediate migration to post-quantum cryptography",
    url: "https://theverge.com/pqc",
    publishedAt: now - 3_600_000,
    who: "NSA",
    what: "Issued post-quantum migration advisory",
    when: "Dec 3, 2026",
    where: "US",
    why: "AI cryptanalysis advances shorten migration timelines",
    how: "Joint guidance with cloud providers",
    summary: "NSA and cloud providers urge immediate NIST post-quantum adoption.",
    contentBasis: "rss-excerpt",
    impacts: ["Technology"],
    signals: ["Breaking"],
    topics: ["Cybersecurity"],
    categories: ["Cybersecurity"],
    ideasWorthExploring: [],
    whatToWatch: ["Cloudflare 2027 PQC deadline"],
    enrichment: {
      summary: "NSA and major clouds pushed urgent NIST ML-KEM migration.",
      keyPoints: ["73% of browser TLS is PQC, origin certs still classical."],
      significance: "Legacy RSA/ECC certs face accelerated deprecation pressure.",
      riskAngle: "Unpatched RSA origin certificates leave long-lived encrypted data exposed.",
      opportunityAngle: "DevSecOps teams need automated PQC readiness scanners before 2027.",
      entities: ["NSA", "Cloudflare"],
      sentiment: "negative",
      impactScore: 85,
      confidence: "high",
      whatToWatch: ["Cloudflare 2027 PQC deadline"],
      model: "groq/qwen/qwen3.8-27b",
      generatedAt: now - 3_600_000,
    },
  };
  const detIdea = buildDeterministicVentureIdea(story);

  assert.equal(isStubIdea(llmIdea), false);
  const kept = upgradeIdeaQuality(llmIdea);
  assert.equal(kept.title, "Devin Cost Auditor");
  assert.equal(kept.description, llmIdea.description);

  assert.equal(/^productize:/i.test(detIdea.title), false);
  assert.match(detIdea.title, /PQC Readiness/i);

  const llmScore = ideaConvictionScore(kept, now);
  const detScore = ideaConvictionScore(detIdea, now);
  assert.ok(llmScore > detScore, `Expected LLM (${llmScore}) > deterministic (${detScore})`);
});
