import test from "node:test";
import assert from "node:assert/strict";
import { SOURCES, type GeneratedIdea, type ReportEvent } from "./types";
import type { IngestionRunRecord } from "./rawLog";
import {
  PIPELINE_STAGES,
  SOURCE_IMPROVEMENT_PLAN,
  TREND_WIRE_COLLECTORS,
  computeSourceRoi,
  summarizeSourceAudit,
} from "./adminProcessAudit";

test("summarizeSourceAudit reports all 120 sources as untried when no runs exist", () => {
  const summary = summarizeSourceAudit([]);
  assert.equal(summary.totalConfigured, Object.keys(SOURCES).length);
  assert.equal(summary.totalConfigured, 120);
  assert.equal(summary.runsAnalyzed, 0);
  assert.equal(summary.untriedCount, 120);
  assert.equal(summary.healthyCount, 0);
  assert.equal(summary.degradedCount, 0);
  assert.equal(summary.failingCount, 0);
});

test("summarizeSourceAudit classifies healthy, degraded, and failing sources accurately", () => {
  const runs: IngestionRunRecord[] = [
    {
      at: 1000,
      sample: [],
      sources: [
        { id: "hackernews", ok: true, items: 15 },
        { id: "arxiv-ai", ok: true, items: 12, notModified: false },
        { id: "gen-biotech", ok: false, items: 0, error: "403 Forbidden" },
      ],
    },
    {
      at: 2000,
      sample: [],
      sources: [
        { id: "hackernews", ok: true, items: 15 },
        { id: "arxiv-ai", ok: false, items: 0, error: "403 Forbidden" },
        { id: "gen-biotech", ok: false, items: 0, error: "403 Forbidden" },
      ],
    },
  ];

  const summary = summarizeSourceAudit(runs, { hackernews: 42, "arxiv-ai": 36 });
  assert.equal(summary.runsAnalyzed, 2);
  assert.equal(summary.windowSpanHours, 0);
  assert.equal(summary.healthyCount, 1);
  assert.equal(summary.degradedCount, 1);
  assert.equal(summary.failingCount, 1);
  assert.equal(summary.untriedCount, 117);

  // Failing sorts first, degraded second, healthy third.
  assert.equal(summary.rows[0]?.id, "gen-biotech");
  assert.equal(summary.rows[0]?.status, "failing");
  assert.equal(summary.rows[0]?.successPct, 0);
  assert.equal(summary.rows[0]?.lastError, "403 Forbidden");
  assert.equal(summary.rows[0]?.archivedCount, 0);

  assert.equal(summary.rows[1]?.id, "arxiv-ai");
  assert.equal(summary.rows[1]?.status, "degraded");
  assert.equal(summary.rows[1]?.successPct, 50);
  assert.equal(summary.rows[1]?.itemsFetched, 12);
  assert.equal(summary.rows[1]?.archivedCount, 36);

  assert.equal(summary.rows[2]?.id, "hackernews");
  assert.equal(summary.rows[2]?.status, "healthy");
  assert.equal(summary.rows[2]?.successPct, 100);
  assert.equal(summary.rows[2]?.itemsFetched, 30);
  assert.equal(summary.rows[2]?.archivedCount, 42);
});

test("computeSourceRoi attributes high-impact stories, high-conviction ideas, and reactions", () => {
  const stories: ReportEvent[] = [
    {
      id: "cisa-1",
      source: "cisa-kev",
      title: "CVE-2026-9999 active exploit",
      url: "https://nvd.nist.gov/vuln/detail/CVE-2026-9999",
      publishedAt: 1000,
      who: "CISA",
      what: "CVE",
      when: "now",
      where: "US",
      why: "active exploit",
      how: "advisory",
      summary: "Active exploit.",
      contentBasis: "api-metadata",
      impacts: ["Information Security"],
      signals: ["cve"],
      ideasWorthExploring: [],
      whatToWatch: [],
      topics: ["Cybersecurity"],
      alsoOn: ["bleepingcomputer"],
      enrichment: {
        summary: "Critical active exploit in enterprise VPNs.",
        keyPoints: ["Patch immediately"],
        significance: "Forces 21-day federal remediation.",
        entities: ["CISA"],
        sentiment: "negative",
        impactScore: 92,
        confidence: "high",
        whatToWatch: ["Patch adoption"],
        model: "groq/llama",
        generatedAt: 1000,
      },
    },
  ];
  const ideas: GeneratedIdea[] = [
    {
      id: "idea-1",
      storyId: "cisa-1",
      storyTitle: "CVE-2026-9999 active exploit",
      title: "KEV Patch SLA Radar",
      problem: "Security teams miss federal CISA KEV remediation deadlines across SaaS appliances.",
      inspiration: "CISA added CVE-2026-9999 with a 21-day mandatory patch deadline.",
      description: "Automated CISA KEV asset-to-SLA tracker that alerts CISOs and MSPs daily.",
      audience: "MSSP directors and mid-market CISOs",
      approach: "2-week MVP ingesting CISA KEV JSON and matching SBOM inventories.",
      whyNow: "Zero-day exploitation volume surged this quarter.",
      categories: ["Cybersecurity"],
      topics: ["Cybersecurity"],
      novelty: 88,
      feasibility: 90,
      marketSignal: 92,
      model: "groq/llama",
      generatedAt: 1000,
    },
  ];
  const roi = computeSourceRoi(stories, ideas, { "cisa-1": { like: 3, insight: 2, spark: 1 } });
  const cisa = roi.find((r) => r.id === "cisa-kev");
  const bleeping = roi.find((r) => r.id === "bleepingcomputer");
  assert.ok(cisa);
  assert.equal(cisa.archivedStories, 1);
  assert.equal(cisa.highImpactStories, 1);
  assert.equal(cisa.ideasSparked, 1);
  assert.equal(cisa.highConvictionIdeas, 1);
  assert.equal(cisa.readerReactions, 6);
  assert.equal(roi[0]?.id, "cisa-kev");
  assert.equal(bleeping?.corroborations, 1);
});

test("process flow blueprint constants cover all 6 stages, 8 wire collectors, and shipped P0-P4 roadmap", () => {
  assert.equal(PIPELINE_STAGES.length, 6);
  assert.equal(TREND_WIRE_COLLECTORS.length, 8);
  assert.deepEqual(
    SOURCE_IMPROVEMENT_PLAN.map((p) => p.priority),
    ["P0", "P1", "P2", "P3", "P4"],
  );
  assert.ok(SOURCE_IMPROVEMENT_PLAN.every((p) => p.status === "shipped"));
});
