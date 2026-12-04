import type {
  ArchetypeSpec,
  GenericModelId,
  GenericSimulationOutput,
  GenericSimulatorInput,
  GenericTierId,
  MonthlyCashPoint,
} from "./types";

/**
 * Universal client-safe parameterized financial & 9-month working-capital
 * cash-trough simulator supporting any Execution Operating Kit archetype.
 *
 * Shared across the interactive React workspace, real-formula OpenXML `.xlsx`
 * compiler, broadcast SVG chart renderer, and `POST /api/kits/[slug]/stress-test`.
 */
export function clampGenericInput(
  partial: Partial<GenericSimulatorInput>,
  spec: ArchetypeSpec,
): GenericSimulatorInput {
  const base = spec.defaults;
  const num = (v: unknown, fallback: number, min: number, max: number) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  };

  const modelOption: GenericModelId =
    partial.modelOption === "model-a" ||
    partial.modelOption === "model-b" ||
    partial.modelOption === "model-c"
      ? partial.modelOption
      : base.modelOption;

  const tierOption: GenericTierId =
    partial.tierOption === "tier-1" ||
    partial.tierOption === "tier-2" ||
    partial.tierOption === "tier-3"
      ? partial.tierOption
      : base.tierOption;

  const sl = spec.sliders;
  return {
    modelOption,
    tierOption,
    volumeUnits: Math.round(
      num(partial.volumeUnits, base.volumeUnits, sl.volumeUnits.min, sl.volumeUnits.max),
    ),
    unitYieldUsd: Number(
      num(partial.unitYieldUsd, base.unitYieldUsd, sl.unitYieldUsd.min, sl.unitYieldUsd.max).toFixed(2),
    ),
    efficiencyOrMixPct: Math.round(
      num(
        partial.efficiencyOrMixPct,
        base.efficiencyOrMixPct,
        sl.efficiencyOrMixPct.min,
        sl.efficiencyOrMixPct.max,
      ),
    ),
    receivableDelayDays: Math.round(
      num(
        partial.receivableDelayDays,
        base.receivableDelayDays,
        sl.receivableDelayDays.min,
        sl.receivableDelayDays.max,
      ),
    ),
    upfrontBufferOrOffsetUsd: Math.round(
      num(
        partial.upfrontBufferOrOffsetUsd,
        base.upfrontBufferOrOffsetUsd,
        sl.upfrontBufferOrOffsetUsd.min,
        sl.upfrontBufferOrOffsetUsd.max,
      ),
    ),
  };
}

export function computeGenericSimulation(
  input: GenericSimulatorInput,
  spec: ArchetypeSpec,
): GenericSimulationOutput {
  const tier = spec.tiers.find((t) => t.id === input.tierOption) ?? spec.tiers[1];
  const model = spec.models.find((m) => m.id === input.modelOption) ?? spec.models[1];

  const unitCostUsd = Number((tier.baseUnitCostUsd * model.unitCostMultiplier).toFixed(2));
  const totalBudgetUsd = Math.round(unitCostUsd * input.volumeUnits);

  const costLines = spec.costSplit.map((c) => ({
    label: c.label,
    amountUsd: Math.round(totalBudgetUsd * c.share),
    note: c.note,
  }));

  const mixRatio = input.efficiencyOrMixPct / 100;
  const coreRev = Math.round(input.volumeUnits * input.unitYieldUsd * model.grossCaptureMultiplier);
  const mixPremiumRev = Math.round(coreRev * mixRatio * spec.mixYieldBoostFactor);
  const ancillaryRev = Math.round(input.volumeUnits * model.ancillaryPerUnitUsd * (0.5 + mixRatio));
  const upfrontOffsetRev = Math.round(input.upfrontBufferOrOffsetUsd * model.upfrontCaptureShare);

  const revenueLines = [
    { label: spec.revenueLabels[0].label, amountUsd: coreRev, note: spec.revenueLabels[0].note },
    { label: spec.revenueLabels[1].label, amountUsd: mixPremiumRev, note: spec.revenueLabels[1].note },
    { label: spec.revenueLabels[2].label, amountUsd: ancillaryRev, note: spec.revenueLabels[2].note },
    { label: spec.revenueLabels[3].label, amountUsd: upfrontOffsetRev, note: spec.revenueLabels[3].note },
  ] as const;

  const grossRevenueUsd = coreRev + mixPremiumRev + ancillaryRev + upfrontOffsetRev;

  const effectiveLeakagePct = Number(
    Math.max(
      0,
      Math.min(
        65,
        spec.baseLeakageRatePct *
          model.leakageMultiplier *
          (1 - mixRatio * spec.mixLeakageCutFactor),
      ),
    ).toFixed(2),
  );
  const leakageUsd = Math.round((coreRev + mixPremiumRev + ancillaryRev) * (effectiveLeakagePct / 100));
  const netProfitUsd = Math.round(grossRevenueUsd - leakageUsd - totalBudgetUsd);
  const netMarginPct =
    grossRevenueUsd > 0 ? Number(((netProfitUsd / grossRevenueUsd) * 100).toFixed(1)) : -100;

  const netContributionPerUnit = Math.max(
    1,
    (coreRev + mixPremiumRev + ancillaryRev - leakageUsd) / Math.max(1, input.volumeUnits),
  );
  const breakEvenUnits = Math.max(
    1,
    Math.ceil(Math.max(0, totalBudgetUsd - upfrontOffsetRev) / netContributionPerUnit),
  );

  // 9-month working-capital cash-flow curve showing exact cash trough during settlement/compliance lags
  const outWeights = [0.24, 0.24, 0.2, 0.16, 0.16, 0, 0, 0, 0];
  const delayMonths = Math.max(0, Math.min(5, Math.round(input.receivableDelayDays / 30)));
  const netOperatingInflow = Math.max(0, grossRevenueUsd - upfrontOffsetRev - leakageUsd);
  const rampWeights = [0.25, 0.3, 0.25, 0.2];
  const inflowByMonth = new Array<number>(9).fill(0);

  // Upfront retainer / FinOps savings buffer arrives in Months 1 & 3
  inflowByMonth[0] += upfrontOffsetRev * 0.5;
  inflowByMonth[2] += upfrontOffsetRev * 0.5;

  // Operating inflows settle after receivableDelayDays across a 4-month collection ramp
  const startIdx = Math.min(5, 1 + delayMonths);
  for (let i = 0; i < rampWeights.length; i++) {
    const targetIdx = Math.min(8, startIdx + i);
    inflowByMonth[targetIdx] += netOperatingInflow * rampWeights[i];
  }

  const monthlyCashFlow: MonthlyCashPoint[] = [];
  let cumulative = 0;
  let minCumulative = 0;
  let peakTroughMonth = 1;

  for (let m = 1; m <= 9; m++) {
    const outflowUsd = Math.round(totalBudgetUsd * outWeights[m - 1]);
    const inflowUsd = Math.round(inflowByMonth[m - 1]);
    cumulative += inflowUsd - outflowUsd;
    if (cumulative < minCumulative) {
      minCumulative = cumulative;
      peakTroughMonth = m;
    }
    monthlyCashFlow.push({
      month: m,
      label: `M${m}`,
      outflowUsd,
      inflowUsd,
      cumulativeCashUsd: Math.round(cumulative),
    });
  }

  return {
    input,
    unitCostUsd,
    totalBudgetUsd,
    costLines,
    revenueLines,
    grossRevenueUsd,
    effectiveLeakagePct,
    leakageUsd,
    netProfitUsd,
    netMarginPct,
    peakCashTroughUsd: Math.round(Math.abs(minCumulative)),
    peakTroughMonth,
    breakEvenUnits,
    monthlyCashFlow,
  };
}
