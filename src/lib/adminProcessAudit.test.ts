import test from "node:test";
import assert from "node:assert/strict";
import { SOURCES } from "./types";
import type { IngestionRunRecord } from "./rawLog";
import {
  PIPELINE_STAGES,
  SOURCE_IMPROVEMENT_PLAN,
  TREND_WIRE_COLLECTORS,
  summarizeSourceAudit,
} from "./adminProcessAudit";

test("summarizeSourceAudit reports all 20 sources as untried when no runs exist", () => {
  const summary = summarizeSourceAudit([]);
  assert.equal(summary.totalConfigured, Object.keys(SOURCES).length);
  assert.equal(summary.totalConfigured, 20);
  assert.equal(summary.runsAnalyzed, 0);
  assert.equal(summary.untriedCount, 20);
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
        { id: "fiercebiotech", ok: false, items: 0, error: "403 Forbidden" },
      ],
    },
    {
      at: 2000,
      sample: [],
      sources: [
        { id: "hackernews", ok: true, items: 15 },
        { id: "arxiv-ai", ok: false, items: 0, error: "403 Forbidden" },
        { id: "fiercebiotech", ok: false, items: 0, error: "403 Forbidden" },
      ],
    },
  ];

  const summary = summarizeSourceAudit(runs);
  assert.equal(summary.runsAnalyzed, 2);
  assert.equal(summary.healthyCount, 1);
  assert.equal(summary.degradedCount, 1);
  assert.equal(summary.failingCount, 1);
  assert.equal(summary.untriedCount, 17);

  // Failing sorts first, degraded second, healthy third.
  assert.equal(summary.rows[0]?.id, "fiercebiotech");
  assert.equal(summary.rows[0]?.status, "failing");
  assert.equal(summary.rows[0]?.successPct, 0);
  assert.equal(summary.rows[0]?.lastError, "403 Forbidden");

  assert.equal(summary.rows[1]?.id, "arxiv-ai");
  assert.equal(summary.rows[1]?.status, "degraded");
  assert.equal(summary.rows[1]?.successPct, 50);
  assert.equal(summary.rows[1]?.itemsFetched, 12);

  assert.equal(summary.rows[2]?.id, "hackernews");
  assert.equal(summary.rows[2]?.status, "healthy");
  assert.equal(summary.rows[2]?.successPct, 100);
  assert.equal(summary.rows[2]?.itemsFetched, 30);
});

test("process flow blueprint constants cover all 6 stages, 8 wire collectors, and P0-P4 roadmap", () => {
  assert.equal(PIPELINE_STAGES.length, 6);
  assert.equal(TREND_WIRE_COLLECTORS.length, 8);
  assert.deepEqual(
    SOURCE_IMPROVEMENT_PLAN.map((p) => p.priority),
    ["P0", "P1", "P2", "P3", "P4"],
  );
});
