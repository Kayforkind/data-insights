import { test } from "node:test";
import assert from "node:assert/strict";
import { inflateRawSync } from "node:zlib";
import { listExecutionKits, getExecutionKit } from "./kits/registry";
import { computeKitSimulation, clampSimulatorInput } from "./kits/simulation";
import {
  compileKitBundleZip,
  compileKitWorkbookXlsx,
  compileEvalJsonl,
  compileSingleArtifact,
} from "./kits/compileArtifacts";
import { GET as getKitsApi } from "../app/api/kits/route";
import { POST as postStressTest } from "../app/api/kits/[slug]/stress-test/route";

/** Minimal PKZIP entry reader to verify generated .xlsx and .zip archives are structurally valid. */
function readZipEntries(buf: Uint8Array): Map<string, Buffer> {
  const b = Buffer.from(buf);
  const out = new Map<string, Buffer>();
  let offset = 0;
  while (offset + 30 <= b.length && b.readUInt32LE(offset) === 0x04034b50) {
    const method = b.readUInt16LE(offset + 8);
    const compSize = b.readUInt32LE(offset + 18);
    const nameLen = b.readUInt16LE(offset + 26);
    const extraLen = b.readUInt16LE(offset + 28);
    const name = b.subarray(offset + 30, offset + 30 + nameLen).toString("utf8");
    const dataStart = offset + 30 + nameLen + extraLen;
    const raw = b.subarray(dataStart, dataStart + compSize);
    const payload = method === 8 ? inflateRawSync(raw) : Buffer.from(raw);
    out.set(name, payload);
    offset = dataStart + compSize;
  }
  return out;
}

test("All 6 Execution Kits (Flagship #1 + Batch #1) pass >= 85/100 completeness gate with verified depth", () => {
  const kits = listExecutionKits();
  assert.equal(kits.length, 6, "Expected Flagship #1 + 5 Batch #1 kits");

  const seenSlugs = new Set<string>();
  for (const kit of kits) {
    assert.ok(!seenSlugs.has(kit.slug), `Duplicate kit slug: ${kit.slug}`);
    seenSlugs.add(kit.slug);
    assert.ok(kit.completenessScore >= 85, `${kit.slug} completenessScore below 85`);
    assert.ok(kit.challengedClaims.length >= 12, `${kit.slug} must have >=12 challenged claims`);
    assert.ok(kit.directory.length >= 20, `${kit.slug} must have >=20 verified entities`);
    assert.ok(kit.contractRedlines.length >= 7, `${kit.slug} must have >=7 contract redlines`);
    assert.ok(kit.outreachTemplates.length >= 3, `${kit.slug} must have >=3 outreach templates`);
    assert.ok(kit.roadmap.length >= 5, `${kit.slug} must have >=5 roadmap milestones`);
    assert.ok(kit.creatorHooks.length >= 8, `${kit.slug} must have >=8 creator hooks`);
    assert.ok(kit.documentaryOutline.length >= 6, `${kit.slug} must have >=6 documentary acts`);
    assert.ok(kit.evalScenarios.length >= 16, `${kit.slug} must have >=16 clean-room evals`);
    assert.ok(
      kit.directory.every((d) => d.url.startsWith("https://") && d.httpVerified),
      `${kit.slug} has unverified or non-HTTPS directory URL`,
    );
  }
});

test("computeKitSimulation models diaspora RPM arbitrage and 180-day cash-flow trough accurately", () => {
  const kit = getExecutionKit("pakistan-drama-ott-studio-economics")!;
  const wf = computeKitSimulation({ ...kit.simulatorDefaults, dealModel: "work-for-hire-tv" });
  const hy = computeKitSimulation({ ...kit.simulatorDefaults, dealModel: "hybrid-digital-retained" });
  const yt = computeKitSimulation({
    ...kit.simulatorDefaults,
    episodes: 16,
    productionTier: "lean-digital",
    dealModel: "diaspora-youtube-first",
    diasporaViewSharePct: 28,
  });

  // Prime-time 30 eps at PKR 3.2M = PKR 9.6 crore (~$341k USD)
  assert.equal(wf.totalBudgetPkr, 96_000_000);
  assert.ok(wf.totalBudgetUsd > 330_000 && wf.totalBudgetUsd < 355_000);
  // Work-for-hire captures $0 YouTube and faces massive working-capital trough
  assert.equal(wf.revenueUsd.diasporaYoutube, 0);
  assert.ok(wf.peakCashTroughUsd > 250_000);
  // Hybrid beats Work-for-Hire dramatically due to diaspora YouTube + MENA dubbing
  assert.ok(hy.netProfitUsd > wf.netProfitUsd + 150_000);
  assert.ok(hy.revenueUsd.diasporaYoutube > hy.revenueUsd.domesticYoutube * 3);
  // Lean diaspora-first requires dramatically less working capital
  assert.ok(yt.totalBudgetUsd < 110_000);
  assert.equal(yt.monthlyCashFlow.length, 9);

  // Clamp guard stays safe on hostile inputs
  const clamped = clampSimulatorInput({ episodes: 9999, diasporaViewSharePct: -50 }, kit.simulatorDefaults);
  assert.equal(clamped.episodes, 60);
  assert.equal(clamped.diasporaViewSharePct, 5);
});

test("compileKitWorkbookXlsx builds a valid 4-sheet OpenXML .xlsx with real Excel <f> formulas", () => {
  const kit = getExecutionKit("pakistan-drama-ott-studio-economics")!;
  const bytes = compileKitWorkbookXlsx(kit);
  assert.equal(bytes[0], 0x50); // 'P'
  assert.equal(bytes[1], 0x4b); // 'K'

  const entries = readZipEntries(bytes);
  assert.ok(entries.has("[Content_Types].xml"));
  assert.ok(entries.has("xl/workbook.xml"));
  assert.ok(entries.has("xl/styles.xml"));
  assert.ok(entries.has("xl/worksheets/sheet1.xml"));
  assert.ok(entries.has("xl/worksheets/sheet2.xml"));
  assert.ok(entries.has("xl/worksheets/sheet3.xml"));
  assert.ok(entries.has("xl/worksheets/sheet4.xml"));

  const sheet1 = entries.get("xl/worksheets/sheet1.xml")!.toString("utf8");
  const sheet2 = entries.get("xl/worksheets/sheet2.xml")!.toString("utf8");
  assert.match(sheet1, /<f>SUM\(C13:C17\)<\/f>/);
  assert.match(sheet1, /<f>C25-C26-C18<\/f>/);
  assert.match(sheet2, /<f>MIN\(E2:E10\)<\/f>/);
});

test("compileKitBundleZip packs all 7 folders cleanly with valid JSONL and SVG charts", () => {
  const kit = getExecutionKit("pakistan-drama-ott-studio-economics")!;
  const zipBytes = compileKitBundleZip(kit);
  const entries = readZipEntries(zipBytes);
  assert.ok(entries.has("README.md"));
  assert.ok(entries.has("01-financial-model/pakistan-drama-ott-pnl-simulator.xlsx"));
  assert.ok(entries.has("02-vetted-directory/pakistan-media-ecosystem-directory.csv"));
  assert.ok(entries.has("03-contract-shield/anti-trap-deal-memo-and-redlines.md"));
  assert.ok(entries.has("04-master-dossier/internet-challenged-master-dossier.md"));
  assert.ok(entries.has("05-execution-roadmap/90-day-production-launch-roadmap.csv"));
  assert.ok(entries.has("06-creator-media-pack/diaspora-vs-domestic-rpm-chart.svg"));
  assert.ok(entries.has("06-creator-media-pack/180-day-cash-trough-chart.svg"));
  assert.ok(entries.has("07-ai-agent-pack/SKILL.md"));
  assert.ok(entries.has("07-ai-agent-pack/pakistan-media-economics-evals.jsonl"));

  const lines = compileEvalJsonl(kit).trim().split("\n");
  assert.equal(lines.length, kit.evalScenarios.length);
  for (const line of lines) {
    const parsed = JSON.parse(line) as { id: string; prompt: string; ground_truth_facts: string[] };
    assert.ok(parsed.id && parsed.prompt && parsed.ground_truth_facts.length >= 2);
  }

  const chart = compileSingleArtifact(kit, "chart-rpm");
  assert.match(Buffer.from(chart.bytes).toString("utf8"), /<svg /);
});

test("compileKitWorkbookXlsx and compileKitBundleZip produce valid 4-sheet formulas and 10-file bundles for ALL 6 kits", () => {
  for (const kit of listExecutionKits()) {
    const xlsxBytes = compileKitWorkbookXlsx(kit);
    assert.equal(xlsxBytes[0], 0x50, `${kit.slug} xlsx missing PK header`);
    assert.equal(xlsxBytes[1], 0x4b, `${kit.slug} xlsx missing PK header`);
    const xEntries = readZipEntries(xlsxBytes);
    assert.ok(xEntries.has("[Content_Types].xml"));
    assert.ok(xEntries.has("xl/worksheets/sheet1.xml"));
    assert.ok(xEntries.has("xl/worksheets/sheet2.xml"));
    assert.ok(xEntries.has("xl/worksheets/sheet3.xml"));
    assert.ok(xEntries.has("xl/worksheets/sheet4.xml"));

    const sheet1 = xEntries.get("xl/worksheets/sheet1.xml")!.toString("utf8");
    const sheet2 = xEntries.get("xl/worksheets/sheet2.xml")!.toString("utf8");
    assert.match(sheet1, /<f>SUM\(/, `${kit.slug} sheet1 missing SUM formula`);
    assert.match(sheet2, /<f>MIN\(E2:E10\)<\/f>/, `${kit.slug} sheet2 missing MIN trough formula`);

    const zipBytes = compileKitBundleZip(kit);
    const zEntries = readZipEntries(zipBytes);
    assert.equal(zEntries.size, 10, `${kit.slug} bundle should contain 10 entries`);
    assert.ok(zEntries.has("README.md"));
    assert.ok(zEntries.has("07-ai-agent-pack/SKILL.md"));

    const lines = compileEvalJsonl(kit).trim().split("\n");
    assert.equal(lines.length, kit.evalScenarios.length);
    for (const line of lines) {
      const parsed = JSON.parse(line) as { id: string; prompt: string; ground_truth_facts: string[] };
      assert.ok(parsed.id && parsed.prompt && parsed.ground_truth_facts.length >= 2);
    }

    const chart = compileSingleArtifact(kit, "chart-rpm");
    assert.match(Buffer.from(chart.bytes).toString("utf8"), /<svg /);
    const cashChart = compileSingleArtifact(kit, "chart-cashflow");
    assert.match(Buffer.from(cashChart.bytes).toString("utf8"), /<svg /);
  }
});

test("/api/kits and POST /api/kits/[slug]/stress-test enforce admin auth across Flagship + Batch #1 Archetype Kits", async () => {
  const prevAdminToken = process.env.ADMIN_TOKEN;
  process.env.ADMIN_TOKEN = "unit-test-secret";
  try {
    const unauthListRes = await getKitsApi(new Request("https://insights.navigatorslab.com/api/kits"));
    assert.equal(unauthListRes.status, 401);

    const listRes = await getKitsApi(
      new Request("https://insights.navigatorslab.com/api/kits", {
        headers: { "x-admin-token": "unit-test-secret" },
      }),
    );
    assert.equal(listRes.status, 200);
    assert.equal(listRes.headers.get("cache-control"), "private, no-store");
    const listData = (await listRes.json()) as { kits: { slug: string; url: string }[] };
    const flagship = listData.kits.find((k) => k.slug === "pakistan-drama-ott-studio-economics");
    assert.ok(flagship);
    assert.match(flagship.url, /\/admin\/kits\/pakistan-drama-ott-studio-economics$/);

    const unauthStressRes = await postStressTest(
      new Request(
        "https://insights.navigatorslab.com/api/kits/pakistan-drama-ott-studio-economics/stress-test",
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-forwarded-for": "198.51.100.41" },
          body: JSON.stringify({ availableCashUsd: 100_000 }),
        },
      ),
      { params: Promise.resolve({ slug: "pakistan-drama-ott-studio-economics" }) },
    );
    assert.equal(unauthStressRes.status, 401);

    const stressReq = new Request(
      "https://insights.navigatorslab.com/api/kits/pakistan-drama-ott-studio-economics/stress-test",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": "198.51.100.42",
          cookie: "nav_admin=unit-test-secret",
        },
        body: JSON.stringify({
          availableCashUsd: 100_000,
          episodes: 30,
          productionTier: "standard-primetime",
          dealModel: "work-for-hire-tv",
          receivableDelayDays: 150,
        }),
      },
    );
    const stressRes = await postStressTest(stressReq, {
      params: Promise.resolve({ slug: "pakistan-drama-ott-studio-economics" }),
    });
    assert.equal(stressRes.status, 200);
    const report = (await stressRes.json()) as {
      verdict: string;
      cashGapUsd: number;
      redFlags: string[];
      recommendedMoves: string[];
    };
    assert.equal(report.verdict, "RESTRUCTURE");
    assert.ok(report.cashGapUsd > 150_000);
    assert.ok(report.redFlags.length >= 2);
    assert.ok(report.recommendedMoves.length >= 2);

    // Verify parameterized Archetype Kit stress-test (VP Engineering Turnaround)
    const vpStressRes = await postStressTest(
      new Request(
        "https://insights.navigatorslab.com/api/kits/vp-engineering-90-day-ai-turnaround/stress-test",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-forwarded-for": "198.51.100.43",
            cookie: "nav_admin=unit-test-secret",
          },
          body: JSON.stringify({
            availableCashUsd: 500_000,
            modelOption: "model-a",
            tierOption: "tier-2",
            volumeUnits: 40,
            unitYieldUsd: 190_000,
            efficiencyOrMixPct: 35,
            receivableDelayDays: 105,
            upfrontBufferOrOffsetUsd: 50_000,
          }),
        },
      ),
      { params: Promise.resolve({ slug: "vp-engineering-90-day-ai-turnaround" }) },
    );
    assert.equal(vpStressRes.status, 200);
    const vpReport = (await vpStressRes.json()) as {
      verdict: string;
      redFlags: string[];
      recommendedMoves: string[];
    };
    assert.equal(vpReport.verdict, "RESTRUCTURE");
    assert.ok(vpReport.redFlags.length >= 3);
    assert.ok(vpReport.recommendedMoves.length >= 2);

    // Verify UAE Free-Zone QFZP 5% breach detection
    const uaeStressRes = await postStressTest(
      new Request(
        "https://insights.navigatorslab.com/api/kits/uae-dubai-freezone-banking-tax-kit/stress-test",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-forwarded-for": "198.51.100.44",
            cookie: "nav_admin=unit-test-secret",
          },
          body: JSON.stringify({
            availableCashUsd: 180_000,
            modelOption: "model-c",
            tierOption: "tier-2",
            volumeUnits: 14,
            unitYieldUsd: 34_000,
            efficiencyOrMixPct: 98,
            receivableDelayDays: 30,
            upfrontBufferOrOffsetUsd: 60_000,
          }),
        },
      ),
      { params: Promise.resolve({ slug: "uae-dubai-freezone-banking-tax-kit" }) },
    );
    assert.equal(uaeStressRes.status, 200);
    const uaeReport = (await uaeStressRes.json()) as { verdict: string; cashGapUsd: number };
    assert.equal(uaeReport.verdict, "GO");
    assert.equal(uaeReport.cashGapUsd, 0);
  } finally {
    if (prevAdminToken === undefined) {
      delete process.env.ADMIN_TOKEN;
    } else {
      process.env.ADMIN_TOKEN = prevAdminToken;
    }
  }
});
