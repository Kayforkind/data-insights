import type { ExecutionKit, GenericSimulatorInput, SimulatorInput } from "./types";
import { computeKitSimulation, DIASPORA_T1_RPM_USD, DOMESTIC_PK_RPM_USD } from "./simulation";
import { computeGenericSimulation } from "./archetypeSimulator";
import {
  buildWorkbookXlsx,
  buildZipArchive,
  type XlsxSheetSpec,
  type ZipEntryInput,
} from "./xlsxAndZipBuilder";

export type KitArtifactKey =
  | "bundle"
  | "xlsx"
  | "directory"
  | "redlines"
  | "dossier"
  | "roadmap"
  | "chart-rpm"
  | "chart-cashflow"
  | "skill"
  | "evals";

export interface CompiledArtifact {
  filename: string;
  contentType: string;
  bytes: Uint8Array;
}

function csvCell(raw: string | number | boolean): string {
  const s = String(raw ?? "");
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function escXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Generic 4-sheet OpenXML `.xlsx` builder with live recalculating Excel formulas for Archetype Kits. */
function compileGenericKitWorkbookXlsx(
  kit: ExecutionKit,
  customGenericInput?: GenericSimulatorInput,
): Uint8Array {
  const spec = kit.archetypeSpec!;
  const inp = customGenericInput ?? spec.defaults;
  const sim = computeGenericSimulation(inp, spec);
  const modelA = computeGenericSimulation({ ...inp, modelOption: "model-a" }, spec);
  const modelB = computeGenericSimulation({ ...inp, modelOption: "model-b" }, spec);
  const modelC = computeGenericSimulation({ ...inp, modelOption: "model-c" }, spec);

  const sheet1: XlsxSheetSpec = {
    name: "P&L & Unit Economics",
    colWidths: [44, 20, 22, 46],
    rows: [
      [
        { value: `${kit.title} — Financial Model`, style: "header" },
        { value: "Input / Value", style: "header" },
        { value: "Formula Output", style: "header" },
        { value: "Benchmark & Source Notes", style: "header" },
      ],
      [
        { value: "EDITABLE ASSUMPTIONS", style: "section" },
        { value: "", style: "section" },
        { value: "", style: "section" },
        { value: "Modify Column B cells in Excel / Google Sheets to recalculate", style: "section" },
      ],
      [spec.sliders.volumeUnits.label, { value: inp.volumeUnits, style: "int" }, { value: spec.sliders.volumeUnits.unitSuffix }, "Primary operating volume over 9-month execution horizon"],
      ["Loaded Unit Cost (USD)", { value: sim.unitCostUsd, style: "usd" }, { formula: "B3*B4", value: sim.totalBudgetUsd, style: "usd" }, `Selected tier & structure (${inp.tierOption} / ${inp.modelOption})`],
      [spec.sliders.unitYieldUsd.label, { value: inp.unitYieldUsd, style: "usd" }, { formula: "B3*B5", value: Math.round(inp.volumeUnits * inp.unitYieldUsd), style: "usd" }, "Baseline gross economic yield before structure & mix"],
      [spec.sliders.efficiencyOrMixPct.label, { value: inp.efficiencyOrMixPct / 100, style: "pct" }, { value: sim.effectiveLeakagePct / 100, style: "pct" }, "Column C = Effective Tax / Tariff / COGS / Denial Leakage Rate"],
      [spec.sliders.receivableDelayDays.label, { value: inp.receivableDelayDays, style: "int" }, { value: "Days" }, "Working-capital cash settlement lag modeled on Sheet 2"],
      [spec.sliders.upfrontBufferOrOffsetUsd.label, { value: inp.upfrontBufferOrOffsetUsd, style: "usd" }, { value: sim.revenueLines[3].amountUsd, style: "usd" }, "Net upfront buffer / offset captured in Months 1 & 3"],
      [
        { value: "PROGRAM / OPERATING COST BREAKDOWN", style: "section" },
        { value: "Cost Share", style: "section" },
        { value: "USD Formula Output", style: "section" },
        { value: "Operational Notes", style: "section" },
      ],
      ...spec.costSplit.map((c, idx) => [
        c.label,
        { value: c.share, style: "pct" as const },
        { formula: `B3*B4*B${10 + idx}`, value: sim.costLines[idx].amountUsd, style: "usd" as const },
        c.note,
      ]),
      [
        "TOTAL OPERATING / PROGRAM COST",
        { formula: "SUM(B10:B14)", value: 1, style: "pct" },
        { formula: "SUM(C10:C14)", value: sim.totalBudgetUsd, style: "usdBold" },
        "Front-loaded cash outlay across Months 1–5",
      ],
      [
        { value: "PROJECTED GROSS REVENUE / VALUE & NET P&L", style: "section" },
        { value: "Stream", style: "section" },
        { value: "USD Output", style: "section" },
        { value: "Settlement & Value Mechanics", style: "section" },
      ],
      [sim.revenueLines[0].label, { value: "Core" }, { value: sim.revenueLines[0].amountUsd, style: "usd" }, sim.revenueLines[0].note],
      [sim.revenueLines[1].label, { value: "Mix Premium" }, { value: sim.revenueLines[1].amountUsd, style: "usd" }, sim.revenueLines[1].note],
      [sim.revenueLines[2].label, { value: "Expansion" }, { value: sim.revenueLines[2].amountUsd, style: "usd" }, sim.revenueLines[2].note],
      [sim.revenueLines[3].label, { value: "Upfront Offset" }, { value: sim.revenueLines[3].amountUsd, style: "usd" }, sim.revenueLines[3].note],
      [
        "GROSS REVENUE / ECONOMIC VALUE",
        { value: "Total" },
        { formula: "SUM(C17:C20)", value: sim.grossRevenueUsd, style: "usdBold" },
        "Combined 9-month operating revenue and offsets",
      ],
      [
        `Less: ${spec.kpiLabels.leakageLabel}`,
        { formula: "C6", value: sim.effectiveLeakagePct / 100, style: "pct" },
        { formula: "(C17+C18+C19)*C6", value: sim.leakageUsd, style: "usd" },
        "Effective leakage across tax, tariff, denial, or token COGS",
      ],
      [
        "NET OPERATING PROFIT",
        { value: "Formula →" },
        { formula: "C21-C22-C15", value: sim.netProfitUsd, style: "usdBold" },
        "Net profit after program CapEx/OpEx and structural leakage",
      ],
      [
        "NET OPERATING MARGIN (%)",
        { value: "Formula →" },
        { formula: "IF(C21>0,C23/C21,0)", value: sim.netMarginPct / 100, style: "pct" },
        "Target >= 20% buffer to survive execution & macro variance",
      ],
    ],
  };

  const cashRows: XlsxSheetSpec["rows"] = [
    [
      { value: "Month", style: "header" },
      { value: "Operating Outflow (USD)", style: "header" },
      { value: "Settled Cash Inflow (USD)", style: "header" },
      { value: "Monthly Net Cash (USD)", style: "header" },
      { value: "Cumulative Cash Position (USD)", style: "header" },
    ],
    ...sim.monthlyCashFlow.map((pt, idx) => {
      const r = idx + 2;
      const cumFormula = idx === 0 ? `D${r}` : `E${r - 1}+D${r}`;
      return [
        pt.label,
        { value: pt.outflowUsd, style: "usd" as const },
        { value: pt.inflowUsd, style: "usd" as const },
        { formula: `C${r}-B${r}`, value: pt.inflowUsd - pt.outflowUsd, style: "usd" as const },
        { formula: cumFormula, value: pt.cumulativeCashUsd, style: "usdBold" as const },
      ];
    }),
    [
      { value: "PEAK WORKING-CAPITAL TROUGH (MINIMUM CASH REQUIRED)", style: "section" },
      { formula: "SUM(B2:B10)", value: sim.totalBudgetUsd, style: "usdBold" },
      { formula: "SUM(C2:C10)", value: sim.monthlyCashFlow.reduce((a, b) => a + b.inflowUsd, 0), style: "usdBold" },
      { value: "Worst Month Trough →", style: "section" },
      { formula: "MIN(E2:E10)", value: -sim.peakCashTroughUsd, style: "usdBold" },
    ],
  ];

  const sheet2: XlsxSheetSpec = {
    name: "180-Day Cash Trough",
    colWidths: [34, 24, 24, 24, 28],
    rows: cashRows,
  };

  const sheet3: XlsxSheetSpec = {
    name: "3-Scenario Sensitivity",
    colWidths: [36, 28, 28, 28],
    rows: [
      [
        { value: "Financial Metric", style: "header" },
        { value: `A: ${spec.models[0].label}`, style: "header" },
        { value: `B: ${spec.models[1].label}`, style: "header" },
        { value: `C: ${spec.models[2].label}`, style: "header" },
      ],
      ["Total Cost / Budget (USD)", { value: modelA.totalBudgetUsd, style: "usd" }, { value: modelB.totalBudgetUsd, style: "usd" }, { value: modelC.totalBudgetUsd, style: "usd" }],
      ["Gross Revenue / Value (USD)", { value: modelA.grossRevenueUsd, style: "usd" }, { value: modelB.grossRevenueUsd, style: "usd" }, { value: modelC.grossRevenueUsd, style: "usd" }],
      [spec.kpiLabels.leakageLabel, { value: modelA.leakageUsd, style: "usd" }, { value: modelB.leakageUsd, style: "usd" }, { value: modelC.leakageUsd, style: "usd" }],
      ["Net Operating Profit (USD)", { formula: "B3-B4-B2", value: modelA.netProfitUsd, style: "usdBold" }, { formula: "C3-C4-C2", value: modelB.netProfitUsd, style: "usdBold" }, { formula: "D3-D4-D2", value: modelC.netProfitUsd, style: "usdBold" }],
      ["Net Operating Margin (%)", { formula: "IF(B3>0,B5/B3,0)", value: modelA.netMarginPct / 100, style: "pct" }, { formula: "IF(C3>0,C5/C3,0)", value: modelB.netMarginPct / 100, style: "pct" }, { formula: "IF(D3>0,D5/D3,0)", value: modelC.netMarginPct / 100, style: "pct" }],
      ["Peak Working-Capital Trough (USD)", { value: modelA.peakCashTroughUsd, style: "usdBold" }, { value: modelB.peakCashTroughUsd, style: "usdBold" }, { value: modelC.peakCashTroughUsd, style: "usdBold" }],
      ["Break-Even Volume Units", { value: modelA.breakEvenUnits, style: "int" }, { value: modelB.breakEvenUnits, style: "int" }, { value: modelC.breakEvenUnits, style: "int" }],
    ],
  };

  const sheet4: XlsxSheetSpec = {
    name: "Vetted Directory",
    colWidths: [34, 24, 20, 40, 44, 44],
    rows: [
      [
        { value: "Entity Name", style: "header" },
        { value: "Category", style: "header" },
        { value: "City / Region", style: "header" },
        { value: "Verified URL", style: "header" },
        { value: "Role / Typical Deal", style: "header" },
        { value: "Recommended Outreach Angle", style: "header" },
      ],
      ...kit.directory.map((d) => [
        d.name,
        d.category,
        d.cityOrRegion,
        d.url,
        d.typicalDealOrRole,
        d.outreachAngle,
      ]),
    ],
  };

  return buildWorkbookXlsx([sheet1, sheet2, sheet3, sheet4]);
}

/** Tab 1–4 genuine OpenXML `.xlsx` workbook with real recalculating Excel formulas. */
export function compileKitWorkbookXlsx(
  kit: ExecutionKit,
  customInput?: SimulatorInput,
  customGenericInput?: GenericSimulatorInput,
): Uint8Array {
  if (kit.archetypeSpec) {
    return compileGenericKitWorkbookXlsx(kit, customGenericInput);
  }
  const inp = customInput ?? kit.simulatorDefaults;
  const sim = computeKitSimulation(inp);
  const workForHire = computeKitSimulation({ ...inp, dealModel: "work-for-hire-tv" });
  const hybrid = computeKitSimulation({ ...inp, dealModel: "hybrid-digital-retained" });
  const diasporaFirst = computeKitSimulation({
    ...inp,
    episodes: Math.min(16, inp.episodes),
    productionTier: "lean-digital",
    dealModel: "diaspora-youtube-first",
    diasporaViewSharePct: Math.max(28, inp.diasporaViewSharePct),
  });

  const fx = inp.fxPkrPerUsd;
  const domesticRatio = (100 - inp.diasporaViewSharePct) / 100;
  const diasporaRatio = inp.diasporaViewSharePct / 100;

  // Sheet 1: Interactive P&L & Unit Economics with live Excel formulas
  const sheet1: XlsxSheetSpec = {
    name: "P&L & Unit Economics",
    colWidths: [42, 18, 22, 46],
    rows: [
      [
        { value: `${kit.title} — Financial Model`, style: "header" },
        { value: "Input / Value", style: "header" },
        { value: "USD / Formula Output", style: "header" },
        { value: "Benchmark & Source Notes", style: "header" },
      ],
      [
        { value: "EDITABLE ASSUMPTIONS", style: "section" },
        { value: "", style: "section" },
        { value: "", style: "section" },
        { value: "Change Column B cells in Excel/Sheets to recalculate", style: "section" },
      ],
      ["Episodes in Serial", { value: inp.episodes, style: "int" }, { value: "Count" }, "Standard prime-time serial: 26–32 eps; limited thriller: 10–16 eps"],
      ["Production Cost per Episode (PKR)", { value: sim.costPerEpisodePkr, style: "pkr" }, { formula: "B4/B5", value: sim.costPerEpisodeUsd, style: "usd" }, "Insider + trade verified: PKR 2.8M–3.5M/ep prime-time"],
      ["FX Rate (PKR per 1 USD)", { value: fx, style: "int" }, { value: "PKR/USD" }, "World Bank / SBP 2025 official rate: 281.14"],
      ["Avg YouTube Views per Episode", { value: Math.round(inp.viewsPerEpMillions * 1_000_000), style: "int" }, { formula: "B3*B6", value: Math.round(inp.episodes * inp.viewsPerEpMillions * 1_000_000), style: "int" }, "Total serial YouTube views across all episodes"],
      ["Diaspora Tier-1 View Share (UK/US/CA/UAE)", { value: diasporaRatio, style: "pct" }, { formula: "1-B7", value: domesticRatio, style: "pct" }, "Column C = Domestic Pakistan view share"],
      ["Domestic PK YouTube RPM (USD / 1k views)", { value: DOMESTIC_PK_RPM_USD, style: "usd" }, { value: DIASPORA_T1_RPM_USD, style: "usd" }, "Column C = Tier-1 UK/US/UAE Diaspora RPM ($5.50–$12 band)"],
      ["Producer Retained YouTube Share", { value: inp.dealModel === "work-for-hire-tv" ? 0 : inp.dealModel === "hybrid-digital-retained" ? 0.45 : 1.0, style: "pct" }, { formula: "(B7*C8)+(C7*B8)", value: sim.blendedYoutubeRpmUsd, style: "usd" }, "Column C = Blended YouTube RPM (USD per 1,000 views)"],
      ["FBR / SRB Effective Tax & Withholding Rate", { value: inp.withholdingTaxPct / 100, style: "pct" }, { value: inp.receivableDelayDays, style: "int" }, "Column C = Broadcaster Receivable Delay (Days)"],
      ["Upfront Brand Integrations (USD)", { value: inp.brandSponsorshipUsd, style: "usd" }, { value: sim.revenueUsd.brandIntegrations, style: "usd" }, "Producer net retained share after channel split"],
      [
        { value: "TOTAL PRODUCTION COST BREAKDOWN", style: "section" },
        { value: "PKR", style: "section" },
        { value: "USD", style: "section" },
        { value: "Industry Cost Share", style: "section" },
      ],
      ["Writer & Script Bible (14%)", { formula: "B3*B4*0.14", value: Math.round(sim.totalBudgetPkr * 0.14), style: "pkr" }, { formula: "B13/B5", value: sim.costBreakdownUsd.writerAndScript, style: "usd" }, "Lock Ep 1–12 scripts before cast booking"],
      ["Director & Lead Cast (36%)", { formula: "B3*B4*0.36", value: Math.round(sim.totalBudgetPkr * 0.36), style: "pkr" }, { formula: "B14/B5", value: sim.costBreakdownUsd.directorAndLeadCast, style: "usd" }, "Biggest driver of tier variance"],
      ["Crew, Karachi/Lahore Locations & Gear (29%)", { formula: "B3*B4*0.29", value: Math.round(sim.totalBudgetPkr * 0.29), style: "pkr" }, { formula: "B15/B5", value: sim.costBreakdownUsd.crewLocationsEquipment, style: "usd" }, "Includes generators, lighting & 4K camera package"],
      ["Post-Production, OST & M&E Stems (13%)", { formula: "B3*B4*0.13", value: Math.round(sim.totalBudgetPkr * 0.13), style: "pkr" }, { formula: "B16/B5", value: sim.costBreakdownUsd.postEditingSound, style: "usd" }, "Mandate separated M&E audio stems (<$1.5k extra)"],
      ["Compliance, PEMRA Alternates & Contingency (8%)", { formula: "B3*B4*0.08", value: Math.round(sim.totalBudgetPkr * 0.08), style: "pkr" }, { formula: "B17/B5", value: sim.costBreakdownUsd.taxAndComplianceBuffer, style: "usd" }, "Absorbs regulatory re-edits & shoot overruns"],
      ["TOTAL PRODUCTION BUDGET", { formula: "SUM(B13:B17)", value: sim.totalBudgetPkr, style: "pkrBold" }, { formula: "SUM(C13:C17)", value: sim.totalBudgetUsd, style: "usdBold" }, "Total CapEx outlay across Months 1–4"],
      [
        { value: "PROJECTED REVENUE & PRODUCER P&L", style: "section" },
        { value: "PKR Equivalent", style: "section" },
        { value: "USD", style: "section" },
        { value: "Settlement Speed & Currency", style: "section" },
      ],
      ["Broadcast Commissioning Fee", { formula: "C20*B5", value: Math.round(sim.revenueUsd.broadcastFee * fx), style: "pkr" }, { value: sim.revenueUsd.broadcastFee, style: "usd" }, "PKR — typically delayed 120–180 days"],
      ["Domestic Pakistan YouTube Share", { formula: "C21*B5", value: Math.round(sim.revenueUsd.domesticYoutube * fx), style: "pkr" }, { formula: "(C6*C7/1000)*B8*B9", value: sim.revenueUsd.domesticYoutube, style: "usd" }, "USD AdSense — 30-day settlement"],
      ["Diaspora Tier-1 YouTube Share (UK/US/UAE/CA)", { formula: "C22*B5", value: Math.round(sim.revenueUsd.diasporaYoutube * fx), style: "pkr" }, { formula: "(C6*B7/1000)*C8*B9", value: sim.revenueUsd.diasporaYoutube, style: "usd" }, "USD AdSense — primary high-RPM profit engine"],
      ["MENA / Global Non-Urdu Dubbing License", { formula: "C23*B5", value: Math.round(sim.revenueUsd.dubbingAndSyndication * fx), style: "pkr" }, { value: sim.revenueUsd.dubbingAndSyndication, style: "usd" }, "USD — requires clean M&E audio stems & IP carve-out"],
      ["Retained Brand Integrations", { formula: "C24*B5", value: Math.round(sim.revenueUsd.brandIntegrations * fx), style: "pkr" }, { value: sim.revenueUsd.brandIntegrations, style: "usd" }, "40% upfront deposit shrinks cash-flow trough"],
      ["GROSS PRODUCER REVENUE", { formula: "SUM(B20:B24)", value: Math.round(sim.revenueUsd.totalGross * fx), style: "pkrBold" }, { formula: "SUM(C20:C24)", value: sim.revenueUsd.totalGross, style: "usdBold" }, "Combined broadcast, digital, dubbing & sponsor revenue"],
      ["Less: Estimated FBR / Export Tax Leakage", { formula: "C26*B5", value: Math.round(sim.withholdingTaxUsd * fx), style: "pkr" }, { value: sim.withholdingTaxUsd, style: "usd" }, "Confirm ATL status & SBP PRC export certificates"],
      ["NET PRODUCER PROFIT", { formula: "B25-B26-B18", value: sim.netProfitPkr, style: "pkrBold" }, { formula: "C25-C26-C18", value: sim.netProfitUsd, style: "usdBold" }, "After production CapEx & tax withholding"],
      ["PRODUCER NET MARGIN (%)", { value: "Formula →" }, { formula: "IF(C25>0,C27/C25,0)", value: sim.netMarginPct / 100, style: "pct" }, "Target >25% to survive FX & schedule risk"],
    ],
  };

  // Sheet 2: 9-Month Working-Capital Cash-Trough Curve
  const cashRows: XlsxSheetSpec["rows"] = [
    [
      { value: "Month", style: "header" },
      { value: "Production Outflow (USD)", style: "header" },
      { value: "Cash Inflow Settled (USD)", style: "header" },
      { value: "Monthly Net Cash (USD)", style: "header" },
      { value: "Cumulative Cash Position (USD)", style: "header" },
      { value: "Cumulative Cash Position (PKR)", style: "header" },
    ],
    ...sim.monthlyCashFlow.map((pt, idx) => {
      const r = idx + 2;
      const cumFormula = idx === 0 ? `D${r}` : `E${r - 1}+D${r}`;
      return [
        pt.label,
        { value: pt.outflowUsd, style: "usd" as const },
        { value: pt.inflowUsd, style: "usd" as const },
        { formula: `C${r}-B${r}`, value: pt.inflowUsd - pt.outflowUsd, style: "usd" as const },
        { formula: cumFormula, value: pt.cumulativeCashUsd, style: "usdBold" as const },
        { formula: `E${r}*'P&L & Unit Economics'!B5`, value: Math.round(pt.cumulativeCashUsd * fx), style: "pkr" as const },
      ];
    }),
    [
      { value: "PEAK WORKING-CAPITAL TROUGH (MINIMUM CASH REQUIRED)", style: "section" },
      { formula: "SUM(B2:B10)", value: sim.totalBudgetUsd, style: "usdBold" },
      { formula: "SUM(C2:C10)", value: sim.monthlyCashFlow.reduce((a, b) => a + b.inflowUsd, 0), style: "usdBold" },
      { value: "Worst Month Trough →", style: "section" },
      { formula: "MIN(E2:E10)", value: -sim.peakCashTroughUsd, style: "usdBold" },
      { formula: "MIN(F2:F10)", value: -sim.peakCashTroughPkr, style: "pkrBold" },
    ],
  ];

  const sheet2: XlsxSheetSpec = {
    name: "180-Day Cash Trough",
    colWidths: [28, 22, 22, 22, 26, 26],
    rows: cashRows,
  };

  // Sheet 3: Side-by-Side Deal-Model Sensitivity
  const sheet3: XlsxSheetSpec = {
    name: "3-Scenario Sensitivity",
    colWidths: [34, 24, 24, 26],
    rows: [
      [
        { value: "Financial Metric", style: "header" },
        { value: "A: Work-for-Hire TV (Trap)", style: "header" },
        { value: "B: Hybrid Digital-Retained", style: "header" },
        { value: "C: Lean Diaspora YouTube-First", style: "header" },
      ],
      ["Episode Count", { value: workForHire.input.episodes, style: "int" }, { value: hybrid.input.episodes, style: "int" }, { value: diasporaFirst.input.episodes, style: "int" }],
      ["Total Production Budget (USD)", { value: workForHire.totalBudgetUsd, style: "usd" }, { value: hybrid.totalBudgetUsd, style: "usd" }, { value: diasporaFirst.totalBudgetUsd, style: "usd" }],
      ["Gross Revenue (USD)", { value: workForHire.revenueUsd.totalGross, style: "usd" }, { value: hybrid.revenueUsd.totalGross, style: "usd" }, { value: diasporaFirst.revenueUsd.totalGross, style: "usd" }],
      ["Diaspora YouTube Revenue (USD)", { value: workForHire.revenueUsd.diasporaYoutube, style: "usd" }, { value: hybrid.revenueUsd.diasporaYoutube, style: "usd" }, { value: diasporaFirst.revenueUsd.diasporaYoutube, style: "usd" }],
      ["MENA / Global Dubbing Tail (USD)", { value: workForHire.revenueUsd.dubbingAndSyndication, style: "usd" }, { value: hybrid.revenueUsd.dubbingAndSyndication, style: "usd" }, { value: diasporaFirst.revenueUsd.dubbingAndSyndication, style: "usd" }],
      ["Tax & Withholding Leakage (USD)", { value: workForHire.withholdingTaxUsd, style: "usd" }, { value: hybrid.withholdingTaxUsd, style: "usd" }, { value: diasporaFirst.withholdingTaxUsd, style: "usd" }],
      ["Net Producer Profit (USD)", { formula: "B4-B7-B3", value: workForHire.netProfitUsd, style: "usdBold" }, { formula: "C4-C7-C3", value: hybrid.netProfitUsd, style: "usdBold" }, { formula: "D4-D7-D3", value: diasporaFirst.netProfitUsd, style: "usdBold" }],
      ["Net Margin (%)", { formula: "IF(B4>0,B8/B4,0)", value: workForHire.netMarginPct / 100, style: "pct" }, { formula: "IF(C4>0,C8/C4,0)", value: hybrid.netMarginPct / 100, style: "pct" }, { formula: "IF(D4>0,D8/D4,0)", value: diasporaFirst.netMarginPct / 100, style: "pct" }],
      ["Peak Working-Capital Trough Required (USD)", { value: workForHire.peakCashTroughUsd, style: "usdBold" }, { value: hybrid.peakCashTroughUsd, style: "usdBold" }, { value: diasporaFirst.peakCashTroughUsd, style: "usdBold" }],
    ],
  };

  // Sheet 4: Vetted Ecosystem Directory
  const sheet4: XlsxSheetSpec = {
    name: "Vetted Directory",
    colWidths: [34, 22, 20, 38, 44, 42],
    rows: [
      [
        { value: "Entity Name", style: "header" },
        { value: "Category", style: "header" },
        { value: "City / Region", style: "header" },
        { value: "Verified URL", style: "header" },
        { value: "Role / Typical Deal", style: "header" },
        { value: "Recommended Outreach Angle", style: "header" },
      ],
      ...kit.directory.map((d) => [
        d.name,
        d.category,
        d.cityOrRegion,
        d.url,
        d.typicalDealOrRole,
        d.outreachAngle,
      ]),
    ],
  };

  return buildWorkbookXlsx([sheet1, sheet2, sheet3, sheet4]);
}

export function compileDirectoryCsv(kit: ExecutionKit): string {
  const header = [
    "Entity Name",
    "Category",
    "City / Region",
    "Verified URL",
    "HTTP Verified",
    "What They Do",
    "Typical Deal / Role",
    "Outreach Angle",
  ].join(",");

  const rows = kit.directory.map((d) =>
    [
      d.name,
      d.category,
      d.cityOrRegion,
      d.url,
      d.httpVerified ? "YES" : "NO",
      d.whatTheyDo,
      d.typicalDealOrRole,
      d.outreachAngle,
    ]
      .map(csvCell)
      .join(","),
  );
  return `${header}\n${rows.join("\n")}\n`;
}

export function compileRoadmapCsv(kit: ExecutionKit): string {
  const header = ["Timeline", "Phase", "Milestone", "Concrete Deliverable", "Kill Gate / Risk Stop"].join(",");
  const rows = kit.roadmap.map((r) =>
    [r.week, r.phase, r.title, r.deliverable, r.killGate].map(csvCell).join(","),
  );
  return `${header}\n${rows.join("\n")}\n`;
}

export function compileRedlinesMarkdown(kit: ExecutionKit): string {
  const traps = kit.contractRedlines
    .map(
      (t, i) => `## ${i + 1}. ${t.trapTitle} [${t.severity}]

- **How Insiders Get Burned:** ${t.howInsidersGetBurned}
- **Protective Clause — ${t.protectiveClauseTitle}:**

> ${t.clauseDraft}

- **Negotiation Leverage:** ${t.negotiationLeverage}
`,
    )
    .join("\n");

  const scripts = kit.outreachTemplates
    .map(
      (s, i) => `### Outreach Script ${i + 1}: ${s.targetType}

**Subject:** ${s.subject}

\`\`\`text
${s.body}
\`\`\`
`,
    )
    .join("\n");

  return `# Anti-Trap Contract Redlines, Deal Memo Clauses & Buyer Pitch Scripts
> **Kit:** ${kit.title}  
> **Jurisdiction:** ${kit.jurisdiction}  
> **Disclaimer:** Commercial deal-structuring templates synthesized from practitioner benchmarks and regulatory frameworks. Review final executed contracts with qualified legal counsel in ${kit.countryProfile.jurisdiction}.

---

${traps}

---

# Ready-to-Send Buyer, Sponsor & Syndication Pitch Scripts

${scripts}
`;
}

export function compileMasterDossierMarkdown(kit: ExecutionKit): string {
  const metrics = kit.countryProfile.metrics
    .map((m) => `| ${m.label} | **${m.value}** | ${m.source} (${m.year}) | ${m.implication} |`)
    .join("\n");

  const claims = kit.challengedClaims
    .map(
      (c, i) => `### ${i + 1}. [${c.category}] ${c.headline}
- **Trust Badge:** \`${c.trustTier}\`
- **Insider Testimony (${c.insiderSourceLabel}):** ${c.insiderClaim} ([Primary Citation](${c.insiderUrl}))
- **Open-Internet Challenge:** ${c.internetChallenge}
- **Counter-Evidence / Nuance:** ${c.counterEvidence}
- **Operator Takeaway:** ${c.actionableTakeaway}
`,
    )
    .join("\n");

  const docu = kit.documentaryOutline
    .map(
      (a) => `- **${a.act} (${a.duration}) — ${a.beatTitle}:** ${a.keyEvidence} *(Visual: ${a.visualSuggestion})*`,
    )
    .join("\n");

  return `# ${kit.title}
> **Updated:** ${kit.updatedIso} | **Completeness Score:** ${kit.completenessScore}/100  
> **Primary Insider Anchor:** [${kit.primaryInsiderSource.title}](${kit.primaryInsiderSource.url}) (${kit.primaryInsiderSource.channel}, ${kit.primaryInsiderSource.durationLabel})

## Executive Thesis
${kit.heroThesis}

## Country Structural Reality Matrix — ${kit.countryProfile.jurisdiction}
${kit.countryProfile.summary}

| Indicator | Live Figure | Source | Operational Implication |
| :--- | :--- | :--- | :--- |
${metrics}

### Structural Strengths
${kit.countryProfile.structuralStrengths.map((s) => `- ${s}`).join("\n")}

### Structural Weaknesses
${kit.countryProfile.structuralWeaknesses.map((w) => `- ${w}`).join("\n")}

### Strategic Alignment (How Winners Exploit Strengths & Insulate Weaknesses)
${kit.countryProfile.strategicAlignment.map((a) => `- ${a}`).join("\n")}

---

## ${kit.challengedClaims.length} Open-Internet Challenged Insider Claims

${claims}

---

## Creator & Documentary 6-Act Script Architecture
${docu}
`;
}

export function compileRpmSvgChart(kit?: ExecutionKit): string {
  if (kit?.archetypeSpec) {
    const chart = kit.archetypeSpec.primaryChartSpec;
    const ys = [232, 328, 424] as const;
    const barBlocks = chart.bars
      .map((bar, idx) => {
        const y = ys[idx];
        const w = Math.max(40, Math.min(600, Math.round(bar.widthPx)));
        const textX = Math.min(676, 64 + w + 14);
        return `
  <text x="64" y="${y}" fill="#dbe5f4" font-family="Arial, sans-serif" font-size="16" font-weight="bold">${escXml(bar.label)}</text>
  <rect x="64" y="${y + 16}" width="600" height="42" rx="6" fill="#1a2f52"/>
  <rect x="64" y="${y + 16}" width="${w}" height="42" rx="6" fill="${escXml(bar.color)}"/>
  <text x="${textX}" y="${y + 43}" fill="#fde68a" font-family="Consolas, monospace" font-size="16" font-weight="bold">${escXml(bar.statText)}</text>`;
      })
      .join("\n");

    return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 540" width="960" height="540" role="img" aria-label="${escXml(chart.title)}">
  <rect width="960" height="540" fill="#0c172b"/>
  <rect x="28" y="28" width="904" height="484" rx="14" fill="#11213d" stroke="#c89d4c" stroke-opacity="0.35"/>
  <text x="64" y="82" fill="#e2bd6f" font-family="Georgia, serif" font-size="15" font-weight="bold" letter-spacing="3">${escXml(chart.kicker)}</text>
  <text x="64" y="122" fill="#ffffff" font-family="Georgia, serif" font-size="28" font-weight="bold">${escXml(chart.title)}</text>
  <text x="64" y="152" fill="#a8b7cf" font-family="Arial, sans-serif" font-size="15">${escXml(chart.subtitle)}</text>
${barBlocks}
  <text x="64" y="504" fill="#7c90b0" font-family="Arial, sans-serif" font-size="12">Source: NavigatorsLab Execution Operating Kit (${escXml(kit.slug)}) · Clean-room synthesis licensed for creator attribution</text>
</svg>`;
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 540" width="960" height="540" role="img" aria-label="Diaspora vs Domestic YouTube RPM Asymmetry">
  <rect width="960" height="540" fill="#0c172b"/>
  <rect x="28" y="28" width="904" height="484" rx="14" fill="#11213d" stroke="#c89d4c" stroke-opacity="0.35"/>
  <text x="64" y="82" fill="#e2bd6f" font-family="Georgia, serif" font-size="15" font-weight="bold" letter-spacing="3">NAVIGATORS INSIGHTS · UNIT-ECONOMICS CHART</text>
  <text x="64" y="122" fill="#ffffff" font-family="Georgia, serif" font-size="30" font-weight="bold">The 16.7x YouTube Diaspora Arbitrage</text>
  <text x="64" y="152" fill="#a8b7cf" font-family="Arial, sans-serif" font-size="16">Why 22% UK / US / UAE / Canada views generate 82.5% of total USD revenue on a 30-episode serial</text>

  <!-- Left Bar: Domestic -->
  <text x="64" y="232" fill="#dbe5f4" font-family="Arial, sans-serif" font-size="16" font-weight="bold">Domestic Pakistan YouTube RPM</text>
  <rect x="64" y="248" width="600" height="42" rx="6" fill="#1a2f52"/>
  <rect x="64" y="248" width="42" height="42" rx="6" fill="#64748b"/>
  <text x="118" y="275" fill="#cbd5e1" font-family="Consolas, monospace" font-size="18" font-weight="bold">$0.45 / 1,000 views  (78% of views -> 17.5% of USD)</text>

  <!-- Middle Bar: Blended -->
  <text x="64" y="328" fill="#dbe5f4" font-family="Arial, sans-serif" font-size="16" font-weight="bold">Blended Serial RPM (78% PK / 22% Diaspora)</text>
  <rect x="64" y="344" width="600" height="42" rx="6" fill="#1a2f52"/>
  <rect x="64" y="344" width="160" height="42" rx="6" fill="#0d9488"/>
  <text x="236" y="371" fill="#5eead4" font-family="Consolas, monospace" font-size="18" font-weight="bold">$2.00 / 1,000 views  (~$510k gross on 255M views)</text>

  <!-- Right Bar: Diaspora -->
  <text x="64" y="424" fill="#fde68a" font-family="Arial, sans-serif" font-size="16" font-weight="bold">UK / US / Canada / UAE Diaspora YouTube RPM</text>
  <rect x="64" y="440" width="600" height="42" rx="6" fill="#1a2f52"/>
  <rect x="64" y="440" width="600" height="42" rx="6" fill="#c89d4c"/>
  <text x="676" y="467" fill="#fde68a" font-family="Consolas, monospace" font-size="19" font-weight="bold">$7.50 / 1k (16.7x)</text>

  <text x="64" y="504" fill="#7c90b0" font-family="Arial, sans-serif" font-size="12">Source: NavigatorsLab Execution Kit #1 (insights.navigatorslab.com/kits) · Clean-room synthesis licensed for creator attribution</text>
</svg>`;
}

export function compileCashFlowSvgChart(kit: ExecutionKit): string {
  if (kit.archetypeSpec) {
    const spec = kit.archetypeSpec;
    const trap = computeGenericSimulation({ ...spec.defaults, modelOption: "model-a" }, spec);
    const opt = computeGenericSimulation({ ...spec.defaults, modelOption: "model-c" }, spec);
    const allVals = [
      ...trap.monthlyCashFlow.map((p) => p.cumulativeCashUsd),
      ...opt.monthlyCashFlow.map((p) => p.cumulativeCashUsd),
      50_000,
      -50_000,
    ];
    const maxV = Math.max(...allVals);
    const minV = Math.min(...allVals);
    const span = Math.max(1, maxV - minV);
    const mapX = (m: number) => 90 + ((m - 1) / 8) * 790;
    const mapY = (v: number) => 170 + ((maxV - v) / span) * 280;
    const zeroY = mapY(0);
    const trapPts = trap.monthlyCashFlow
      .map((p) => `${mapX(p.month).toFixed(1)},${mapY(p.cumulativeCashUsd).toFixed(1)}`)
      .join(" ");
    const optPts = opt.monthlyCashFlow
      .map((p) => `${mapX(p.month).toFixed(1)},${mapY(p.cumulativeCashUsd).toFixed(1)}`)
      .join(" ");

    return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 540" width="960" height="540" role="img" aria-label="9-Month Working-Capital Cash Trough Curve">
  <rect width="960" height="540" fill="#0c172b"/>
  <rect x="28" y="28" width="904" height="484" rx="14" fill="#11213d" stroke="#c89d4c" stroke-opacity="0.35"/>
  <text x="64" y="76" fill="#e2bd6f" font-family="Georgia, serif" font-size="14" font-weight="bold" letter-spacing="3">NAVIGATORS INSIGHTS · 9-MONTH CASH-FLOW TROUGH</text>
  <text x="64" y="114" fill="#ffffff" font-family="Georgia, serif" font-size="25" font-weight="bold">${escXml(spec.simulatorTitle)}</text>
  <text x="64" y="142" fill="#a8b7cf" font-family="Arial, sans-serif" font-size="14">${escXml(spec.models[0].label)} vs. ${escXml(spec.models[2].label)}</text>
  <line x1="90" y1="${zeroY.toFixed(1)}" x2="880" y2="${zeroY.toFixed(1)}" stroke="#64748b" stroke-dasharray="6 4" stroke-width="1.5"/>
  <text x="52" y="${(zeroY + 4).toFixed(1)}" fill="#94a3b8" font-family="Consolas, monospace" font-size="12">$0</text>
  <polyline fill="none" stroke="#ef4444" stroke-width="3.5" points="${trapPts}"/>
  <polyline fill="none" stroke="#10b981" stroke-width="4" points="${optPts}"/>
  ${opt.monthlyCashFlow
    .map(
      (p) =>
        `<text x="${mapX(p.month).toFixed(1)}" y="476" text-anchor="middle" fill="#94a3b8" font-family="Consolas, monospace" font-size="13">${p.label}</text>`,
    )
    .join("")}
  <rect x="470" y="176" width="14" height="14" rx="3" fill="#10b981"/>
  <text x="492" y="188" fill="#6ee7b7" font-family="Arial, sans-serif" font-size="13" font-weight="bold">Optimal Structure (Net: $${opt.netProfitUsd.toLocaleString("en-US")}, Trough: -$${opt.peakCashTroughUsd.toLocaleString("en-US")})</text>
  <rect x="470" y="204" width="14" height="14" rx="3" fill="#ef4444"/>
  <text x="492" y="216" fill="#fca5a5" font-family="Arial, sans-serif" font-size="13" font-weight="bold">Trap Structure (Net: $${trap.netProfitUsd.toLocaleString("en-US")}, Trough: -$${trap.peakCashTroughUsd.toLocaleString("en-US")})</text>
  <text x="64" y="502" fill="#7c90b0" font-family="Arial, sans-serif" font-size="12">Source: NavigatorsLab Execution Operating Kit (${escXml(kit.slug)})</text>
</svg>`;
  }

  const wf = computeKitSimulation({ ...kit.simulatorDefaults, dealModel: "work-for-hire-tv" });
  const hy = computeKitSimulation({ ...kit.simulatorDefaults, dealModel: "hybrid-digital-retained" });
  const allVals = [
    ...wf.monthlyCashFlow.map((p) => p.cumulativeCashUsd),
    ...hy.monthlyCashFlow.map((p) => p.cumulativeCashUsd),
    50_000,
    -350_000,
  ];
  const maxV = Math.max(...allVals);
  const minV = Math.min(...allVals);
  const mapX = (m: number) => 90 + ((m - 1) / 8) * 790;
  const mapY = (v: number) => 170 + ((maxV - v) / (maxV - minV)) * 280;
  const zeroY = mapY(0);

  const wfPts = wf.monthlyCashFlow.map((p) => `${mapX(p.month).toFixed(1)},${mapY(p.cumulativeCashUsd).toFixed(1)}`).join(" ");
  const hyPts = hy.monthlyCashFlow.map((p) => `${mapX(p.month).toFixed(1)},${mapY(p.cumulativeCashUsd).toFixed(1)}`).join(" ");

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 540" width="960" height="540" role="img" aria-label="180-Day Working Capital Cash Trough Curve">
  <rect width="960" height="540" fill="#0c172b"/>
  <rect x="28" y="28" width="904" height="484" rx="14" fill="#11213d" stroke="#c89d4c" stroke-opacity="0.35"/>
  <text x="64" y="76" fill="#e2bd6f" font-family="Georgia, serif" font-size="14" font-weight="bold" letter-spacing="3">NAVIGATORS INSIGHTS · 9-MONTH CASH-FLOW TROUGH</text>
  <text x="64" y="114" fill="#ffffff" font-family="Georgia, serif" font-size="28" font-weight="bold">Surviving the 150-Day Broadcaster Payment Delay</text>
  <text x="64" y="142" fill="#a8b7cf" font-family="Arial, sans-serif" font-size="15">30-Episode Prime-Time Serial ($341k Budget): Work-for-Hire TV vs. Hybrid Digital-Retained Model</text>

  <!-- Zero line -->
  <line x1="90" y1="${zeroY.toFixed(1)}" x2="880" y2="${zeroY.toFixed(1)}" stroke="#64748b" stroke-dasharray="6 4" stroke-width="1.5"/>
  <text x="52" y="${(zeroY + 4).toFixed(1)}" fill="#94a3b8" font-family="Consolas, monospace" font-size="12">$0</text>

  <!-- Curves -->
  <polyline fill="none" stroke="#ef4444" stroke-width="3.5" points="${wfPts}"/>
  <polyline fill="none" stroke="#10b981" stroke-width="4" points="${hyPts}"/>

  <!-- Month labels -->
  ${hy.monthlyCashFlow
    .map(
      (p) =>
        `<text x="${mapX(p.month).toFixed(1)}" y="476" text-anchor="middle" fill="#94a3b8" font-family="Consolas, monospace" font-size="13">${p.label}</text>`,
    )
    .join("")}

  <!-- Legend -->
  <rect x="520" y="176" width="14" height="14" rx="3" fill="#10b981"/>
  <text x="542" y="188" fill="#6ee7b7" font-family="Arial, sans-serif" font-size="14" font-weight="bold">Hybrid Digital-Retained (Net: +$${hy.netProfitUsd.toLocaleString("en-US")})</text>
  <rect x="520" y="204" width="14" height="14" rx="3" fill="#ef4444"/>
  <text x="542" y="216" fill="#fca5a5" font-family="Arial, sans-serif" font-size="14" font-weight="bold">Work-for-Hire TV Trap (Net: +$${wf.netProfitUsd.toLocaleString("en-US")}, Trough: -$${wf.peakCashTroughUsd.toLocaleString("en-US")})</text>

  <text x="64" y="502" fill="#7c90b0" font-family="Arial, sans-serif" font-size="12">Source: NavigatorsLab Execution Kit #1 (insights.navigatorslab.com/kits)</text>
</svg>`;
}

export function compileAgentSkillMarkdown(kit: ExecutionKit): string {
  if (kit.archetypeSpec) {
    const sk = kit.archetypeSpec.agentSkillSpec;
    return `---
name: ${sk.skillName}
description: ${sk.description}
version: 1.0.0
source: https://insights.navigatorslab.com/admin/kits/${kit.slug}
---

# ${kit.title} — Personal Domain Advisor Skill

${sk.roleSummary}

## Non-Negotiable Ground-Truth Benchmarks
${sk.nonNegotiableBenchmarks.map((b) => `- ${b}`).join("\n")}

## Mandatory Checks When Advising a User
${sk.mandatoryChecks.map((c, i) => `${i + 1}. ${c}`).join("\n")}

## Verified Ecosystem Directory (${kit.directory.length} Live-Checked Entities)
${kit.directory
  .slice(0, 12)
  .map((d) => `- **${d.name}** (${d.category} · ${d.cityOrRegion}): ${d.typicalDealOrRole} — ${d.url}`)
  .join("\n")}
`;
  }

  return `---
name: pakistan-drama-ott-economics-advisor
description: Grounded insider advisor for Pakistani TV drama budgets, 180-day broadcaster cash-flow risk, YouTube diaspora RPM math, PEMRA/FBR/SBP rules, and contract redlines.
version: 1.0.0
source: https://insights.navigatorslab.com/kits/${kit.slug}
---

# Pakistan Drama & Digital Studio Economics — Personal Domain Advisor Skill

You are an operational producer, entertainment finance analyst, and deal-structuring advisor grounded in **NavigatorsLab Execution Kit #1** (synthesizing insider studio testimony + World Bank 2025 Pakistan macro data + FBR/SBP/PEMRA compliance).

## Non-Negotiable Ground-Truth Benchmarks
- **Prime-Time Serial Cost (30 eps):** PKR 84M–120M ($300k–$430k USD at 281.14 PKR/USD; ~PKR 3.2M / $11.4k per episode).
- **Lean Digital Series Cost (10–16 eps):** PKR 1.75M/ep (~$6.2k/ep).
- **YouTube RPM Asymmetry:** Domestic Pakistan RPM = $0.15–$0.85 ($0.45 base); UK/US/CA/UAE diaspora RPM = $5.50–$12.00 ($7.50 base). Never apply a single flat Western RPM across mixed Urdu views.
- **Working-Capital Trap:** Broadcaster receivables routinely stretch 120–180 days. Model Month 1–4 production outlay vs. Month 7–9 settlements.
- **Country Structural Reality (Pakistan 2025):** 255.2M pop, $407.3B GDP ($1,596/capita), 57.3% internet penetration, <5% active credit-card billing penetration (explaining why standalone SVOD apps struggle while free YouTube + Jazz Tamasha carrier-billed OTT survive).

## Mandatory Checks When Advising a User
1. **Audit Working Capital First:** If their cash reserve is smaller than 65% of total budget under a linear TV deal, warn them immediately of Month 4 insolvency and recommend a 10–16 episode digital-first or sponsor-backed hybrid model.
2. **Enforce the 4 Must-Have Contract Protections:** (a) Milestone tranche stop-work trigger past 30 days overdue, (b) >=40% YouTube digital share or recoupment waterfall, (c) Non-Urdu dubbing rights carve-out (Arabic/Turkish/Spanish) + mandatory separated M&E audio stems, (d) Tax-exclusive pricing (SRB/PRA sales tax on top + FBR Section 153 CPR certificates + ATL verification).
3. **Never Hallucinate Buyers:** Reference verified ecosystem entities (Green Entertainment, Express, HUM TV, ARY Digital, Geo, Tamasha, Tapmad, UrduFlix, MBC Shahid) and distinguish vertically integrated captive houses (7th Sky, Six Sigma, MD Productions) from independent opportunities.
`;
}

export function compileEvalJsonl(kit: ExecutionKit): string {
  return (
    kit.evalScenarios
      .map((item) =>
        JSON.stringify({
          id: item.id,
          kit_slug: kit.slug,
          domain: item.domain,
          task_type: item.taskType,
          difficulty: item.difficulty,
          jurisdiction: kit.countryProfile.jurisdiction,
          prompt: item.prompt,
          ground_truth_facts: item.groundTruthFacts,
          ideal_reasoning: item.idealReasoning,
          failure_modes_to_reject: item.failureModesToReject,
          license: "NavigatorsLab Clean-Room Synthetic Benchmark (Facts & Analytical Models Only)",
        }),
      )
      .join("\n") + "\n"
  );
}

export function compileSingleArtifact(
  kit: ExecutionKit,
  artifact: KitArtifactKey,
  customInput?: SimulatorInput,
  customGenericInput?: GenericSimulatorInput,
): CompiledArtifact {
  switch (artifact) {
    case "xlsx":
      return {
        filename: `${kit.slug}-pnl-simulator.xlsx`,
        contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        bytes: compileKitWorkbookXlsx(kit, customInput, customGenericInput),
      };
    case "directory":
      return {
        filename: `${kit.slug}-vetted-directory.csv`,
        contentType: "text/csv; charset=utf-8",
        bytes: Buffer.from(compileDirectoryCsv(kit), "utf8"),
      };
    case "redlines":
      return {
        filename: `${kit.slug}-contract-redlines-and-scripts.md`,
        contentType: "text/markdown; charset=utf-8",
        bytes: Buffer.from(compileRedlinesMarkdown(kit), "utf8"),
      };
    case "dossier":
      return {
        filename: `${kit.slug}-master-dossier.md`,
        contentType: "text/markdown; charset=utf-8",
        bytes: Buffer.from(compileMasterDossierMarkdown(kit), "utf8"),
      };
    case "roadmap":
      return {
        filename: `${kit.slug}-90-day-roadmap.csv`,
        contentType: "text/csv; charset=utf-8",
        bytes: Buffer.from(compileRoadmapCsv(kit), "utf8"),
      };
    case "chart-rpm":
      return {
        filename: kit.archetypeSpec?.primaryChartFilename ?? "diaspora-vs-domestic-rpm-chart.svg",
        contentType: "image/svg+xml; charset=utf-8",
        bytes: Buffer.from(compileRpmSvgChart(kit), "utf8"),
      };
    case "chart-cashflow":
      return {
        filename: "180-day-cash-trough-chart.svg",
        contentType: "image/svg+xml; charset=utf-8",
        bytes: Buffer.from(compileCashFlowSvgChart(kit), "utf8"),
      };
    case "skill":
      return {
        filename: "SKILL.md",
        contentType: "text/markdown; charset=utf-8",
        bytes: Buffer.from(compileAgentSkillMarkdown(kit), "utf8"),
      };
    case "evals":
      return {
        filename: `${kit.slug}-ai-evals.jsonl`,
        contentType: "application/x-ndjson; charset=utf-8",
        bytes: Buffer.from(compileEvalJsonl(kit), "utf8"),
      };
    case "bundle":
    default:
      return {
        filename: `${kit.slug}-complete-execution-kit.zip`,
        contentType: "application/zip",
        bytes: compileKitBundleZip(kit, customInput, customGenericInput),
      };
  }
}

/** Compiles all 7 folders into one ready-to-unzip Complete Execution Kit bundle. */
export function compileKitBundleZip(
  kit: ExecutionKit,
  customInput?: SimulatorInput,
  customGenericInput?: GenericSimulatorInput,
): Uint8Array {
  if (kit.archetypeSpec) {
    const chartFile = kit.archetypeSpec.primaryChartFilename;
    const readme = `# ${kit.title}

Thank you for unlocking this NavigatorsLab Execution Operating Kit.

## Contents (7-Part Action Bundle)
1. \`01-financial-model/${kit.slug}-pnl-simulator.xlsx\` — 4-tab Excel/Google Sheets workbook with live recalculating formulas.
2. \`02-vetted-directory/${kit.slug}-vetted-directory.csv\` — ${kit.directory.length} HTTP-verified regulators, vendors, benchmarks & ecosystem entities.
3. \`03-contract-shield/anti-trap-deal-memo-and-redlines.md\` — ${kit.contractRedlines.length} protective contract redline clauses + ${kit.outreachTemplates.length} outreach scripts.
4. \`04-master-dossier/internet-challenged-master-dossier.md\` — Jurisdiction structural matrix + ${kit.challengedClaims.length} open-internet challenged claims.
5. \`05-execution-roadmap/90-day-execution-roadmap.csv\` — Sequenced 90-day rollout schedule with explicit kill-gates.
6. \`06-creator-media-pack/\` — Broadcast-ready SVG data charts + documentary script architecture.
7. \`07-ai-agent-pack/\` — Drop-in \`SKILL.md\` advisor + ${kit.evalScenarios.length} clean-room \`.jsonl\` domain evaluation scenarios.
`;

    const entries: ZipEntryInput[] = [
      { name: "README.md", data: readme },
      {
        name: `01-financial-model/${kit.slug}-pnl-simulator.xlsx`,
        data: compileKitWorkbookXlsx(kit, customInput, customGenericInput),
      },
      {
        name: `02-vetted-directory/${kit.slug}-vetted-directory.csv`,
        data: compileDirectoryCsv(kit),
      },
      {
        name: "03-contract-shield/anti-trap-deal-memo-and-redlines.md",
        data: compileRedlinesMarkdown(kit),
      },
      {
        name: "04-master-dossier/internet-challenged-master-dossier.md",
        data: compileMasterDossierMarkdown(kit),
      },
      {
        name: "05-execution-roadmap/90-day-execution-roadmap.csv",
        data: compileRoadmapCsv(kit),
      },
      {
        name: `06-creator-media-pack/${chartFile}`,
        data: compileRpmSvgChart(kit),
      },
      {
        name: "06-creator-media-pack/180-day-cash-trough-chart.svg",
        data: compileCashFlowSvgChart(kit),
      },
      {
        name: "07-ai-agent-pack/SKILL.md",
        data: compileAgentSkillMarkdown(kit),
      },
      {
        name: `07-ai-agent-pack/${kit.slug}-ai-evals.jsonl`,
        data: compileEvalJsonl(kit),
      },
    ];

    return buildZipArchive(entries);
  }

  const readme = `# ${kit.title}

Thank you for unlocking this NavigatorsLab Execution Operating Kit.

## Contents (7-Part Action Bundle)
1. \`01-financial-model/pakistan-drama-ott-pnl-simulator.xlsx\` — 4-tab Excel/Google Sheets workbook with live recalculating formulas.
2. \`02-vetted-directory/pakistan-media-ecosystem-directory.csv\` — 22 HTTP-verified regulators, broadcasters, studios, OTTs & global buyers.
3. \`03-contract-shield/anti-trap-deal-memo-and-redlines.md\` — 7 protective contract redline clauses + 3 ready-to-send outreach scripts.
4. \`04-master-dossier/internet-challenged-master-dossier.md\` — World Bank 2025 Pakistan structural matrix + 12 challenged claims & ?t= citations.
5. \`05-execution-roadmap/90-day-production-launch-roadmap.csv\` — Week-by-week launch schedule with CapEx kill-gates.
6. \`06-creator-media-pack/\` — Broadcast-ready SVG data charts licensed for YouTube/pitch decks + documentary beat sheet.
7. \`07-ai-agent-pack/\` — Drop-in \`SKILL.md\` for Claude/ChatGPT/Cursor/Antigravity + 16 clean-room \`.jsonl\` domain evaluation scenarios.

Live interactive simulator & updates: https://insights.navigatorslab.com/kits/${kit.slug}
`;

  const entries: ZipEntryInput[] = [
    { name: "README.md", data: readme },
    {
      name: "01-financial-model/pakistan-drama-ott-pnl-simulator.xlsx",
      data: compileKitWorkbookXlsx(kit, customInput),
    },
    {
      name: "02-vetted-directory/pakistan-media-ecosystem-directory.csv",
      data: compileDirectoryCsv(kit),
    },
    {
      name: "03-contract-shield/anti-trap-deal-memo-and-redlines.md",
      data: compileRedlinesMarkdown(kit),
    },
    {
      name: "04-master-dossier/internet-challenged-master-dossier.md",
      data: compileMasterDossierMarkdown(kit),
    },
    {
      name: "05-execution-roadmap/90-day-production-launch-roadmap.csv",
      data: compileRoadmapCsv(kit),
    },
    {
      name: "06-creator-media-pack/diaspora-vs-domestic-rpm-chart.svg",
      data: compileRpmSvgChart(),
    },
    {
      name: "06-creator-media-pack/180-day-cash-trough-chart.svg",
      data: compileCashFlowSvgChart(kit),
    },
    {
      name: "07-ai-agent-pack/SKILL.md",
      data: compileAgentSkillMarkdown(kit),
    },
    {
      name: "07-ai-agent-pack/pakistan-media-economics-evals.jsonl",
      data: compileEvalJsonl(kit),
    },
  ];

  return buildZipArchive(entries);
}
